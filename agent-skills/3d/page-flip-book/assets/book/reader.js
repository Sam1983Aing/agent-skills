// The reader: how the scroll turns the leaves, and the camera that reads one spread at a time.
//
// Ferrow (js/table-book.js, frame and camAt) ran one turn on a 470 vh track: the open book held for 0.15 of it (about
// 0.7 of a screen), the leaf turned over the next 0.21 (about one screen) on an ease-in-out cubic, then the camera stood
// up and left the room. Here the same rhythm repeats for every leaf: a rest on each spread, a turn of one screen, a rest
// on the next. Positions P are in screens of scroll (100 vh). P from -1 to 0 is the first leaf's turn, played by
// itself on load, so P = 0 (the top of the page) already shows the second spread.
//
// The camera sits at the table like Ferrow's (35 degrees down, a 30 degree lens) and reads: during a rest its target
// drifts from the left page to the right one, during a turn it follows the leaf back to the left page of the next
// spread. On a wide screen the drift is small and the whole spread stays in frame. On a phone only a page fits, so the
// drift becomes a pan from one page to the other.

export const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
export const io = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };   // Ferrow's turn easing
export const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// Screens of scroll per part (Ferrow: about 0.7 of a screen of rest before the turn and one screen for the turn)
export const PACE = { rest: 0.8, turn: 1.0, pull: 1.0, end: 0.4 };
// The camera. elevation, fov and the 0.83 m distance at 1728 x 992 are Ferrow's seat at the table (eye 0.475 m over
// the page, 0.68 m back). fitW and fitH say how much must stay in frame, so the distance follows the window.
export const CAMERA = {
  elevation: 35, fov: 30, fitW: 0.9, fitH: 0.44, phoneFitW: 0.235, phoneFitH: 0.36,
  pan: 0.022, lean: 0.035, endElevation: 58, endFitW: 1.3, phoneEndFitW: 0.62,
  offset: [-0.05, 0.075], phoneOffset: [0, -0.045],
};

export function createReader({ leaves, intro = true, pace = PACE } = {}) {
  const segs = [];
  let at = 0;
  if (intro) segs.push({ type: 'turn', leaf: 0, from: -pace.turn, to: 0, intro: true });
  for (let s = intro ? 1 : 0; s <= leaves; s++) {
    segs.push({ type: 'rest', spread: s, from: at, to: (at += pace.rest) });
    if (s < leaves) segs.push({ type: 'turn', leaf: s, from: at, to: (at += pace.turn) });
  }
  segs.push({ type: 'pull', from: at, to: (at += pace.pull) });
  segs.push({ type: 'end', from: at, to: (at += pace.end) });
  const total = at, start = intro ? -pace.turn : 0;
  const turns = segs.filter((s) => s.type === 'turn');

  /** Everything that follows from the position P. snap: reduced motion, the leaves cut at mid-turn and nothing drifts. */
  function stateAt(P, snap = false) {
    P = clamp(P, start, total);
    const thetas = new Array(leaves).fill(0);
    for (const s of turns) {
      const t = (P - s.from) / (s.to - s.from);
      thetas[s.leaf] = snap ? (t >= 0.5 ? Math.PI : 0) : Math.PI * io(t);
    }
    let seg = segs[segs.length - 1];
    for (const s of segs) if (P < s.to) { seg = s; break; }
    const t = clamp((P - seg.from) / (seg.to - seg.from));
    let read = 0, lean = 0, pull = 0;
    if (seg.type === 'rest') { read = -1 + 2 * ss(t); lean = -Math.sin(Math.PI * t); }
    else if (seg.type === 'turn') { read = 1 - 2 * io(t); lean = Math.sin(Math.PI * t); }
    else if (seg.type === 'pull') { read = 1 - ss(t); pull = ss(t); }
    else pull = 1;
    if (snap) { read = 0; lean = 0; pull = seg.type === 'end' || (seg.type === 'pull' && t >= 0.5) ? 1 : 0; }
    const spread = thetas.filter((th) => th > Math.PI / 2).length;
    return { P, thetas, seg, t, read, lean, pull, spread };
  }

  /** Where leaf k is at turn fraction t, in screens of scroll (null for the first leaf, which turns by itself). */
  function scrollFor(k, t) {
    const s = turns.find((x) => x.leaf === k);
    return !s || s.intro ? null : s.from + (s.to - s.from) * clamp(t);
  }

  return { segs, total, start, stateAt, scrollFor, leaves };
}

/**
 * The camera for a state, in the book's world frame (spine along z, right page on +x, the reader on +z, the page
 * surface at height top). Returns eye, target, fov and the lens shift (a fraction of the screen, for setViewOffset).
 * zoom and shift leave room for the page's own UI: zoom multiplies the reading distance, shift moves the lens shift
 * (fractions of the screen). fitClear works them out from the page's UI rectangles.
 */
export function cameraAt(st, { aspect, top, cam = CAMERA, zoom = 1, shift = [0, 0] }) {
  const pf = clamp((1.25 - aspect) / 0.65);                       // 0 on a wide screen, 1 on a phone held upright
  const vt = Math.tan((cam.fov * Math.PI) / 360), ht = vt * aspect;
  const fitW = lerp(cam.fitW, cam.phoneFitW, pf), fitH = lerp(cam.fitH, cam.phoneFitH, pf);
  const read = Math.max(fitW / 2 / ht, fitH / 2 / vt);
  const endW = lerp(cam.endFitW, cam.phoneEndFitW, pf), end = Math.max(endW / 2 / ht, 0.36 / 2 / vt) * 1.05;
  const p = st.pull, d = lerp(read * zoom * (1 + cam.lean * st.lean), end, p);
  const el = (lerp(cam.elevation, cam.endElevation, p) * Math.PI) / 180;
  const pan = lerp(cam.pan, 0.0925, pf);                          // a page's centre is 0.0925 m from the spine
  const target = [st.read * pan * (1 - p), top, 0.004 * (1 - p)];
  const eye = [target[0], target[1] + d * Math.sin(el), target[2] + d * Math.cos(el)];
  const [ox, oy] = [lerp(cam.offset[0], cam.phoneOffset[0], pf), lerp(cam.offset[1], cam.phoneOffset[1], pf)];
  return { eye, target, fov: cam.fov, offset: [(ox + shift[0]) * (1 - 0.6 * p), oy + shift[1] * (1 - p)], distance: d, phone: pf };
}

/**
 * The scroll's weight without a library: P chases the scroll position with an exponential follow. tau is the time to
 * close 63% of the gap (0.08 s is light, 0.16 s is close to Lenis at lerp 0.085). Call once a frame with the frame's dt.
 */
export function follow(P, goal, dt, tau = 0.12) {
  const next = P + (goal - P) * (1 - Math.exp(-dt / tau));
  return Math.abs(goal - next) < 1e-4 ? goal : next;
}

/**
 * Fit the open book around the page's own UI. project(state, fit) places the camera for that state with that fit and
 * returns the book's screen points as [x, y] px (the open book's corners are enough). poses: the states to keep clear
 * (both ends of a rest and mid-turn cover every reading position). rects: the UI to keep clear, as DOMRects (cards
 * beside the book; leave out bars that run across a phone). Each step backs the camera off 3% and moves the lens
 * shift away from whatever the book overlaps, until every pose is gap px clear of every rect.
 */
export function fitClear({ project, poses, rects, width, gap = 16, steps = 24 }) {
  const fit = { zoom: 1, shift: [0, 0] };
  for (let i = 0; i < steps; i++) {
    let push = 0, hit = false;
    for (const st of poses) {
      const q = project(st, fit), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
      const bb = { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
      for (const r of rects) {
        const ox = Math.min(bb.r, r.right + gap) - Math.max(bb.l, r.left - gap), oy = Math.min(bb.b, r.bottom + gap) - Math.max(bb.t, r.top - gap);
        if (ox <= 0 || oy <= 0) continue;
        hit = true;
        push += ((r.left + r.right) / 2 > (bb.l + bb.r) / 2 ? -1 : 1) * (ox / width);   // away from the rect's side
      }
    }
    if (!hit) break;
    fit.shift[0] += clamp(push * 0.6, -0.03, 0.03);
    fit.zoom *= 1.03;
  }
  return fit;
}
