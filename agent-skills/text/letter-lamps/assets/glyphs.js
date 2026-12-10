// Letter Lamps: the letters, drawn as polygons so they can be clipped (CSS clip-path) and inset for a glass rim.
// Every letter is a function of its box (w wide, h tall) and its stroke s. The outline comes first, then any counter.
// The skill ships A C D E F H I L M N O T U V X Y Z. Add another with the `shapes` option of createLetterLamps:
//   shapes: { K: { share: .9, hang: (w, h, s) => s / 2, shape: (w, h, s) => [[...outline], [...counter]] } }

const TAU = Math.PI * 2;

/* Points along an ellipse from angle a to angle b (y points down, so -PI/2 is the top). */
function arc(cx, cy, rx, ry, a, b, steps) {
  const out = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = a + (b - a) * (i / steps);
    out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
  }
  return out;
}

/* The horizontal width of a diagonal stroke s wide that crosses dx while it falls dy. */
const slant = (s, dx, dy) => s * Math.sqrt(1 + Math.pow(dx / dy, 2));

export const GLYPHS = {
  // share: the letter's width in units (the height is 1.22 units on a wide screen, 1.5 on a phone).
  // hang: where the cord meets the letter, from its left edge. A letter hangs from a point on its top edge.
  A: {
    share: 1.04,
    hang: (w) => w / 2,
    shape(w, h, s) {
      const a = s * .5, dx = w / 2 - a, d = s * Math.sqrt(1 + Math.pow(dx / h, 2));
      const xl = (y) => dx * (1 - y / h);
      const meet = h * (1 - (w / 2 - d) / dx);
      const bar = s * .82, cb = Math.max(meet + s * .9, h * .58);
      const lo = cb + bar;
      return [
        [[w / 2 - a, 0], [w / 2 + a, 0], [w, h], [w - d, h], [w - xl(lo) - d, lo], [xl(lo) + d, lo], [d, h], [0, h]],
        [[xl(cb) + d, cb], [w / 2, meet], [w - xl(cb) - d, cb]]
      ];
    }
  },
  C: {
    share: .96,
    hang: (w) => w / 2,
    shape(w, h, s) {
      const cx = w / 2, cy = h / 2, rx = w / 2, ry = h / 2, ix = rx - s * 1.05, iy = ry - s * .92, cut = .78;
      return [arc(cx, cy, rx, ry, cut, TAU - cut, 36).concat(arc(cx, cy, ix, iy, TAU - cut, cut, 36))];
    }
  },
  D: {
    share: .94,
    hang: (w, h) => w - Math.min(w * .56, h / 2),
    shape(w, h, s) {
      const rx = Math.min(w * .56, h / 2), arm = s * .92, x = w - rx;
      return [
        [[0, 0], [x, 0]].concat(arc(x, h / 2, rx, h / 2, -Math.PI / 2, Math.PI / 2, 28).slice(1, -1), [[x, h], [0, h]]),
        [[s, arm], [x, arm]].concat(arc(x, h / 2, rx - s * 1.05, h / 2 - arm, -Math.PI / 2, Math.PI / 2, 28).slice(1, -1), [[x, h - arm], [s, h - arm]])
      ];
    }
  },
  E: {
    share: .8,
    hang: (w) => w / 2,
    shape(w, h, s) {
      const arm = s * .95, mid = (h - arm) / 2 - h * .02, reach = w * .86;
      return [[[0, 0], [w, 0], [w, arm], [s, arm], [s, mid], [reach, mid], [reach, mid + arm], [s, mid + arm], [s, h - arm], [w, h - arm], [w, h], [0, h]]];
    }
  },
  F: {
    share: .8,
    hang: (w) => w / 2,
    shape(w, h, s) {
      const arm = s * .95, mid = h * .42, reach = w * .78;
      return [[[0, 0], [w, 0], [w, arm], [s, arm], [s, mid], [reach, mid], [reach, mid + arm], [s, mid + arm], [s, h], [0, h]]];
    }
  },
  H: {
    share: .92,
    hang: (w, h, s) => s / 2,
    shape(w, h, s) {
      const arm = s * .95, mid = (h - arm) / 2;
      return [[[0, 0], [s, 0], [s, mid], [w - s, mid], [w - s, 0], [w, 0], [w, h], [w - s, h], [w - s, mid + arm], [s, mid + arm], [s, h], [0, h]]];
    }
  },
  I: {
    share: .21,
    hang: (w) => w / 2,
    shape: (w, h) => [[[0, 0], [w, 0], [w, h], [0, h]]]
  },
  L: {
    share: .76,
    hang: (w, h, s) => s / 2,
    shape(w, h, s) {
      const arm = s * .95;
      return [[[0, 0], [s, 0], [s, h - arm], [w, h - arm], [w, h], [0, h]]];
    }
  },
  M: {
    share: 1.2,
    hang: (w, h, s) => s / 2,
    shape(w, h, s) {
      const vy = h * .52, t = slant(s, w / 2, vy);
      const k = (w / 2 - t) / vy;                  /* the diagonals' lower edges: x = k * y from each top corner */
      const yl = s / k;                            /* where they leave the stems */
      const vb = (w / 2) / k;                      /* where they would meet, if the baseline did not come first */
      const inner = vb <= h ? [[w / 2, vb]] : [[w - k * h, h], [k * h, h]];
      return [[[0, 0], [t, 0], [w / 2, vy], [w - t, 0], [w, 0], [w, h], [w - s, h], [w - s, yl]].concat(inner, [[s, yl], [s, h], [0, h]])];
    }
  },
  N: {
    share: .96,
    hang: (w, h, s) => s / 2,
    shape(w, h, s) {
      const t = slant(s, w - s, h);
      const y1 = h * (w - s - t) / (w - t), y2 = h * s / (w - t);
      return [[[0, 0], [t, 0], [w - s, y1], [w - s, 0], [w, 0], [w, h], [w - t, h], [s, y2], [s, h], [0, h]]];
    }
  },
  O: {
    share: 1.06,
    hang: (w) => w / 2,
    shape(w, h, s) {
      return [
        arc(w / 2, h / 2, w / 2, h / 2, 0, TAU, 56).slice(0, -1),
        arc(w / 2, h / 2, w / 2 - s * 1.05, h / 2 - s * .92, 0, TAU, 56).slice(0, -1)
      ];
    }
  },
  T: {
    share: 1,
    hang: (w) => w / 2,
    shape(w, h, s) {
      const arm = s * .95, a = (w - s) / 2;
      return [[[0, 0], [w, 0], [w, arm], [a + s, arm], [a + s, h], [a, h], [a, arm], [0, arm]]];
    }
  },
  U: {
    share: .92,
    hang: (w, h, s) => s / 2,
    shape(w, h, s) {
      const ry = Math.min(h * .42, w * .55), cy = h - ry;
      const inner = arc(w / 2, cy, w / 2 - s, ry - s * .92, Math.PI, 0, 30).slice(1, -1);
      const outer = arc(w / 2, cy, w / 2, ry, 0, Math.PI, 30).slice(1, -1);
      return [[[0, 0], [s, 0], [s, cy]].concat(inner, [[w - s, cy], [w - s, 0], [w, 0], [w, cy]], outer, [[0, cy]])];
    }
  },
  V: {
    share: 1.02,
    hang: (w, h, s) => slant(s, w / 2 - s * .5, h) / 2,
    shape(w, h, s) {
      const a = s * .5, dx = w / 2 - a, t = slant(s, dx, h);
      return [[[0, 0], [t, 0], [w / 2, h * (w / 2 - t) / dx], [w - t, 0], [w, 0], [w / 2 + a, h], [w / 2 - a, h]]];
    }
  },
  X: {
    share: .98,
    hang: (w, h, s) => slant(s, w - s, h) / 2,
    shape(w, h, s) {
      const t = slant(s, w - s, h);
      return [[
        [0, 0], [t, 0], [w / 2, h * (w - 2 * t) / (2 * (w - t))], [w - t, 0], [w, 0], [(w + t) / 2, h / 2],
        [w, h], [w - t, h], [w / 2, h * w / (2 * (w - t))], [t, h], [0, h], [(w - t) / 2, h / 2]
      ]];
    }
  },
  Y: {
    share: 1,
    hang: (w, h, s) => slant(s, w / 2, h * .5) / 2,
    shape(w, h, s) {
      const jy = h * .5, t = slant(s, w / 2, jy), c = (w / 2 - t / 2) / jy;
      const ya = (w / 2 - s / 2) / c, yj = (w / 2 - t) / c;
      return [[[0, 0], [t, 0], [w / 2, yj], [w - t, 0], [w, 0], [w / 2 + s / 2, ya], [w / 2 + s / 2, h], [w / 2 - s / 2, h], [w / 2 - s / 2, ya]]];
    }
  },
  Z: {
    share: .86,
    hang: (w) => w / 2,
    shape(w, h, s) {
      const arm = s * .95, t = slant(s, w - s, h - 2 * arm);
      return [[[0, 0], [w, 0], [w, arm], [t, h - arm], [w, h - arm], [w, h], [0, h], [0, h - arm], [w - t, arm], [0, arm]]];
    }
  }
};

const area = (pts) => pts.reduce((sum, p, i) => {
  const q = pts[(i + 1) % pts.length];
  return sum + p[0] * q[1] - q[0] * p[1];
}, 0);

/* Moves every edge of the outline inward by d and every edge of a counter outward, so the glass gets a polished rim.
   Each corner moves along the sum of its two edge normals over (1 + their dot product): the miter. */
export function inset(polys, d) {
  return polys.map((pts, k) => {
    const sign = (area(pts) > 0 ? 1 : -1) * (k === 0 ? 1 : -1);
    return pts.map((p, i) => {
      const a = pts[(i - 1 + pts.length) % pts.length];
      const b = pts[(i + 1) % pts.length];
      let ax = p[0] - a[0], ay = p[1] - a[1], bx = b[0] - p[0], by = b[1] - p[1];
      const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
      ax /= la; ay /= la; bx /= lb; by /= lb;
      const n1x = -ay * sign, n1y = ax * sign, n2x = -by * sign, n2y = bx * sign;
      const k2 = Math.max(.2, 1 + n1x * n2x + n1y * n2y);
      return [p[0] + d * (n1x + n2x) / k2, p[1] + d * (n1y + n2y) / k2];
    });
  });
}

const r2 = (v) => Math.round(v * 100) / 100;
/* Polygons to a CSS clip-path. evenodd, so a counter is a hole. */
export const clipOf = (polys) => 'path(evenodd, "' + polys.map((pts) => 'M' + pts.map((p) => r2(p[0]) + ' ' + r2(p[1])).join('L') + 'Z').join('') + '")';
