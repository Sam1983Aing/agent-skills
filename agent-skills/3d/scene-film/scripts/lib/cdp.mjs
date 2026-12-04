// A copy of scripts/cdp.mjs from Sam's skills repo, so render-film.mjs still works when this skill is copied out of the
// repo on its own. In the repo, render-film.mjs uses the repo's file instead. Keep the two the same.
// A small Chrome DevTools Protocol session for the shoot and probe scripts.
// Chrome is guarded by chrome-guard.mjs, so it closes on every way out: a normal finish, an error, Ctrl+C, a kill
// or a hang. Close it with session.close() as soon as the page work is done.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as wait } from 'node:timers/promises'
import { guardChrome } from './chrome-guard.mjs'

export { wait }
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

export async function openChrome({ timeout = 180000, args = [] } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'skills-shoot-'))
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-first-run', '--disable-extensions', '--hide-scrollbars', '--allow-file-access-from-files',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, ...args, 'about:blank',
  ], { stdio: 'ignore' })
  const guard = guardChrome(chrome, profile, { timeout })
  let port
  for (let i = 0; i < 300 && !port; i++) { try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0] } catch { await wait(75) } }
  if (!port) throw Error('Chrome did not start')
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
  const pending = new Map(), errors = []
  let id = 0
  ws.onmessage = event => {
    const m = JSON.parse(event.data)
    if (pending.has(m.id)) { const r = pending.get(m.id); pending.delete(m.id); m.error ? r.reject(Error(m.error.message)) : r.resolve(m.result); return }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.args.map(a => a.value ?? a.description).join(' '))
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text)
  }
  const send = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, { resolve, reject }); ws.send(JSON.stringify({ id: n, method, params })) })
  const js = async expression => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result.value
  }
  const until = async (expr, label, ms = 20000) => { const t = Date.now(); while (!await js(expr)) { if (Date.now() - t > ms) throw Error('Timeout: ' + label); await wait(50) } }
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable')
  /** Desktop at 1x, or a phone at 2x with touch. */
  const viewport = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile, screenWidth: width, screenHeight: height })
  const reducedMotion = on => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'reduce' : 'no-preference' }] })
  const goto = async url => { await send('Page.navigate', { url }); await until('document.readyState === "complete"', 'load ' + url) }
  const shot = async (opts = {}) => Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 90, ...opts })).data, 'base64')
  const close = () => { try { ws.close() } catch {} guard.close() }
  return { send, js, until, viewport, reducedMotion, goto, shot, close, errors }
}
