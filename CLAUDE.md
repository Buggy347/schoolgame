# School game

A top-down 2D school building game for the web browser, made with JavaScript and Phaser 3. It reuses code from an older game, Historia.

There is no design document yet. Once the user has decided on the design, it goes in `DESIGN.md`, and this file should load it.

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
