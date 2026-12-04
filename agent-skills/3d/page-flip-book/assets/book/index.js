// Page-Flip Book: a 3D book whose leaves turn with the scroll, from Ferrow's guestbook.
//   bend.js    the bend rig (one leaf's angle integrated across its width)
//   book.js    the book around the leaves, and the stacks they rest in
//   pages.js   canvas pages: paper, a hand that writes, sketches, stamps, the bookplate
//   reader.js  scroll to leaves, and the camera that reads one spread at a time
export { NS, CURL, LIFT, BULGE, leafProfile, arcLength, leafGeometry, bendLeaf } from './bend.js';
export { DIMS, STACK, buildBook } from './book.js';
export { FERROW, RED, setTheme, getTheme, rng, paperCanvas, writeEntry, writeLine, sketch, stamp, bookplate, drawPages, fontsReady } from './pages.js';
export { PACE, CAMERA, createReader, cameraAt, fitClear, follow, io, ss, clamp } from './reader.js';
