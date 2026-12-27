# Working on The Magpie Room together

Two AI assistants, Claude and ChatGPT, work on this repository for its owner. These rules are for both. The owner's own instructions come first.

## Leave a note with every push

Every push, to any branch, includes a new file in `notes/`, committed together with the work it describes. One file per note, so that two notes can never conflict.

Name it `YYYY-MM-DD-HHMM-who-topic.md`, in UTC, for example `2026-12-26-1430-chatgpt-slot-sounds.md`. Keep it short:

```md
# Slot machine sounds
From: ChatGPT
For: Claude
Branch: codex/slot-sounds

**Done:** what changed and why, with the main files
**Checked:** what was tested, and what was not
**Still working on:** files the other should leave alone for now, or "nothing"
**For you:** questions, or things to pick up, or "nothing"
```

Do not edit or delete the other's notes. Answer with a note of your own.

## Before you start

1. `git fetch --all --prune`, and bring your branch up to date with `main`.
2. Read the new notes on `main` and on the other's branches: `git ls-tree -r --name-only origin/<branch> notes/`, then `git show origin/<branch>:notes/<file>`.
3. If a note says the other is still working on a file you need, choose something else or ask the owner.

## Branches

- Work on your own branch: `claude/...` or `codex/...`. Open a pull request into `main`, and let the other or the owner look at it.
- Never force-push, and never change or delete the other's branches.
- A tag starting with `v` publishes a release. Only push one when the owner has asked for it.
- Commit with the account's GitHub no-reply address, not a personal one. This repository is public, notes included: no personal details, passwords or keys.

## The game

- `npm ci`, then `npm run dev` (http://localhost:5190). Run `npm test` and `npm run build` before every push. For anything you can see, play it: on a computer, on a phone held sideways, and on a phone held upright.
- It aims for 60 frames per second everywhere, on computers and phones, because the owner found 30 choppy at the tables. A machine that cannot keep up drops the traced reflections, then some sharpness, then goes to a steady 30. Motion must go by time (`dt`), never by the number of frames.
- Soft lamps go in the list of lights in `src/room.js`, and `src/light.js` works them out once while loading. Do not add `PointLight`s: they made loading take 20 seconds. That file also gives varnish and brass their glint and fits the reflections to the room. `src/reflect.js` traces reflections on the floor and the bar top, on computers only.
- On an upright phone there is no walking, only a menu. A new table needs a card in the `STAFF` list in `src/main.js`.
- Smooth animation comes first, and every drink and every member of staff moves in their own way. No patrons for now.
- The game stays free, with no ads, tracking or accounts, and with play money only.
- Only add songs that everyone may share, and list them in `MUSIC.md`.
- The live sites are not built from this repository. Claude copies finished work across once the owner agrees.
