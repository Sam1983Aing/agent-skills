// Buoyant Type demo: the Pelagic Lab hero, built from the skill's own modules (../../assets/flume/).
// This file is only the demo around the tank: the controls, the notes and the stats line.
import { createBuoyantType } from '../../assets/flume/index.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = $('#flume-stage');
const panel = $('#panel');
const note = $('#note');
const stats = $('#stats');
const say = (text) => { note.textContent = text; };

const NOTES = {
  start: 'The word lies on the tank floor and surfaces letter by letter, by its own buoyancy. Then send a swell.',
  reduced: 'Reduced motion: the word already floats and the tank holds still until you send a swell.',
  replay: 'Back to the floor. Each letter is let go in turn and rises until half of it is under water.',
  slowOn: 'A quarter speed: the water, the letters and the bubbles all run on the tank\'s own clock.',
  slowOff: 'Back to full speed.',
  xrayOn: 'White dashes: the water in the letters\' own plane. Under each letter, seven orange bars run from its base up to the water. A longer bar pushes harder, so unequal bars tip the letter. Diamonds: where each one is moored.',
  xrayOff: 'X-ray off.',
  train: 'Wave train: a tall lead crest and two smaller waves behind it. Every letter lifts, heels up to 34° and keeps rocking while the waves come back off the far wall.',
  crest: 'The first try: one crest about half as tall, tilt capped at 23°. Sam, on seeing it: "it feels just a little wave".',
};

// The buoy's 025 is painted into a canvas texture, so its weight has to be loaded first
try {
  await Promise.race([Promise.all([document.fonts.load('900 80px "Overpass"'), document.fonts.ready]), new Promise((r) => setTimeout(r, 2500))]);
} catch { /* a missing webfont only changes the buoy's numerals */ }

const phone = () => innerWidth <= 720;
const flume = createBuoyantType(stage, {
  word: 'BUOYANT',
  spar: { label: '025', font: 'Overpass' },
  dock: $('#dock'),
  swellButton: $('#btn-swell'),
  calmButton: $('#btn-calm'),
  describedBy: 'key-hint',
  firstTry: params.get('swell') === 'crest',
  // on a phone the panel spans the top, so a thrown letter stops below it
  topClearance: () => panel.getBoundingClientRect().bottom + 6,  // thrown letters stop below the panel
  onNoWebGL() {
    stage.classList.add('no-webgl', 'is-arrived');
    panel.hidden = true;
  },
});

if (flume) {
  say(reduced ? NOTES.reduced : NOTES.start);
  if (flume.firstTry) document.querySelector('input[value="crest"]').checked = true;

  $('#replay').addEventListener('click', () => { flume.replay(); say(reduced ? NOTES.reduced : NOTES.replay); });
  $('#slow').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    flume.timeScale = on ? 0.25 : 1;
    say(on ? NOTES.slowOn : NOTES.slowOff);
  });
  $('#xray').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    flume.xray = on;
    say(on ? NOTES.xrayOn : NOTES.xrayOff);
  });
  for (const input of document.querySelectorAll('input[name="swell"]')) {
    input.addEventListener('change', () => {
      flume.firstTry = input.value === 'crest';
      say(NOTES[input.value]);
    });
  }

  // One line of numbers: how stirred the tank is, the steepest heel in the word, the clock
  const DEG = 180 / Math.PI;
  setInterval(() => {
    let heel = 0;
    for (const b of flume.bodies) if (!b.disabled) heel = Math.max(heel, Math.abs(b.rotZ));
    stats.innerHTML = `<span>Wave energy <b>${flume.energy.toFixed(2)}</b></span><span>Steepest heel <b>${(heel * DEG).toFixed(0)}°</b></span><span>Time <b>${flume.timeScale}×</b></span>`;
  }, 200);

  // ready: when the tank started, for scripts/shoot.mjs (--at counts from here)
  window.__demo = { flume, gl: flume.renderer.getContext(), ready: performance.now() };
}
