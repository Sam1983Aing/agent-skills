// Staging, not the technique: a live canvas standing in for Ferrow's walk-through, the fourth picture of the run.
// The porch of the Ferrow 50 at dusk, seen from the foot of its two steps, painted in 2D every frame it is needed:
// the stove and the wall lamp flicker, the birches by the posts sway, the view breathes a little. It moves, so the
// change has to read it as a live picture, not a still. Procedural, no image.

const seeded = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

export function createPorch(view, { before = null } = {}) {
  const cv = document.createElement('canvas');
  cv.className = 'pic live'; cv.dataset.i = '3';
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'The porch of the Ferrow 50 at dusk, drawn live');
  view.insertBefore(cv, before);
  const ctx = cv.getContext('2d', { alpha: false });
  const rnd = seeded(50);
  const boards = Array.from({ length: 140 }, () => rnd());   // a shade per cladding board, the same on every visit
  const deck = Array.from({ length: 40 }, () => rnd());
  let frames = 0;

  function fit() {
    const w = Math.max(2, Math.round(cv.clientWidth)), h = Math.max(2, Math.round(cv.clientHeight));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }

  function birch(x, top, bottom, wd, sway, t) {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const y0 = top + (bottom - top) * i / n, y1 = top + (bottom - top) * (i + 1) / n;
      const dx = sway * Math.pow(1 - i / n, 2) * Math.sin(t * .7 + x * .01);
      ctx.fillStyle = i % 5 === 2 ? '#8f8a80' : '#cfcabd';
      ctx.fillRect(x + dx - wd / 2, y0, wd, y1 - y0 + 1);
      if ((i * 7) % 3 === 0) { ctx.fillStyle = '#2a2724'; ctx.fillRect(x + dx - wd / 2 + wd * .15, y0 + (y1 - y0) * .4, wd * .55, Math.max(1.5, wd * .08)); }
    }
  }

  // The scene is composed in a 16:10 frame and covers the canvas the way object-fit: cover would, centred on the glass,
  // but in the painting itself: the canvas's pixels then sit exactly on the view, which is what the change maps.
  const W = 1600, H = 1000, FOCUS = .6;
  function paint(t) {
    fit();
    const cw = cv.width, ch = cv.height, s = Math.max(cw / W, ch / H) * 1.02;
    const left = Math.min(Math.max(W * FOCUS - cw / s / 2, 0), W - cw / s), top0 = (H - ch / s) / 2;
    const fl = .82 + .1 * Math.sin(t * 7.3) + .06 * Math.sin(t * 13.1 + 1) + .04 * Math.sin(t * 23.7 + 2);   // fire and lamp flicker
    ctx.save();
    // the view breathes: a slow drift of a few pixels (the 2 % of extra cover keeps the edges out of sight)
    ctx.translate(Math.sin(t * .5) * cw * .003 - cw * .01, Math.cos(t * .43) * ch * .003 - ch * .01);
    ctx.scale(s, s); ctx.translate(-left, -top0);
    // dusk forest beyond the posts
    let g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#33434c'); g.addColorStop(.55, '#1d2826'); g.addColorStop(1, '#131816');
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    for (let i = 0; i < 9; i++) {   // pines far back
      const x = (i / 8) * W * 1.1 - W * .05, wd = W * (.006 + .004 * (i % 3));
      ctx.fillStyle = '#121916'; ctx.fillRect(x, 0, wd, H * .8);
    }
    const L = W * .06, R = W * .94, top = H * .2, base = H * .68, vx = W * .52, vy = H * .44;
    // the charred larch wall, board by board
    ctx.fillStyle = '#211b17'; ctx.fillRect(L, top, R - L, base - top);
    const bw = Math.max(6, W / 96);
    for (let i = 0, x = L; x < R; i++, x += bw) {
      const s = boards[i % boards.length];
      ctx.fillStyle = `rgb(${30 + s * 16},${25 + s * 12},${21 + s * 10})`;
      ctx.fillRect(x + 1, top, bw - 1.5, base - top);
    }
    // the glass wall: the room inside, warm
    const gx0 = W * .37, gx1 = W * .9, gy0 = H * .245, gy1 = H * .66;
    g = ctx.createLinearGradient(0, gy0, 0, gy1);
    g.addColorStop(0, `rgb(${226 * fl + 20},${170 * fl + 14},${100 * fl})`); g.addColorStop(.6, `rgb(${170 * fl},${100 * fl},${52 * fl})`); g.addColorStop(1, '#4a2c19');
    ctx.fillStyle = g; ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
    ctx.strokeStyle = 'rgba(90, 52, 26, .55)'; ctx.lineWidth = 1;   // the far wall's boards
    for (let x = gx0 + 8; x < gx1; x += bw * 1.4) { ctx.beginPath(); ctx.moveTo(x, gy0); ctx.lineTo(x, gy1 * .96); ctx.stroke(); }
    // the stove, its window alive
    const sx = W * .43, sy = H * .44, sw = W * .05, sh = H * .17;
    ctx.fillStyle = '#16120f'; ctx.fillRect(sx, sy, sw, sh); ctx.fillRect(sx + sw * .4, gy0, sw * .2, sy - gy0);
    const fire = ctx.createRadialGradient(sx + sw / 2, sy + sh * .55, 1, sx + sw / 2, sy + sh * .55, sw * .5);
    fire.addColorStop(0, `rgba(255, ${200 * fl}, 110, 1)`); fire.addColorStop(1, `rgba(200, ${70 * fl}, 20, ${.85 * fl})`);
    ctx.fillStyle = fire; ctx.fillRect(sx + sw * .2, sy + sh * .3, sw * .6, sh * .45);
    // the table for eight and the pendant over it
    ctx.fillStyle = '#2b1a10';
    ctx.fillRect(W * .56, H * .53, W * .22, H * .022); ctx.fillRect(W * .575, H * .55, W * .008, H * .1); ctx.fillRect(W * .765, H * .55, W * .008, H * .1);
    ctx.fillRect(W * .52, H * .5, W * .03, H * .012); ctx.fillRect(W * .52, H * .5, W * .006, H * .15);   // a chair
    ctx.strokeStyle = '#1b130d'; ctx.beginPath(); ctx.moveTo(W * .67, gy0); ctx.lineTo(W * .67, H * .36); ctx.stroke();
    const lamp = ctx.createRadialGradient(W * .67, H * .38, 2, W * .67, H * .38, W * .07);
    lamp.addColorStop(0, `rgba(255, 236, 190, ${fl})`); lamp.addColorStop(.25, `rgba(255, 196, 120, ${.5 * fl})`); lamp.addColorStop(1, 'rgba(255, 170, 90, 0)');
    ctx.fillStyle = lamp; ctx.fillRect(W * .58, H * .3, W * .18, H * .18);
    ctx.fillStyle = '#1b130d'; ctx.beginPath(); ctx.moveTo(W * .655, H * .37); ctx.lineTo(W * .685, H * .37); ctx.lineTo(W * .675, H * .355); ctx.lineTo(W * .665, H * .355); ctx.fill();
    // mullions and the frame
    ctx.fillStyle = '#0f0c0a';
    const fw = Math.max(3, W * .004);
    ctx.fillRect(gx0 - fw, gy0 - fw, gx1 - gx0 + 2 * fw, fw * 1.6); ctx.fillRect(gx0 - fw, gy1 - fw * .6, gx1 - gx0 + 2 * fw, fw * 1.6);
    for (const f of [0, 1 / 3, 2 / 3, 1]) ctx.fillRect(gx0 + (gx1 - gx0) * f - fw / 2, gy0, fw, gy1 - gy0);
    ctx.fillRect(gx0, gy0 + (gy1 - gy0) * .2, gx1 - gx0, fw * .7);
    // the oak door, which opens out
    const dx0 = W * .16, dx1 = W * .29, dy0 = H * .27;
    ctx.fillStyle = '#7d5f3f'; ctx.fillRect(dx0, dy0, dx1 - dx0, base - dy0);
    ctx.strokeStyle = 'rgba(40, 26, 14, .6)';
    for (let x = dx0 + (dx1 - dx0) / 5; x < dx1 - 2; x += (dx1 - dx0) / 5) { ctx.beginPath(); ctx.moveTo(x, dy0); ctx.lineTo(x, base); ctx.stroke(); }
    ctx.fillStyle = '#c9b48f'; ctx.fillRect(dx1 - (dx1 - dx0) * .16, H * .47, W * .004, H * .05);
    // the wall lamp by the door, and its pool of light
    const wl = ctx.createRadialGradient(W * .325, H * .33, 1, W * .325, H * .33, W * .09);
    wl.addColorStop(0, `rgba(255, 230, 180, ${.95 * fl})`); wl.addColorStop(.12, `rgba(255, 190, 110, ${.35 * fl})`); wl.addColorStop(1, 'rgba(255, 160, 80, 0)');
    ctx.fillStyle = wl; ctx.fillRect(W * .23, H * .23, W * .19, H * .22);
    // the roof's underside, its boards running back to the wall
    ctx.fillStyle = '#17120f';
    ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(W + 20, -20); ctx.lineTo(R + W * .02, top); ctx.lineTo(L - W * .02, top); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70, 54, 42, .8)'; ctx.lineWidth = 1.2;
    for (let i = 0; i <= 28; i++) {
      const x = -W * .1 + W * 1.2 * i / 28, k = top / Math.max(1, vy);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (vx - x) * k, top); ctx.stroke();
    }
    ctx.fillStyle = '#0d0a08'; ctx.fillRect(L - W * .02, top - H * .012, R - L + W * .04, H * .016);   // the beam
    // the deck, boards running out toward us, lit from the glass
    g = ctx.createLinearGradient(0, base, 0, H * .86);
    g.addColorStop(0, `rgb(${138 + 34 * fl},${108 + 22 * fl},${78 + 10 * fl})`); g.addColorStop(1, '#5a4d42');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(L, base); ctx.lineTo(R, base); ctx.lineTo(W + 40, H * .86); ctx.lineTo(-40, H * .86); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(32, 26, 21, .75)'; ctx.lineWidth = 1.3;
    for (let i = 0; i <= 34; i++) {
      const xb = L + (R - L) * i / 34, t2 = (H * .86 - base) / Math.max(1, base - vy);
      ctx.beginPath(); ctx.moveTo(xb, base); ctx.lineTo(xb + (xb - vx) * t2, H * .86); ctx.stroke();
      if (deck[i] > .7) { ctx.fillStyle = 'rgba(20, 16, 12, .18)'; ctx.fillRect(xb, base + 2, (R - L) / 34, H * .86 - base - 2); }
    }
    // two steps up
    for (const [y0, y1, c0, c1] of [[.86, .9, '#857463', '#2b241f'], [.93, .96, '#76675a', '#221c18']]) {
      ctx.fillStyle = c0; ctx.fillRect(-20, H * y0, W + 40, H * (y1 - y0));
      ctx.fillStyle = c1; ctx.fillRect(-20, H * y1, W + 40, H * (y0 === .86 ? .03 : .06));
    }
    // the posts, and a birch at each side swaying in front of the forest
    ctx.fillStyle = '#100c0a';
    ctx.fillRect(L - W * .012, top, W * .02, H * .86 - top); ctx.fillRect(R - W * .008, top, W * .02, H * .86 - top);
    birch(W * .02, -20, H * .9, Math.max(8, W * .014), W * .006, t);
    birch(W * .975, -20, H * .9, Math.max(9, W * .017), W * .007, t + 2);
    ctx.restore();
    frames++;
  }

  return { canvas: cv, paint, fit, get frames() { return frames; } };
}
