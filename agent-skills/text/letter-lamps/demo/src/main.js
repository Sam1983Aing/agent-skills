// Letter Lamps demo: the Tafel room, built from the skill's own modules (../../assets/).
// This file is only the demo around the lamps: the panel, its notes and the button's light.
import { createLetterLamps } from '../../assets/letter-lamps.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const room = $('.room');
window.__demo = { ready: null };

const lamps = createLetterLamps(room, {
  word: 'TAFEL',
  labels: [
    'Noor Haddad, front of house, the letter T',
    'Ilse de Wit, bread and pastry, the letter A',
    'Joris Veldkamp, chef, the letter F',
    'Tomás Ferreira, wine, the letter E',
    'Kofi Mensah, cook, the letter L'
  ],
  places: room.querySelectorAll('.place'),
  names: room.querySelectorAll('.who'),
  thread: $('.thread'),
  canvas: params.has('nogl') ? null : $('#light'),
  current: 2,
  fonts: Promise.all([
    document.fonts.load('400 46px "Mozilla Headline"'),
    document.fonts.load('400 15px "Mozilla Text"'),
    document.fonts.load('640 15px "Mozilla Text"')
  ]),
  onArrive: () => { window.__demo.ready = performance.now(); }
});
window.__demo.lamps = lamps;

/* The panel. Each control says what it shows. */
const note = $('#note');
const NOTES = {
  start: 'Pull a letter down. How far you pull is how bright it gets, and the brightness lights its quote from the middle out.',
  replay: 'The lamps go back up into the ceiling and come down again, then the chef’s lamp is pulled down and lights.',
  slowOn: 'A quarter of the speed: the cords, the swing, the bob and the light all run on the lamps’ own clock.',
  slowOff: 'Back to full speed.',
  xrayOn: 'Each word shows its distance from the middle of the light. The ring is how far the light reaches, and it grows with the brightness. The dashed line under the letters is how far a lamp can be pulled.',
  xrayOff: 'X-ray off.',
  words: 'Word by word: the brightness decides which words are lit, nearest first. Only one quote is read at a time.',
  first: 'The first try (Pull a Lamp): no spring and no bob, and the quote fades in whole. Pull a second lamp and two quotes sit on top of each other.'
};
const say = (key) => { note.textContent = NOTES[key]; };
say('start');

const press = (el, on) => el.setAttribute('aria-pressed', String(on));
$('#replay').addEventListener('click', () => { lamps.replay(); say('replay'); });
$('#slow').addEventListener('click', (e) => {
  const on = lamps.timeScale === 1;
  lamps.timeScale = on ? .25 : 1;
  press(e.currentTarget, on);
  say(on ? 'slowOn' : 'slowOff');
});
$('#xray').addEventListener('click', (e) => {
  lamps.xray = !lamps.xray;
  press(e.currentTarget, lamps.xray);
  say(lamps.xray ? 'xrayOn' : 'xrayOff');
});
const setFirst = (on) => {
  lamps.firstTry = on;
  press($('#mode-words'), !on);
  press($('#mode-first'), on);
  say(on ? 'first' : 'words');
};
$('#mode-words').addEventListener('click', () => setFirst(false));
$('#mode-first').addEventListener('click', () => setFirst(true));

/* For recordings: ?slow=1, ?xray=1, ?first=1 */
if (params.has('slow')) $('#slow').click();
if (params.has('xray')) $('#xray').click();
if (params.has('first')) setFirst(true);

/* The light inside the button sits where the cursor is. */
const btn = $('.btn');
btn.addEventListener('pointermove', (event) => {
  const r = btn.getBoundingClientRect();
  btn.style.setProperty('--bx', Math.round(event.clientX - r.left) + 'px');
});
btn.addEventListener('pointerleave', () => btn.style.removeProperty('--bx'));
