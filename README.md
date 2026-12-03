# Agent Skills

Techniques from the landing pages I build, packaged so Claude Code, Codex or any coding agent can rebuild them on a new page. One skill per technique. Every one started on a real page I shipped, has a working demo, and links back to where it came from.

![Frozen Letters](agent-skills/text/frozen-letters/demo/preview.jpg)

## Folders

Each folder is named after the part of the page its skills change, the word you'd look for.

| Folder | What goes in it | Skills |
| --- | --- | --- |
| [text](agent-skills/text/) | Headlines, copy and type in motion | 1 |
| [3d](agent-skills/3d/) | The 3D scene: light, camera moves, materials, transitions between products | coming |
| [scroll](agent-skills/scroll/) | How the page moves under the scroll: rests, pace, pinned passages | coming |
| [ui](agent-skills/ui/) | Buttons, icons, cursors, the small things you hover | coming |
| [sound](agent-skills/sound/) | Sound that follows the page, off until the visitor turns it on | coming |
| [loading](agent-skills/loading/) | Loaders, intros and the handover to the page | coming |

## Text

| | Skill | From the page | What it does |
| --- | --- | --- | --- |
| <img src="agent-skills/text/frozen-letters/demo/preview.jpg" width="240" alt="Frozen Letters demo"> | **[Frozen Letters](agent-skills/text/frozen-letters/SKILL.md)**<br>[demo](agent-skills/text/frozen-letters/demo/index.html) · [source](agent-skills/text/frozen-letters/SOURCE.md) | Chronos · Frozen in Time | A headline whose letters set out of a scatter, a band of light across each line once they have, and copy that arrives one line at a time. No library. |

## What a skill is

A skill is a folder an agent can load when a task calls for it. The `SKILL.md` inside has two parts:

1. **A name and a description.** These are always in the agent's view, a few lines per skill. The description decides when the skill gets used, so it lists the phrases someone would type when they want it.
2. **The instructions.** Loaded only when the skill is picked: the mechanism, the real numbers, the steps with code, the mistakes that cost hours, and how to check the result.

Around it sit the parts a prompt can't carry: a demo that proves it works, the prompts to rebuild or remix it, scripts, and the story of where it came from.

## Use one

**Claude Code.** Link the folder into your skills, then ask for the effect in your own words or by name.

```bash
git clone https://github.com/Sam1983Aing/agent-skills.git
cd agent-skills
ln -s "$PWD/agent-skills/text/frozen-letters" ~/.claude/skills/frozen-letters
```

**Codex.** Each skill has `agents/openai.yaml`, so it can be called as `$frozen-letters` once the folder is in your Codex skills.

**Any other agent.** Open the `SKILL.md` as context and ask it to follow it.

## What a skill folder holds

```text
agent-skills/<category>/<skill-name>/
  SKILL.md            the skill: name and description, then the instructions
  SOURCE.md           where it came from: the page, the version, the approval, the wrong turns
  agents/openai.yaml  how Codex lists it
  demo/
    index.html        a working page, one file, that looks like the page it came from
    PROMPT.md         a minimal prompt, a recreate prompt and a remix prompt
    preview.jpg       1280 x 720, the moment that shows it best
    check.mjs         measures the mechanism on the demo
```

## How a skill gets made

[EXTRACT.md](EXTRACT.md) is the checklist I run after each page: pick one technique, find where it lives, build the demo, write the skill, test it on a new page with and without it, ship it.

## Checks

```bash
node scripts/validate.mjs                                         # every folder against the contract
node scripts/check-demo.mjs agent-skills/text/frozen-letters      # drives the demo in headless Chrome
node scripts/shoot.mjs agent-skills/text/frozen-letters --at 2.85
```

Node 22 or newer and Google Chrome. No packages to install.

## Thanks

The folder layout follows [Meng To's Skills](https://github.com/MengTo/Skills), which is where I learned to write these.

MIT licence.
