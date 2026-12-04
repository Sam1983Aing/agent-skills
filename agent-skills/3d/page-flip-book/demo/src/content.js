// What is written in the demo's book: Ferrow's guests (js/guests-options.js, PEOPLE and BOOK) and a few pages around
// them, ten pages on four leaves. One hand (Edu SA Beginner, Ferrow's pencil hand), each guest with their own pen.
import { writeLine, sketch, stamp, bookplate } from '../../assets/book/pages.js';

export const LEAVES = 4;

const G = {
  ines: { when: 'Tallmoss, October', sign: 'Ines', ink: '#292b2d', pen: 'liner', cross: { word: 'three.', was: 'two' },
    text: 'We booked one night and stayed three. The bed faces the trees, and every morning I sat there with my coffee until it went cold.' },
  noor: { when: 'Still Water, August', sign: 'Noor, Yusuf and the kids', ink: '#263e73', pen: 'ballpoint', insert: 'even',
    text: 'The kids claimed the loft on the first night and we didn’t see them again until breakfast. I swam off the jetty every morning, even in the rain.' },
  lea: { when: 'High Larch, January', sign: 'Lea and Tomas', ink: '#29333f', pen: 'pencil',
    text: 'We came for the snow and spent most of it in the sauna. It faces west, so every evening we went in just before the sun went down.' },
  marc: { when: 'Saltwind, July', sign: 'Marc, and all eight of us', ink: '#403027', pen: 'fountain',
    text: 'Eight of us around one long table, no signal and the sea right outside. My dad still talks about it.' },
  hanna: { when: 'Tallmoss, February', sign: 'Hanna', ink: '#24304c', pen: 'ballpoint',
    text: 'I came on my own to finish a book. I finished it, and I can light a wood stove now.' },
  elin: { when: 'Tallmoss, December', sign: 'Elin and Per', ink: '#2c4579', pen: 'ballpoint',
    text: 'The power went out on our second night. We cooked on the stove and played cards by candlelight. Best night of the trip.' },
};
const HOST = { ink: '#29333f', pen: 'pencil' };

/** The pages in reading order: page 0 inside the front board, then each leaf's front and back, then the last page. */
export const PAGES = [
  { side: 'left', seed: 11, label: 'The bookplate', draw(cv) {
    bookplate(cv, ['FERROW', 'CABINS FOR WILD PLACES', 'CABIN BOOK · THE 50', 'TALLMOSS · NO. 03', 'DRAWN, BUILT AND RUN BY US']);
    writeLine(cv, 'Write in it.', 240, 930, 64, { ...HOST, seed: 3 });
    writeLine(cv, 'The next guests will read it.', 240, 1030, 64, { ...HOST, seed: 4 });
  } },
  { side: 'right', seed: 12, label: 'Cabin book', draw(cv) {
    writeLine(cv, 'Cabin book', 150, 300, 132, { ...HOST, seed: 5 });
    writeLine(cv, 'Ferrow 50, Tallmoss', 160, 420, 66, { ...HOST, seed: 6 });
    sketch(cv, 'cabin', 500, 860, 128, HOST.ink, 7);
    writeLine(cv, 'opened in March', 160, 1020, 56, { ...HOST, seed: 8 });
    stamp(cv, 790, 1150, 96, { mid: 'THE 50', date: '4 MAR 2026', seed: 2, angle: -0.22 });
  } },
  { side: 'left', seed: 13, coffee: true, label: 'Ines', entry: G.ines },
  { side: 'right', seed: 14, label: 'Noor, Yusuf and the kids', entry: G.noor },
  { side: 'left', seed: 15, label: 'Lea and Tomas', entry: G.lea, draw(cv) { stamp(cv, 220, 1215, 82, { mid: 'THE 50', date: '18 JAN 2026', seed: 5, angle: 0.18 }); } },
  { side: 'right', seed: 16, label: 'Marc, and all eight of us', entry: G.marc, draw(cv) { sketch(cv, 'table', 470, 1030, 92, G.marc.ink, 9); } },
  { side: 'left', seed: 17, label: 'Hanna', entry: G.hanna, draw(cv) { sketch(cv, 'firs', 330, 1020, 92, G.hanna.ink, 10); stamp(cv, 770, 1205, 80, { mid: 'THE 50', date: '9 FEB 2026', seed: 7, angle: -0.12 }); } },
  { side: 'right', seed: 18, label: 'Mira’s drawing', draw(cv) {
    writeLine(cv, 'Our cabin', 170, 290, 104, { ink: '#2f5a3f', pen: 'pencil', seed: 11 });
    sketch(cv, 'cabin', 520, 820, 150, '#2f5a3f', 12);
    sketch(cv, 'jetty', 520, 1040, 70, '#263e73', 13);
    writeLine(cv, 'by Mira, 6', 600, 1230, 64, { ink: '#2f5a3f', pen: 'pencil', seed: 14 });
  } },
  { side: 'left', seed: 19, label: 'Elin and Per', entry: G.elin },
  { side: 'right', seed: 20, label: 'Your turn', draw(cv) {
    writeLine(cv, 'Your turn.', 150, 300, 104, { ...HOST, seed: 15 });
    sketch(cv, 'firs', 760, 1130, 70, HOST.ink, 16);
    stamp(cv, 300, 1170, 84, { mid: 'THE 50', date: '', seed: 9, angle: 0.25 });
  } },
];

/** The page on the other side of the same leaf (its writing shows through), or null for the two glued to the boards. */
export const reverse = (p) => (p === 0 || p === 2 * LEAVES + 1 ? null : p % 2 === 1 ? p + 1 : p - 1);

/** Who is on each spread, for the label under the book and for screen readers. */
export const SPREADS = Array.from({ length: LEAVES + 1 }, (_, s) => [PAGES[2 * s].label, PAGES[2 * s + 1].label]);

/** Every note as plain text, in reading order (the canvas pages are hidden from screen readers). */
export const NOTES = PAGES.filter((p) => p.entry).map((p) => p.entry);

