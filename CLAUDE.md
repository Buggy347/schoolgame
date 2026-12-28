# School game

A top-down 2D school building game for the web browser, made with JavaScript and Phaser 3. It reuses code from an older game, Historia.

The design document is below. Follow it, and update it when the user decides something. Keep it to about one page.

@DESIGN.md

## Where things are

- `CODE-MAP.md`: which file owns what, and how to run the tests. Start there, and update it when a file is added.
- `PLAN.md`: every system in detail. Read the part you need.
- Most numbers are in tables: `js/settings.js` and `js/data/`.
- After a change to rules or numbers, `node tools/play-test.js <name>` plays that part in a hidden browser. It counts as a browser run (see Working style).

## The reference folder

`reference/` is a full copy of Historia, to copy code from.
- Never edit it, and never load its files from the school game: copy what's needed into the game's own folders first.
- Start with `reference/CODE-MAP.md`: it says what every file owns.
- `reference/HISTORY.md` is very long: search it, never read it whole.
- `reference/OLD-CLAUDE.md` and `reference/DESIGN.md` are the old game's rules and design. They don't apply here.
- Bring over one system at a time, and leave out the parts only Historia needs (raids, farming, eras, politics...).
- Rename the browser storage keys when copying `save.js` and `options.js` (they start with `historia-`), so the two games can't overwrite each other's saves.
- When copying Phaser, fonts or sounds, copy their license files and their part of `CREDITS.md` too.

## Working style

- The user is a beginner: explain each step in plain language, and say how to run and test it.
- Keep replies short. Add one feature at a time, then stop so the user can try it.
- Ask before adding major content or new systems.
- After a change, run `node --check` on the changed files. No browser runs or screenshots unless the user asks or something didn't work.
- Commit and push only when the user asks.
