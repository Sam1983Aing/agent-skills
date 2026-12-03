// Pull-Cord Lamp demo: the Atelier Lux hero, built from the skill's own modules (../../assets/lamp/).
// This file is only the demo around the lamp: the controls, the notes and the stats line.
import { createPullCordLamp, MODE_STATUS } from '../../assets/lamp/index.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const note = $('#note');
const stats = $('#stats');
const say = (text) => { note.textContent = text; };

const lamp = createPullCordLamp($('#stage'), {
  modeButtons: document.querySelectorAll('.stop'),
  status: $('#status'),
  pullTag: $('#pull-tag'),
  firstTry: params.get('dust') === 'lamp',
  onNoWebGL() {
    $('#fallback').hidden = false;
    $('.panel').hidden = true;
  },
});

const NOTES = {
  start: 'The room opens in moonlight, then the cord pulls itself once and the filament flickers on.',
  reduced: 'Reduced motion: the lamp starts lit and the dust holds still. Pull the cord to switch bulbs.',
  replay: 'The lamp goes out, then the chain is pulled past its detent again and the bulb flickers on.',
  slowOn: 'A quarter speed: the chain, the swing and the drift of the dust all run on the lamp\'s own clock.',
  slowOff: 'Back to full speed.',
  xrayOn: 'Blue lines: the beam\'s cone and the box of air the dust lives in. Every mote shows, blue where the beam has not reached. Orange dots: the 29 nodes of the chain.',
  xrayOff: 'X-ray off. Only the motes inside the beam catch light.',
  room: 'In the room: the motes drift on their own air and the beam lights the ones it passes. Shadows are sharp at the letters and soften as they fall.',
  lamp: 'The first try: the motes live inside the cone, so a swing carries all of them with the lamp. Shadows are plain PCF, hard all the way down.',
};

if (lamp) {
  say(reduced ? NOTES.reduced : NOTES.start);
  if (lamp.firstTry) document.querySelector('input[value="lamp"]').checked = true;

  $('#replay').addEventListener('click', () => { lamp.replay(); say(NOTES.replay); });
  $('#slow').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    lamp.timeScale = on ? 0.25 : 1;
    say(on ? NOTES.slowOn : NOTES.slowOff);
  });
  $('#xray').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    lamp.xray = on;
    say(on ? NOTES.xrayOn : NOTES.xrayOff);
  });
  for (const input of document.querySelectorAll('input[name="dust"]')) {
    input.addEventListener('change', () => {
      lamp.firstTry = input.value === 'lamp';
      say(NOTES[input.value]);
    });
  }

  // One line of numbers: the stop the cord is on, the swing and the clock
  const DEG = 180 / Math.PI;
  setInterval(() => {
    const swing = lamp.pendant.angle * DEG;
    stats.innerHTML = `<span>Bulb <b>${lamp.mode}</b></span><span>Swing <b>${swing >= 0 ? '+' : ''}${swing.toFixed(1)}°</b></span><span>Time <b>${lamp.timeScale}×</b></span>`;
  }, 200);

  // ready: when the lamp started, for scripts/shoot.mjs (--at counts from here)
  window.__demo = { lamp, MODE_STATUS, gl: lamp.renderer.getContext(), ready: performance.now() };
}
