# Working in this repo

Sam's own agent skills. Each one is a technique from a landing page he built, packaged with a demo and a link back to the page. Read `EXTRACT.md` before adding or changing a skill, it is the process.

## Rules

- **One mechanism per skill.** If a page has several techniques, they become several skills.
- **Folder contract:** `agent-skills/<category>/<skill-name>/` with `SKILL.md`, `SOURCE.md`, `agents/openai.yaml` and `demo/` (`index.html`, `PROMPT.md`, `preview.jpg`, `check.mjs`). `README.md` shows it. Start new ones with `node scripts/new-skill.mjs`.
- **Folders by the part of the page a skill changes:** `text`, `3d`, `scroll`, `ui`, `sound`, `loading`. EXTRACT.md step 3 says how to pick one and when a new folder is allowed. Each folder's `README.md` lists its skills, and the root README has a section per folder that holds skills. `node scripts/gallery.mjs` writes those listings, never edit them by hand.
- **`SKILL.md` frontmatter holds `name` and `description` only.** Every trigger phrase goes in the description. Keep the body under 500 lines, with real numbers instead of adjectives and gotchas written symptom first.
- **The demo looks like the page it came from** (palette, type, copy, atmosphere) and only the technique moves. One file. Webfonts by link are fine, and three.js pinned to an exact version on unpkg (3D demos are built from `demo/src/` with `scripts/bundle-demo.mjs`). Nothing else remote.
- **Sam's writing rules apply to everything here:** no em dashes, no semicolons in prose, plain and slightly uneven sentences. `scripts/validate.mjs` checks the first two.
- **Prove it in a browser.** `node scripts/check-demo.mjs <skill>` before calling a skill done. Measure the mechanism in `demo/check.mjs`, don't judge by a screenshot.
- **Headless Chrome only through `scripts/cdp.mjs`**, which closes Chrome on every way out (chrome-guard).
- **Meng's repo is a read-only reference** at `~/.claude/skill-repos/MengTo-Skills`. Read it, never edit it.
- **Commit only the skill you worked on**, and push only when Sam says so.
- `teach/` holds Sam's teaching notes for this repo (journal, session log, decisions). It stays out of git.
