# Extracting the next skill

The checklist to run after each landing page. Start it with one line to Claude Code:

```text
Extract a skill from <project folder>: the <technique>. Follow EXTRACT.md in my skills repo.
```

| | Your part | Claude's part |
| --- | --- | --- |
| Pick | Name the technique and say why it works for you | Find the code, the version and your words about it |
| Build | Watch the demo, say what is off | Build the demo, write the skill, run the checks |
| Test | Watch the with and without clips | Run a fresh agent on a new page with and without the skill |
| Ship | Say yes to the push | Commit the one folder, push, install it |

## 0. Or harvest a finished page

When the ask is "what in this page could become skills", read the page's `teach/journal.md` and `teach/decisions.md` first (they name every technique and who decided it), then the headers of its modules, then Meng's list for overlaps. Keep a candidate only if it passes three tests:

- it is one mechanism that would work on another page
- Sam approved it on the page
- Meng's repo doesn't already cover it

Put the candidates on the project's review page, one card each with a clip from the page, "Make this a skill" and "Skip this one", and a short list of what was left off and why. Build only the ones Sam picks, then run steps 1 to 7 for each. Chronos went this way on 2 December 2026 (rounds 20 and 21): ten candidates, all picked, plus the watch.

## 1. Pick one technique

- [ ] Something you approved on a real page, ideally the moment you said it was right.
- [ ] One mechanism per skill. A page usually holds several. Package them apart or each one gets diluted.
- [ ] Write the mechanism in one sentence: the one thing that, if you took it away, makes the effect stop working. If you can't write it, it's a look, not a technique yet.
- [ ] Swap the subject, palette and layout in your head. If the sentence still holds, it's the mechanism. If not, you named the styling.

## 2. Find where it lives

- [ ] The code, and a git tag on the version you approved. Never edit the source project: read the code at the tag (`git show <tag>:<path>`) and copy what the skill needs into this repo. If the project has no tag on that version, tag it, but ask Sam first when the project is frozen or belongs to someone else.
- [ ] The journal entries (`teach/journal.md`), your words from the review page, the before and after.
- [ ] Search this repo and Meng's (`~/.claude/skill-repos/MengTo-Skills`) for a skill that already does it. If one does, extend it or say in the opening lines when to use which.

## 3. Start the folder

```bash
node scripts/new-skill.mjs <category> <skill-name> "<Display Title>"
```

Pick the folder by the part of the page the skill changes:

| Folder | What goes in it |
| --- | --- |
| `text` | Headlines, copy and type in motion |
| `3d` | The 3D scene: light, camera moves, materials, transitions between products |
| `scroll` | How the page moves under the scroll: rests, pace, pinned passages |
| `ui` | Buttons, icons, cursors, the small things you hover |
| `sound` | Sound that follows the page |
| `loading` | Loaders, intros and the handover to the page |

When a skill touches two parts, it goes where someone would look for it first (a loader that hands over to a 3D scene goes in `loading`). Add a new folder only when none of these fits, and name it after the word someone would search for, never something broad like `web-design` or `effects`. A new folder gets its own `README.md` and an entry in `FOLDERS` at the top of `scripts/gallery.mjs`.

## 4. Build the demo first

- [ ] One HTML file that looks like the page it came from: same palette, type, copy and atmosphere. Only this technique moves.
- [ ] The mechanism shows on the first screen, before any scroll or click.
- [ ] A small panel names the technique and its stack (for example Vanilla JavaScript · DOM and CSS).
- [ ] Controls that teach: Replay, Slow motion, an X-ray that shows the moving parts, and a switch to the first try that didn't work, when there was one.
- [ ] Reduced motion shows a composed still. 390 px to 1440 px. Tab reaches every control.
- [ ] A 3D demo keeps its sources in `demo/src/` (`index.html` with `<!-- importmap -->` and `<!-- bundle -->` where they go, and `main.js`) and is built into the one file with `node scripts/bundle-demo.mjs <skill>` (`npm install` once). three.js comes from unpkg, pinned to the version in that script, and everything else is bundled in. A demo that needs a watch imports it from `agent-skills/3d/procedural-watch/assets/`.

## 5. Write the skill

- [ ] `SKILL.md`: the description carries every phrase someone might type when they want this. The body holds the mechanism, the real numbers in a table, the build steps with code, the gotchas written symptom first, the cost, and how to verify.
- [ ] `SOURCE.md`: the page, the version tag, the files, the approval in your words, the wrong turns, what stayed behind.
- [ ] `demo/PROMPT.md`: a minimal prompt, a recreate prompt and a remix prompt that changes the subject but keeps the numbers.
- [ ] `agents/openai.yaml`: so Codex lists it.
- [ ] Your writing rules: no em dashes, no semicolons.

## 6. Test it

- [ ] `demo/check.mjs` measures the mechanism itself, not just that the page loads. Then `node scripts/check-demo.mjs agent-skills/<category>/<skill-name>`.
- [ ] Transfer test: give a fresh agent only the remix prompt, once with the skill and once without. Run the same checks on both pages and record both. If the with-skill page fails, the skill is missing something. Fix the skill, not the page.
- [ ] `node scripts/shoot.mjs agent-skills/<category>/<skill-name> --at <seconds>` for `demo/preview.jpg` (1280 × 720, the moment that shows the technique best).
- [ ] `node scripts/validate.mjs`.

## 7. Ship it

- [ ] `node scripts/gallery.mjs` lists it in `README.md` and in its folder's README (title from `agents/openai.yaml`, page from `SOURCE.md`, line from the first sentence of the description).
- [ ] Put it on the project's review page: a clip of the demo, a link to the skill, "Approve this" and "Needs more work". Sam approves there, not in the chat.
- [ ] Commit only the new skill folder and the README changes. Push when Sam has said yes (asking to add it to his repo counts as yes).
- [ ] Install it for Claude Code, only when Sam says so: `ln -s "$PWD/agent-skills/<category>/<skill-name>" ~/.claude/skills/<skill-name>`.
- [ ] One line in the source project's `teach/journal.md`: which skill it became and where. If that project is frozen, leave the line in a hand-over note instead and say where.
- [ ] Log the round in this repo's `teach/` (journal, session log, decisions). It stays out of git.
