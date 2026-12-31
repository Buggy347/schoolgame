# Code map: which file owns what

There are no build tools: `index.html` loads every file in order, and they share their names. A file can use anything from the files above it at once, and anything from later files only while the game runs. Every file starts with a comment that says more than this list.

## How it fits together

- **Two scenes:** `SchoolScene` (the world) and `UIScene` (what stays put on screen). Most files add methods to one of them with `Object.assign(....prototype, { ... })`.
- **Lists that files add themselves to**, so a new system needs no change in the old ones:

| List | What it's for |
|---|---|
| `NEW_GAME_STEPS` | what a new school starts with |
| `SAVED` | the fields that go into a save (forgetting one = it's lost after loading) |
| `TIME_STEPS`, `DAY_EVENTS` | what runs all the time; what happens at a time of day |
| `MORNING`, `EVENING` | what happens every day |
| `YEAR_DAYS`, `YEAR_END`, `SUMMER_START`, `YEAR_START` | what happens in the year |
| `OPENING_CHECKS` | the checklist before opening day |
| `QUESTIONS`, `SIDE_SOURCES` | windows that need an answer; lines on the left |
| `WINDOWS`, `PANELS`, `PLUS_TABS`, `BUDGET_TABS`, `BOTTOM_BUTTONS`, `CONTROLS`, `OVERLAYS` | the interface |

- **Causes** (`causes.js`): a grade, mood, vote or cost is a list of `{ text, amount }`. The same list makes the number and explains it. Never change such a number without a cause.
- **One way to change a tile:** `applyChanges` in `tiles.js`. Planning, crews and tests all use it.
- **`step(ms)`** plays on without drawing. The tests play whole years with it.

## Tables: change numbers here first

| File | Holds |
|---|---|
| `js/settings.js` | the map, the times of the day, the start money, speeds, sounds |
| `js/data/buildings.js` | what can be built, prices, the build tools |
| `js/data/rooms.js` | the kinds of room, what they need, the tabs of Construction (`BUILD_TABS`) and of zoning (`ROOM_GROUPS`) |
| `js/data/subjects.js` | subjects, courses, class sizes, rules of the schedule |
| `js/data/traits.js` | personality and background, the jobs and their salaries |
| `js/data/problems.js` | problems, their choices and effects |
| `js/data/emails.js` | the emails, their three answers and effects; how many come |
| `js/data/demands.js` | what the town can want |
| `js/data/systems.js` | roof, heating, pipes, wiring: how fast they wear |
| `js/data/surprises.js` | what hides in old, badly kept walls |
| `js/data/names.js`, `js/data/help.js` | names; the Controls page |

Some rules sit at the top of their own file: `VOTE` (`votes.js`), `APPROVAL` (`approval.js`), `BOARD` (`board.js`), `CREW` and `NOISE` (`projects.js`), `WANDER` (`staff.js`), `TRASH` (`trash.js`), `WATCH` and `RISK` (`supervision.js`), `GREET` (`student-menu.js`), `CONFERENCE` (`visitors.js`), `VISITOR_ROOMS` and `ESCORTS` (`escorts.js`), `CRAMPED` (`data/rooms.js`), `STAFF_SICK`, `SUBS`, `BREAKS`, `STAFF_DAY`, `PICKUP` and `DETENTION` (`absences.js`), `MOVING` (`moving.js`), `FIRE_EXITS` (`opening.js`), `ZONES` (`zones.js`), `HINTS` (`hints.js`).

## The school (world)

| File | Owns |
|---|---|
| `school-scene.js` | creating the world, and what runs every frame |
| `tiles.js`, `map.js`, `building-art.js` | what is on every tile; drawing it; how things look |
| `rooms.js`, `furnish.js` | finding rooms and rating them; filling them with furniture |
| `build.js`, `history.js`, `money.js` | the build tools, turning and the preview; undo and redo; the two accounts and prices |
| `opening.js`, `example-school.js` | the checklist and opening day; the ready-made school |
| `pathfinding.js`, `people.js` | finding the way; walking and drawing people |
| `principal.js`, `students.js`, `staff.js` | what each of them does all day |
| `lockers.js` | who has a locker |
| `trash.js` | trash and dirt on the floor, trash cans, and the custodians' work |
| `visitors.js`, `escorts.js` | parents and reporters who come in, the conference room; where they may walk alone, and who walks with them |
| `absences.js` | sick staff and substitutes, breaks, students who are sent home, detention |
| `moving.js` | families who come and go during the year |
| `clock.js`, `calendar.js` | time and speed; what happens on which day |
| `camera.js`, `input.js` | the camera; keys and mouse |

## The school (office)

| File | Owns |
|---|---|
| `records.js`, `grades.js`, `report-cards.js` | who the students are; learning; report cards, state tests, history |
| `schedule.js`, `hiring.js` | the master schedule and assigning students (`planMaster`, `assignStudents`: pure rules); vacant jobs and applicants |
| `zones.js` | the Room and Wing Zoning tab: what rooms are for, and parts of the school for a grade or a subject (`zones` in the code, because `wings` are the sections that wear out) |
| `sketches.js` | planned zones: rooms that are zoned before they're built (`SKETCH`), and their panel |
| `problems.js` | problems, who they're on, the principal's line, autorespond, choices |
| `supervision.js` | the chance of trouble on every tile, and the guard's round |
| `approval.js`, `board.js` | moods and the town's opinion; demands, the yearly review, being fired |
| `budget.js`, `votes.js` | costs and the yearly request; the town vote |
| `summer.js` | who leaves, the list of summer tasks |

## Construction after opening day

| File | Owns |
|---|---|
| `plans.js` | the plan being drawn: phases, price, gaps, temporary walls |
| `movers.js` | furniture and new uses, set up after school without a crew (`orders`) |
| `projects.js`, `crews.js` | paid projects and their steps; the workers |
| `wings.js`, `surprises.js` | the building's sections: wear, breakdowns, repairs; hidden surprises and surveys |

## The interface

| File | Owns |
|---|---|
| `ui-kit.js`, `title-case.js`, `fonts.js`, `data/font-files.js` | the look: colours, texts, buttons, windows, fonts |
| `ui-scene.js`, `windows.js` | the UI layer; windows, panels, tables, charts, boxes, lists that scroll (`Page.scroll`) |
| `top-bar.js`, `bottom-bar.js`, `alerts.js`, `hints.js` | the bars; news and questions; hints |
| `overlays.js` | the Overlays menu (`OVERLAYS`: other files add theirs) and the names of the rooms |
| `student-menu.js` | right-click a student (`STUDENT_ACTIONS`) or an issue (`ISSUE_ACTIONS`), and greeting |
| `build-panel.js`, `project-panel.js`, `room-panel.js` | the Construction tab: tools and plans, and the opening list; the room panel with what a room needs |
| `plusschool.js`, `staff-window.js`, `schedule-editor.js` | PlusSchool and its bigger tabs |
| `approval.js`, `budget-window.js`, `building-window.js` | the other windows |
| `email.js` | the Email tab: what comes in, answers, no answer in time |
| `pause-menu.js`, `settings-menu.js`, `options.js`, `start-scene.js` | the menu, the settings, the start screen |
| `sound.js`, `save.js`, `main.js` | sounds; saving, and upgrading old saves (`SAVE_UPGRADES`); starting the game, and fitting it to the window (`refitGame`, with `fitView` in `settings.js`) |
| `dev-tools.js` | the dev tools (the ` key) |

## Tests

`node tools/play-test.js` plays the game in a hidden Chrome (nothing to install but Node). Add words to run only the tests with those names (`node tools/play-test.js save votes`), and `--shots` to keep pictures in `screenshots/`.

| File | Owns |
|---|---|
| `tools/play-test.js`, `tools/browser.js` | running the tests; the hidden Chrome |
| `tools/test-helpers.js` | `T`: builds, plays days and whole careers, finds overlapping texts |
| `tools/tests/*.js` | the tests, by subject. `20-careers.js` checks the balance, `40-interface.js` clicks every button, `43-window-sizes.js` tries other window sizes, `48-real-life.js` has everything that should be like a real school, `49-third-playthrough.js` has turning, escorts, the line of issues and Ignore, `50-fourth-playthrough.js` has movers, lockers, temporary walls, paths and gates, `52-bug-hunt.js` keeps fixed bugs from coming back, `53-email.js` has the emails |
| `tools/make-sounds.py` | makes the bell and the hammer |
