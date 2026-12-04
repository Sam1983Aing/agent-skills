// The pages: canvas textures drawn once, in Ferrow's guestbook style (js/table-book.js, pageCanvas and inkEntry).
//
// A page is a warm rag sheet (formation clouds, fibres, tooth, a shaded gutter, toasted edges, faint guide rules, thumb
// wear at the outer corner) with a guest's note written across it. The writing is laid out like a hand: every letter
// is drawn on its own with a little wander, tilt and pressure, so the advance of a word is the sum of its letters'
// advances (not measureText of the word, which kerns). Lines wrap at the margin and the whole note shrinks two pixels
// at a time until it fits above the foot of the page. Each page also carries a faint mirror image of the writing on
// its other side, the way ink shows through thin paper.
//
// All sizes are canvas pixels at a 1024 px wide page and scale with the canvas (768 on phones).

// The theme: everything that makes the pages Ferrow's rather than someone else's. Colours that are drawn at several
// strengths are [r, g, b]. setTheme({ ... }) merges over these (one level deep: setTheme({ hand: { family: 'Caveat' } })
// keeps the rest of the hand), and drawPages(items, W, ratio, reverse, theme) does the same for one book.
export const FERROW = {
  paper: '#f0e9d6',                       // the sheet before anything is drawn on it
  fibreDark: [120, 100, 70], fibreLight: [255, 255, 248], formationDark: [150, 130, 95], formationLight: [255, 252, 240],
  gutter: [70, 52, 30], toast: [150, 110, 60], thumb: [141, 106, 64], coffee: [137, 102, 59],
  rules: { color: 'rgba(116,119,103,.13)', top: 330, step: 109, rows: 8 },
  // Ferrow's Edu SA Beginner hand (HANDS[2]): size 76, leading 107, margins 111 and 96, a 2 px drift down each line
  hand: { family: 'Edu SA Beginner', weight: 500, fallback: '"Marker Felt", "Segoe Print", "Bradley Hand", cursive',
    size: 76, leading: 107, margin: 111, right: 96, firstY: 343, dateY: 190, minSize: 60, foot: 310, ink: '#29333f' },
  print: { family: 'Barlow Condensed', fallback: '"Arial Narrow", sans-serif' },   // the bookplate and the stamps
  plate: { ink: '#171615', ink2: '#4a4744', accent: '#c8372d' },
  stamp: { color: '#c8372d', alpha: 0.82, scale: 1 },
};
export const RED = FERROW.stamp.color;
let T = FERROW;
const merge = (base, over = {}) => Object.fromEntries(Object.keys({ ...base, ...over }).map((k) => {
  const b = base[k], o = over[k];
  return [k, o && b && typeof b === 'object' && !Array.isArray(b) ? { ...b, ...o } : o ?? b];
}));
/** Replace the theme for every page drawn after this call (merged over Ferrow's). Returns the theme now in use. */
export function setTheme(over) { T = merge(FERROW, over); return T; }
export const getTheme = () => T;
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;

export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const face = (px, weight = T.hand.weight) => `${weight} ${px}px "${T.hand.family}", ${T.hand.fallback}`;
const caps = (px, weight = 600) => `${weight} ${px}px "${T.print.family}", ${T.print.fallback}`;
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

let toothTile = null;
function tooth() {   // a 256 px tile of fine speckle, drawn once and laid over every sheet as a pattern
  if (toothTile) return toothTile;
  toothTile = make(256, 256);
  const c = toothTile.getContext('2d'), im = c.createImageData(256, 256), d = im.data, R = rng(5);
  for (let i = 0; i < d.length; i += 4) { const n = R() - 0.5, v = n > 0 ? 255 : 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = Math.abs(n) * 2 * 22; }
  c.putImageData(im, 0, 0);
  return toothTile;
}

/** The blank sheet. gutterLeft: the spine is on the page's left (a right-hand page). */
export function paperCanvas(gutterLeft, seed, W, ratio, { coffee = false } = {}) {
  const H = Math.round(W * ratio), cv = make(W, H), c = cv.getContext('2d'), R = rng(seed), k = W / 1024;
  c.fillStyle = T.paper; c.fillRect(0, 0, W, H);
  // formation: soft clouds of slightly denser and thinner paper
  for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H, r = (40 + R() * 160) * k, g = c.createRadialGradient(x, y, 0, x, y, r), d = R() < 0.5; g.addColorStop(0, d ? rgba(T.formationDark, 0.05) : rgba(T.formationLight, 0.07)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  // fibres: short warped strands at two scales, pale and dark
  for (let i = 0; i < 2600; i++) { const x = R() * W, y = R() * H, a = R() * Math.PI, l = (4 + R() * (i % 7 === 0 ? 26 : 10)) * k; c.strokeStyle = R() < 0.6 ? rgba(T.fibreDark, 0.04 + R() * 0.06) : rgba(T.fibreLight, 0.08 + R() * 0.1); c.lineWidth = (0.6 + R() * 0.7) * k; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  // tooth
  c.save(); c.fillStyle = c.createPattern(tooth(), 'repeat'); c.translate(R() * 256, R() * 256); c.fillRect(-256, -256, W + 512, H + 512); c.restore();
  // the gutter: the page curves down into the spine
  const gx = gutterLeft ? 0 : W, gg = c.createLinearGradient(gx, 0, gutterLeft ? 150 * k : W - 150 * k, 0);
  gg.addColorStop(0, rgba(T.gutter, 0.34)); gg.addColorStop(0.35, rgba(T.gutter, 0.1)); gg.addColorStop(1, rgba(T.gutter, 0)); c.fillStyle = gg; c.fillRect(0, 0, W, H);
  // toasted edges, top, bottom and the outer edge
  const e = 26 * k, outer = gutterLeft ? W : 0;
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [[0, 0, 0, e, 0, 0, W, e], [0, H, 0, H - e, 0, H - e, W, e], [outer, 0, gutterLeft ? W - e : e, 0, gutterLeft ? W - e : 0, 0, e, H]]) {
    const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, rgba(T.toast, 0.2)); g.addColorStop(1, rgba(T.toast, 0)); c.fillStyle = g; c.fillRect(rx, ry, rw, rh);
  }
  // faint guide rules, and thumb wear at the outer foot where the pages are turned
  const L = T.rules;
  c.strokeStyle = L.color; c.lineWidth = 1.3 * k;
  for (let row = 0; row < L.rows; row++) { const y = (L.top + row * L.step) * k; c.beginPath(); c.moveTo(80 * k, y); c.lineTo(W - 77 * k, y + 0.7 * k); c.stroke(); }
  const thumb = c.createRadialGradient(outer, H - 12 * k, 1, outer, H - 12 * k, 132 * k);
  thumb.addColorStop(0, rgba(T.thumb, 0.25)); thumb.addColorStop(0.47, rgba(T.thumb, 0.09)); thumb.addColorStop(1, rgba(T.thumb, 0));
  c.fillStyle = thumb; c.fillRect(0, H - 150 * k, W, 150 * k);
  if (coffee) { c.lineWidth = 3.2 * k; c.strokeStyle = rgba(T.coffee, 0.12); c.beginPath(); c.ellipse(W * (gutterLeft ? 0.86 : 0.14), H * 0.86, 65 * k, 58 * k, -0.18, 0.22, 5.55); c.stroke(); }
  return cv;
}

/** A hand: one letter at a time, with wander along the line, tilt, a slight shear and pressure. Returns the end x. */
function pen(c, R, ink, kind, phase, x0, width, drift) {
  return function write(word, x, y, px, fast = 0) {
    c.font = face(px);
    let at = x;
    const chars = Array.from(word);
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i], advance = c.measureText(ch).width, unit = (at - x0) / width;
      const wander = 1.8 * Math.sin(unit * 7 + phase) + 0.8 * Math.sin(unit * 19 + phase);
      c.save(); c.translate(at, y + drift * unit + wander + (R() - 0.5) * 1.4);
      c.rotate((R() - 0.5) * (0.036 + fast * 0.022));
      c.transform(1 + (R() - 0.5) * 0.038, 0, -fast * 0.025, 1 + (R() - 0.5) * 0.047, 0, 0);
      c.fillStyle = ink;
      c.globalAlpha = kind === 'pencil' ? 0.86 + R() * 0.07 : kind === 'fountain' ? (i === 0 || i === chars.length - 1 ? 0.98 : 0.88 + R() * 0.09) : 0.88 + R() * 0.1;
      c.fillText(ch, 0, 0);
      if (kind === 'fountain' || kind === 'ballpoint') { c.globalAlpha = kind === 'fountain' ? 0.15 : 0.07; c.fillText(ch, kind === 'fountain' ? 0.72 : 0.42, 0.32); }
      c.restore(); at += advance;
    }
    return at;
  };
}
const advances = (c, word) => Array.from(word).reduce((sum, ch) => sum + c.measureText(ch).width, 0);

/**
 * Lay out and write one guest's note onto an ink layer: the place and month on top, the note wrapped at the margins and
 * shrunk until it fits, the name signed at the right. entry: { when, text, sign, ink, pen, cross: { word, was }, insert }.
 * Returns the layout, for checks: font size, line count, the furthest right a line reaches and the signature's foot.
 */
export function writeEntry(cv, entry, seed) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, k = W / 1024, R = rng(seed + 771), L = T.hand;
  const margin = (entry.margin ?? L.margin) * k, right = L.right * k, width = W - margin - right;
  let size = (entry.size ?? L.size) * k, leading = (entry.leading ?? L.leading) * k;
  const firstY = (entry.firstY ?? L.firstY) * k, words = entry.text.split(' ');
  const isCross = (w) => entry.cross && w === entry.cross.word, isInsert = (w) => entry.insert && w === entry.insert;
  function arrange() {
    c.font = face(size);
    const gap = advances(c, ' '), lines = []; let line = [], used = 0;
    for (const word of words) {
      const extra = isCross(word) ? advances(c, entry.cross.was + ' ') * 0.73 : 0;
      const wide = isInsert(word) ? size * 0.52 : advances(c, word) + extra;
      if (line.length && used + wide > width - 10 * k) { lines.push(line); line = []; used = 0; }
      line.push({ word, wide, extra }); used += wide + gap;
    }
    if (line.length) lines.push(line);
    return { lines, gap };
  }
  let { lines, gap } = arrange();
  while (firstY + (lines.length - 1) * leading > H - L.foot * k && size > L.minSize * k) { size -= 2 * k; leading -= 2 * k; ({ lines, gap } = arrange()); }
  const ink = entry.ink || L.ink, write = pen(c, R, ink, entry.pen, R() * 6.2832, margin, width, 2 * k);
  let maxRight = 0;
  if (entry.when) write(entry.when, margin, L.dateY * k, Math.round(size * 0.66));
  for (let row = 0; row < lines.length; row++) {
    let x = margin + (R() - 0.5) * 10 * k; const y = firstY + row * leading + (R() - 0.5) * 3 * k;
    for (const { word, wide, extra } of lines[row]) {
      if (isCross(word)) {   // a word written, struck out and written again (Ferrow's Ines: "stayed two three.")
        write(entry.cross.was, x, y - 2 * k, size * 0.72);
        c.save(); c.strokeStyle = ink; c.lineWidth = 4.4 * k; c.beginPath(); c.moveTo(x - 1, y - size * 0.18); c.quadraticCurveTo(x + extra * 0.4, y - size * 0.22, x + extra * 0.9, y - size * 0.37); c.stroke(); c.restore();
        maxRight = Math.max(maxRight, write(word, x + extra, y, size));
      } else if (isInsert(word)) {   // a word added above the line with a caret (Ferrow's Noor: "every morning, even in the rain")
        write(word, x - 0.2 * size, y - 0.8 * size, size * 0.66);
        c.save(); c.strokeStyle = ink; c.lineWidth = 3.4 * k; c.beginPath(); c.moveTo(x, y - 4 * k); c.lineTo(x + wide * 0.42, y - 0.18 * size); c.lineTo(x + wide * 0.74, y - 5 * k); c.stroke(); c.restore();
        maxRight = Math.max(maxRight, x + wide);
      } else maxRight = Math.max(maxRight, write(word, x, y, size));
      x += wide + gap;
    }
  }
  let foot = firstY + (lines.length - 1) * leading;
  if (entry.sign) {
    let sig = Math.round(size * 1.15); c.font = face(sig);
    while (advances(c, entry.sign) > width && sig > size * 0.75) { sig -= 2; c.font = face(sig); }
    const sx = W - right - advances(c, entry.sign), sy = Math.min(H - 126 * k, firstY + lines.length * leading + 70 * k);
    maxRight = Math.max(maxRight, write(entry.sign, sx, sy, sig, 1)); foot = sy;
  }
  return { size: size / k, lines: lines.length, maxRight, limit: W - right, foot, footLimit: H - 110 * k, W, H };
}

/** One line in the hand at x, y (canvas px at a 1024 px page): titles, captions, a host's note. Returns the end x. */
export function writeLine(cv, text, x, y, px, { ink = T.hand.ink, pen: kind = 'pencil', seed = 1, fast = 0 } = {}) {
  const c = cv.getContext('2d'), k = cv.width / 1024, R = rng(seed + 97);
  const write = pen(c, R, ink, kind, R() * 6.2832, x * k, Math.max(1, cv.width - x * k - T.hand.right * k), 2 * k);
  return write(text, x * k, y * k, px * k, fast);
}

/** A pen sketch: wobbly strokes drawn twice, slightly apart, like a quick drawing in the margin. */
function stroke(c, pts, R, ink, lw) {
  for (let pass = 0; pass < 2; pass++) {
    c.beginPath(); c.strokeStyle = ink; c.lineWidth = lw * (pass ? 0.6 : 1); c.globalAlpha = pass ? 0.45 : 0.85; c.lineCap = 'round'; c.lineJoin = 'round';
    pts.forEach(([x, y], i) => { const jx = (R() - 0.5) * lw * 0.9, jy = (R() - 0.5) * lw * 0.9; i ? c.lineTo(x + jx, y + jy) : c.moveTo(x + jx, y + jy); });
    c.stroke();
  }
  c.globalAlpha = 1;
}
const seg = (a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
function fir(c, x, y, h, R, ink, lw) {   // a fir: a trunk and five zigzag tiers
  stroke(c, seg([x, y], [x, y - h]), R, ink, lw);
  for (let t = 0; t < 5; t++) { const yy = y - h * (0.18 + t * 0.17), w = h * (0.34 - t * 0.06); stroke(c, [[x - w, yy + h * 0.05], [x, yy - h * 0.12], [x + w, yy + h * 0.05]], R, ink, lw); }
}
/** kind: 'cabin' (a gabled cabin with a big window and two firs), 'jetty' (water, a jetty, the sun), 'firs', 'table'. */
export function sketch(cv, kind, cx, cy, s, ink = T.hand.ink, seed = 1) {
  const c = cv.getContext('2d'), R = rng(seed + 31), k = cv.width / 1024, lw = 3.1 * k;
  s *= k; cx *= k; cy *= k;
  c.save();
  if (kind === 'cabin') {
    const w = 1.5 * s, h = 0.8 * s;
    stroke(c, seg([cx - 2.4 * s, cy], [cx + 2.4 * s, cy], 14), R, ink, lw);                                   // the ground
    stroke(c, [[cx - w / 2, cy], [cx - w / 2, cy - h], [cx, cy - h - 0.75 * s], [cx + w / 2, cy - h], [cx + w / 2, cy]], R, ink, lw);   // the walls and the gable
    stroke(c, [[cx - w / 2 - 0.12 * s, cy - h + 0.08 * s], [cx, cy - h - 0.86 * s], [cx + w / 2 + 0.12 * s, cy - h + 0.08 * s]], R, ink, lw);   // the roof's overhang
    stroke(c, [[cx - 0.5 * s, cy], [cx - 0.5 * s, cy - 0.5 * s], [cx - 0.2 * s, cy - 0.5 * s], [cx - 0.2 * s, cy]], R, ink, lw);   // the door
    stroke(c, [[cx, cy - 0.15 * s], [cx, cy - 0.62 * s], [cx + 0.6 * s, cy - 0.62 * s], [cx + 0.6 * s, cy - 0.15 * s], [cx, cy - 0.15 * s]], R, ink, lw);   // the big window
    stroke(c, seg([cx + 0.3 * s, cy - 0.15 * s], [cx + 0.3 * s, cy - 0.62 * s], 3), R, ink, lw * 0.7);
    stroke(c, [[cx + 0.42 * s, cy - h - 0.38 * s], [cx + 0.42 * s, cy - h - 0.62 * s], [cx + 0.56 * s, cy - h - 0.62 * s], [cx + 0.56 * s, cy - h - 0.3 * s]], R, ink, lw);   // the chimney
    for (let i = 0; i < 3; i++) stroke(c, Array.from({ length: 8 }, (_, j) => [cx + 0.5 * s + Math.sin(j * 0.9 + i) * 0.08 * s + j * 0.04 * s, cy - h - 0.72 * s - j * 0.07 * s - i * 0.02 * s]), R, ink, lw * 0.6);   // smoke
    fir(c, cx - 1.65 * s, cy, 1.5 * s, R, ink, lw); fir(c, cx + 1.7 * s, cy, 1.2 * s, R, ink, lw); fir(c, cx + 2.1 * s, cy, 0.8 * s, R, ink, lw);
  } else if (kind === 'jetty') {
    for (let i = 0; i < 4; i++) stroke(c, seg([cx - 2.2 * s + i * 0.3 * s, cy + i * 0.22 * s], [cx + 2.2 * s - i * 0.4 * s, cy + i * 0.22 * s], 10), R, ink, lw * 0.75);   // water
    stroke(c, [[cx - 2.3 * s, cy - 0.1 * s], [cx + 0.4 * s, cy - 0.1 * s]], R, ink, lw);                    // the jetty's deck
    for (let i = 0; i < 4; i++) stroke(c, seg([cx - 2 * s + i * 0.75 * s, cy - 0.1 * s], [cx - 2 * s + i * 0.75 * s, cy + 0.32 * s], 3), R, ink, lw);
    const sx = cx + 1.4 * s, sy = cy - 0.95 * s, r = 0.38 * s;
    stroke(c, Array.from({ length: 19 }, (_, i) => [sx + Math.cos(i / 18 * 6.283) * r, sy + Math.sin(i / 18 * 6.283) * r]), R, ink, lw);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; stroke(c, [[sx + Math.cos(a) * r * 1.35, sy + Math.sin(a) * r * 1.35], [sx + Math.cos(a) * r * 1.75, sy + Math.sin(a) * r * 1.75]], R, ink, lw * 0.8); }
  } else if (kind === 'firs') {
    stroke(c, seg([cx - 1.6 * s, cy], [cx + 1.6 * s, cy], 10), R, ink, lw);
    fir(c, cx - 0.8 * s, cy, 1.4 * s, R, ink, lw); fir(c, cx, cy, 1.9 * s, R, ink, lw); fir(c, cx + 0.85 * s, cy, 1.2 * s, R, ink, lw);
  } else if (kind === 'table') {   // a long table seen from above, eight plates round it
    stroke(c, [[cx - 1.8 * s, cy - 0.4 * s], [cx + 1.8 * s, cy - 0.4 * s], [cx + 1.8 * s, cy + 0.4 * s], [cx - 1.8 * s, cy + 0.4 * s], [cx - 1.8 * s, cy - 0.4 * s]], R, ink, lw);
    for (let i = 0; i < 8; i++) { const x = cx + (-1.35 + (i % 4) * 0.9) * s, y = cy + (i < 4 ? -0.62 : 0.62) * s, r = 0.17 * s; stroke(c, Array.from({ length: 13 }, (_, j) => [x + Math.cos(j / 12 * 6.283) * r, y + Math.sin(j / 12 * 6.283) * r]), R, ink, lw * 0.8); }
  }
  c.restore();
}

/** A rubber stamp in Ferrow red: a double ring, the words round it, a word and a date in the middle, the ink uneven. */
export function stamp(cv, cx, cy, r, { ring = 'FERROW · CABINS FOR WILD PLACES · ', mid = 'THE 50', date = '', seed = 1, angle = -0.2, color = T.stamp.color } = {}) {
  const k = cv.width / 1024; r *= k * T.stamp.scale; cx *= k; cy *= k;
  const S = Math.ceil(r * 2.4), off = make(S, S), c = off.getContext('2d'), R = rng(seed + 401);
  c.translate(S / 2, S / 2); c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 0.055 * r; c.beginPath(); c.arc(0, 0, r, 0, 6.283); c.stroke();
  c.lineWidth = 0.03 * r; c.beginPath(); c.arc(0, 0, r * 0.68, 0, 6.283); c.stroke();
  c.font = caps(r * 0.2, 600); c.textAlign = 'center'; c.textBaseline = 'middle';
  const letters = Array.from(ring);
  letters.forEach((ch, i) => { c.save(); c.rotate(i / letters.length * 6.283); c.translate(0, -r * 0.84); c.fillText(ch, 0, 0); c.restore(); });
  c.font = caps(r * 0.34, 600); c.fillText(mid, 0, date ? -r * 0.12 : 0);
  if (date) { c.font = caps(r * 0.15, 500); c.fillText(date, 0, r * 0.26); }
  // uneven ink: knock out specks and a soft gap where the stamp was pressed lightly
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) { c.globalAlpha = 0.3 + R() * 0.7; c.fillRect(R() * S, R() * S, 1 + R() * 2.4 * k, 1 + R() * 2.4 * k); }
  const g = c.createLinearGradient(0, 0, S, S * 0.3); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
  c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, S, S);
  const p = cv.getContext('2d');
  p.save(); p.translate(cx, cy); p.rotate(angle); p.globalAlpha = T.stamp.alpha; p.drawImage(off, -S / 2, -S / 2); p.restore();
}

/** The bookplate on the inside of the cover, printed: Ferrow's drafting-sheet labels in a thin red frame. */
export function bookplate(cv, lines) {
  const c = cv.getContext('2d'), W = cv.width, k = W / 1024, x = 212 * k, y = 300 * k, w = W - 424 * k, h = 470 * k;
  const { ink, ink2, accent } = T.plate;
  c.save(); c.strokeStyle = accent; c.lineWidth = 2.2 * k; c.strokeRect(x, y, w, h); c.lineWidth = 1 * k; c.strokeRect(x + 12 * k, y + 12 * k, w - 24 * k, h - 24 * k);
  c.fillStyle = ink; c.textAlign = 'center';
  const spaced = (t, px, weight, yy, color, track = 0.2) => { c.font = caps(px, weight); c.fillStyle = color; const ch = Array.from(t), adv = ch.map(a => c.measureText(a).width + px * track), tot = adv.reduce((s, a) => s + a, 0) - px * track; let xx = W / 2 - tot / 2; c.textAlign = 'left'; ch.forEach((a, i) => { c.fillText(a, xx, yy); xx += adv[i]; }); };
  spaced(lines[0], 70 * k, 600, y + 130 * k, ink, 0.24);
  spaced(lines[1], 25 * k, 500, y + 180 * k, ink2, 0.2);
  c.strokeStyle = accent; c.lineWidth = 1.5 * k; c.beginPath(); c.moveTo(W / 2 - 60 * k, y + 228 * k); c.lineTo(W / 2 + 60 * k, y + 228 * k); c.stroke();
  spaced(lines[2], 34 * k, 600, y + 300 * k, ink, 0.18);
  spaced(lines[3], 22 * k, 500, y + 352 * k, accent, 0.22);
  spaced(lines[4], 22 * k, 500, y + 400 * k, ink2, 0.22);
  c.restore();
}

/**
 * Draw every page of a book from its list. Each item: { side: 'left' | 'right', seed, coffee, draw(ink, layout) } or an
 * entry for writeEntry. Returns { canvases, layouts }. reverse(p) names the page on the other side of the same leaf,
 * whose writing shows through faintly (null for the pages glued to the boards).
 */
export function drawPages(items, W, ratio, reverse, theme) {
  if (theme) setTheme(theme);
  const inks = items.map((it, p) => {
    const cv = make(W, Math.round(W * ratio));
    let layout = null;
    if (it.entry) layout = writeEntry(cv, it.entry, it.seed);
    if (it.draw) it.draw(cv);
    return { cv, layout };
  });
  const canvases = items.map((it, p) => {
    const cv = paperCanvas(it.side === 'right', it.seed, W, ratio, it), c = cv.getContext('2d'), q = reverse(p);
    c.save(); c.globalCompositeOperation = 'multiply';
    if (q !== null) { c.globalAlpha = 0.07; c.translate(W, 0); c.scale(-1, 1); c.drawImage(inks[q].cv, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0); }
    c.globalAlpha = 1; c.drawImage(inks[p].cv, 0, 0);
    c.restore();
    return cv;
  });
  return { canvases, layouts: inks.map(i => i.layout) };
}

/** Wait for the theme's faces (at most `ms`), so the first textures are not drawn in a fallback. Set the theme first. */
export function fontsReady(ms = 2500) {
  if (!document.fonts) return Promise.resolve(false);
  const want = [face(T.hand.size), face(50, 400), caps(40, 600), caps(30, 500)].map(f => document.fonts.load(f, 'Aa Ferrow'));
  return Promise.race([Promise.all(want).then(() => true), new Promise(r => setTimeout(() => r(false), ms))]);
}
