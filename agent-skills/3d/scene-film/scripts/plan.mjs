// A film plan, turned into one view per frame. Shared by scripts/render-film.mjs (which renders the frames) and by any
// page that wants to replay the same plan live (the demo does, to show both sides frame for frame). Pure functions, no
// DOM, no Node: the same file runs in both.
//
// A plan (film.json):
//   {
//     "seconds": 10, "fps": 24,   ("duration" is read too, then the last key's time)
//     "clock": 40,            the page clock T at the first frame (T = clock + t). Ferrow: 40, past every one-time
//                             animation on its clock (the loader's drawing ran from T 0.9 to 4.4)
//     "ease": "inout",        how the camera moves between keys: "inout" (cubic, Ferrow) or "linear"
//     "sEase": "inout",       the same for the story position s (Ferrow eased it too)
//     "keys": [ { "t": 0, "eye": [x, y, z], "look": [x, y, z], "fov": 54, "s": 0.775 }, { "t": 10, ... } ],
//     "dof": [12, 8, 6],      optional, passed to the hook on every frame: [focus metres, blur, cap] (a key may carry its own)
//     "post": "lens"          optional, what the encoder adds after the frames: "lens" (bloom and grain) or "none"
//   }
// Any other field in a key is passed through: numbers and arrays of numbers are interpolated, anything else is held.

const inout = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
const clamp01 = u => Math.min(Math.max(u, 0), 1)
const lerp = (a, b, u) => a + (b - a) * u
const mix = (a, b, u) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], u)) : typeof a === 'number' ? lerp(a, b, u) : a

/** The film's length: "seconds", or "duration" (a plan written without this file), or the last key's time. */
export const secondsOf = plan => plan.seconds ?? plan.duration ?? plan.keys?.[plan.keys.length - 1]?.t ?? 10
/** Number of frames in the film. Frame f is drawn at t = f / fps, so the last frame sits one frame before the end. */
export const frameCount = plan => Math.round(secondsOf(plan) * (plan.fps ?? 24))

/** The view the hook gets at t seconds into the film. */
export function viewAt(plan, t) {
  const K = plan.keys
  if (!K || !K.length) throw Error('plan has no keys')
  if (K.length === 1) return finish(plan, { ...K[0] }, t)
  let i = 0
  while (i < K.length - 2 && t > K[i + 1].t) i++
  const A = K[i], B = K[i + 1]
  const u = B.t > A.t ? clamp01((t - A.t) / (B.t - A.t)) : 0
  const e = plan.ease === 'linear' ? u : inout(u)
  const es = plan.sEase === 'linear' ? u : inout(u)
  const v = {}
  for (const k of Object.keys(A)) {
    if (k === 't') continue
    v[k] = k === 's' ? lerp(A.s, B.s, es) : (k in B ? mix(A[k], B[k], e) : A[k])
  }
  return finish(plan, v, t)
}

function finish(plan, v, t) {
  delete v.t
  v.T = (plan.clock ?? 40) + t
  if (plan.dof && !v.dof) v.dof = plan.dof
  return v
}

/** The view for frame f. */
export const frameView = (plan, f) => viewAt(plan, f / (plan.fps ?? 24))
