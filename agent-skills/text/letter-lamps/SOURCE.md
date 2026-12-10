# Where Letter Lamps came from

**Page:** TAFEL · By a Thread, a team section for a 24-seat restaurant by a canal in Utrecht, made for the Neuform platform. Tafel is Dutch for table, and its five people hang over theirs as opal glass letter lamps on red braided cords, in a graphite room over a linen cloth. Mozilla Headline and Mozilla Text.
**Build:** `TAFEL - By a Thread.html` in Sam's Neuform UIs folder, filed by Sam into `Week 11 - November 30/`. The three versions before it (`TAFEL - The Five of Us.html`, `TAFEL - One Lamp Each.html`, `TAFEL - Pull a Lamp.html`) sit in the folder's root.
**Code at:** that folder is not a git repository, so there is no tag. The approved file is By a Thread as it was on 9 December 2026 at 23:34, 59,216 bytes, sha256 starting `31e3f8820487f157`. It is one HTML file with one inline module (no build step), three fonts by link and no other assets.
**Approved:** By a Thread on 9 December 2026, round 4. Sam filed it with the week's finished pieces and asked for the skill the next morning: "Okay, let's create a new skill for that component."
**Extracted:** 10 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 7 Dec | Sam dropped a skyline hero whose letters were customers: "I love the concept. Maybe we can adapt it to another section instead of the hero section." Claude offered testimonials, with a team section as the other road. Sam: "Make it a team section." The letters became the five people of a restaurant called Tafel (The Five of Us) | Sam, Claude | Sam |
| 9 Dec | "This is way too similar to the original reference. So maybe explore a new concept, but using some of the same DNA." Tafel means table, so the name became five letter-shaped pendant lamps over the table, and a lit lamp's pool on the cloth shows that person's words (One Lamp Each) | Sam, Claude | Sam |
| 9 Dec | "Make sure the letters can sway a little left to right, they're hanging by a thread. When a letter is lit we shouldn't see that square container. [...] Just make it more fun and more professional." You pull a lamp down on its cord to switch it on, a dimmer while you drag. Each lamp swings as a pendulum timed by its cord. The glow follows the letter (Pull a Lamp) | Sam (sway, no box), Claude (the pull) | Sam |
| 9 Dec | "The navy letter on a dark navy background, the contrast is not good. The contrast when it's lighting up is nice." And: "Make the letters bounce a little up and down slowly and sway left to right", "make the premium element that's on the string, the lighting, texture, material", "add some text animation as well, interaction." Opal glass with a brass rim, a red braided cord, a springy pull with a slow bob, quotes that light word by word from the middle of the pool, names that pick a lamp (By a Thread) | Sam (bounce, material, text animation), Claude (opal glass, light as the text animation) | Sam |
| 10 Dec | "Okay, let's create a new skill for that component." | Sam | Sam |

## Wrong turns worth teaching

- **The square glow (One Lamp Each).** The glow was a filter on the element that carried the clip-path, so the lit letter glowed as a rectangle. Sam: "When a letter is lit we shouldn't see that square container." The clip moved to the children and the filter to their parent, so the glow takes the letter's outline.
- **Dark letters on a dark wall (Pull a Lamp).** Navy letters on a navy room disappeared until lit. The fix was material, not a lighter wall: unlit opal glass is pale and frosted, so the letters read in a dark room and the lit one still wins.
- **Stiff lamps (Pull a Lamp).** The pull was a tween and the pendulum used 0.0026 m per px of cord, so the lamps slid on rails and swung fast. Sam's ask, "bounce a little up and down slowly", became a spring on the pull (k 44, c 4), a bob of 5.4 to 6.8 s and a pendulum at 0.0055 (about 2.5 s a swing). The demo's First try switch brings the old motion back.
- **The quote that fades in whole (Pull a Lamp).** The quote's opacity followed the lamp, so the light was decoration. In By a Thread every word got its distance from the middle of the pool and the brightness decides which are lit, which made half a pull show half a quote.
- **Two quotes at once (found while checking By a Thread).** Each quote followed only its own lamp, so pulling a second lamp laid its quote over the lit one. Now the lit quote leaves from its edges as the other lamp passes 0.36, and the pulled one starts at 0.14. The fix became part of the feel: pulling a lamp hands the table over.
- **A slashed zero.** Mozilla Headline only has a slashed zero, and "2014" read as a code. The years in the quotes became words ("twelve years ago").

## Where the before and after live

- Neuform UIs `teach/journal.md`: TAFEL The Five of Us (7 Dec), One Lamp Each, Pull a Lamp and By a Thread (9 Dec), each with Sam's words in `teach/session-log.md`.
- `teach/shots/tafel/`: `pull-a-lamp-before.png`, `by-a-thread-after.png`, `by-a-thread-pull-to-read.png`.
- The four versions themselves, as listed under **Build**.

## What stayed behind

- The opal glass button with its brass rim and the light that sits under the cursor (`@property --glow`). It is in the demo's page CSS but is not part of the module. It was offered as a skill of its own on the review page.
- The restaurant: its copy, the five people and their quotes, the fonts and the layout of the section around the room. The demo keeps them so it looks like the page.

## What changed on the way into the skill

- **One file became three modules.** The letters (`glyphs.js`), the room light (`room-light.js`) and the lamps (`letter-lamps.js`), so a page can use the lamps without the shader.
- **Five letters became seventeen.** The page drew only T, A, F, E and L. The skill draws A C D E F H I L M N O T U V X Y Z, enough for words like CAFE, HOTEL, MOLEN, NOODLE or KITCHEN once a K is added through `shapes`.
- **The shader takes up to 8 lamps** (`uCount`) instead of a fixed 5.
- **The lamps keep their own clock.** The page read `performance.now()` in its tweens and its drag. The module counts its own milliseconds, so `timeScale` can slow everything and `debug.advance(ms)` can step it in checks and recordings.
- **X-ray and First try** were added for teaching. X-ray shows each word's distance, a ring through the half-lit words, each lamp's brightness and how far it can be pulled. First try is Pull a Lamp's motion and whole-quote fade.
- **The heading became the page's h1** ("Five of us, one table."), because the demo is a page of its own.
- **A bug found while extracting.** The API was built with `Object.assign`, which copies a getter's value once and drops the setter, so `lamps.xray = true` did nothing and the demo's X-ray and First try buttons were dead. It is built with `Object.defineProperties` now, and the checks drive both switches.
