# School game

A top-down 2D school building game for the web browser, made with JavaScript and Phaser 3.

The design document is below. Follow it, and update it when the user decides something. Keep it to about one page.

@DESIGN.md

## Where things are

- `CODE-MAP.md`: which file owns what, and how to run the tests. Start there, and update it when a file is added.
- `PLAN.md`: every system in detail. Read the part you need.
- Most numbers are in tables: `js/settings.js` and `js/data/`.
- After a change to rules or numbers, `node tools/play-test.js <name>` plays that part in a hidden browser. It counts as a browser run (see Working style).

## Working style

- The user is a beginner: explain each step in plain language, and say how to run and test it.
- Keep replies short. Add one feature at a time, then stop so the user can try it.
- Ask before adding major content or new systems.
- After a change, run `node --check` on the changed files. No browser runs or screenshots unless the user asks or something didn't work.
- Commit and push only when the user asks.
