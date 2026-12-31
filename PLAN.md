# School game: the plan in detail

The short version is DESIGN.md. This file has the decisions, how every system works, and the order it was built in. The numbers in use are in `js/settings.js` and `js/data/`.

## Decisions

| Topic | Decision |
|---|---|
| School | Public high school, grades 9-12 |
| Year | 20 school days (4 quarters of 5 days), then summer |
| Losing | The board warns you, then gives you one year; fail and you're fired |
| Construction | Free and instant building before opening day; visible crews after |
| Town vote | Two votes: running the school, and construction. A failed vote = the last approved amount |
| Problems | Small ones take time on the spot; big ones give 2-3 choices |
| Size | About 40 students at the start, about 150 in a big school |
| Renovation | All four: conversions, wear by section, phases and swing space, hidden surprises |

## More decisions

- **One floor only.** Stairs and upper floors would complicate every system.
- **Eight periods a day: seven classes and a lunch.** The user's choice (it was five long ones before). A day takes about 5 minutes at normal speed, and everyone walks faster, so there's still time to get to class. Lunch is in period 4, 5 or 6, so not everybody eats at once.
- **One master schedule for the whole year.** No semesters. The player sets it up, then presses Assign Students.
- **Floor first, then walls.** Dragging a floor on the grass makes a shell (slab, roof, outside walls), then you divide the inside with cheap walls. There's no "New Building" button. Shells are expensive and insides are cheap, which is what makes renovation cheaper. Each shell is a section ("Section A") that wears out on its own.
- **Every closed-in space without a use is a hallway,** whatever its shape. What a room is for is set in Room and Wing Zoning, which also has Auto Furnish.
- **A zone can come before its room** (`js/sketches.js`). Drag a box on grass, on an open floor or in a big hallway (a box under a third of it; a bigger one means the whole space). It's free, also after opening day. The map, its panel and the first-day list say what's missing. When it's closed in and has a floor, the room gets the use by itself (after opening day: in the same plan). It counts as that room if at least 70% of the room lies in the zone, so walls can go around it or along its edge. Two zones in one space wait for the wall between them. Opening up a room before the first day makes it a zone again.
- **Fences outside, temporary walls inside.** Both close off construction. Both can also be put up by hand, before there is a plan: they stand at once and stay until the player removes them. No temporary walls in a room during school.
- **Construction has two rows of tabs:** Building (walls, floors and paths, fences) and Furniture (by type). Everything is in one tab only. Each kind has its own Remove tool, so taking out desks never takes a wall.
- **Furniture is for movers, not for crews.** The player pays when placing it; movers set it up after school (in summer: every hour). Until then it can be taken back for free. Furniture for a room a crew still has to build waits for that room.
- **Wings are something else, and optional.** In the Wings part of Room and Wing Zoning you paint rooms for a grade or a subject. It's free, and only a wish for the schedule.
- **Leftover money:** operating money goes back to the town at year's end; construction money carries over, but voters notice a big unspent pile.
- **Money on screen is called Operating Budget and New Construction Budget.** (In the code the first one is still `running`.) The first operating budget is big enough for a nurse and a secretary.
- **A Secure Entrance is optional.** Without one, visitors wait outside the front door until someone fetches them.
- **Questions** (Lost Student, Student Council) are issues like the others, but with a yellow "?" box.
- **No old building on the lot.** There was one for sale (with asbestos); it was taken out. Surprises now hide only in the player's own old, badly kept walls.
- **Like a real school,** the user's choices: failing the year (an average under 60) means repeating the grade; substitutes come by themselves, with a switch in the Budget; detention is after school in a classroom; families come and go at any time, but always with a warning; new staff start the next morning; the staff needs a restroom of their own; a library without a librarian gives half; the kitchen is a separate room.
- **Backgrounds are treated with respect.** They are circumstances, never linked to a student's looks, and each can be helped.

---

# A. How the game works

## A1. The shape of a game

1. **Planning.** An empty lot, a construction fund and no clock. Build the whole school. Undo costs nothing.
2. **Open School.** A checklist shows what's missing. Then the first day begins.
3. **The school year.** Watch, respond to problems, prepare next year's request.
4. **Summer.** Four quick days without students: big construction, hiring, next year's schedule. Then the next year begins.

| Day | What happens |
|---|---|
| Summer before | Town demands and the number of new students are announced |
| 5, 10, 15, 20 | Report cards |
| 12 | Budget requests are due (you can prepare them from day 6) |
| 14, then 16 | State tests, then their results |
| 17 | The town votes |
| 20 | Graduation, then the board's yearly review |

## A2. The school day

| Time | |
|---|---|
| before 7:45 | Students arrive |
| 7:45-2:59 | Eight periods of 42 minutes, with 14 minutes in between |
| Periods 4, 5 and 6 | Every student has lunch in one of them |
| 3:00-5:00 | Going home, cleaning, noisy construction |

- 14 minutes between classes is 7 seconds at normal speed, about 34 tiles of walking. So **layout matters**: a room too far away makes students late.
- **A class** is a grade and a subject (Freshman English, Junior Art): 44 courses. Each student takes 7: English, Math, Science, Social Studies, PE and two electives.
- **The master schedule** has a row for each teacher and a column for each period. The player fills it by hand, or with Auto Populate New Master Schedule, which also assigns the students. Clear Schedule works all year (it asks first). Current Scheduling Issues shows what's wrong. A teacher has about 5 classes, 6 at the most.
- **Assign Students** (after changes by hand) gives everyone 7 classes and a lunch, and says what's missing. On a student's page you can pick another class for one period; those choices stay when you assign again.
- In summer the master schedule stays. If the player forgets to assign, the game does it when the year begins.
- A lunch table is one piece with benches: 12 seats, 6 on each side. Students eat in turns, so a table feeds more than 12 in a period.
- Teachers walk around their room during class. Everyone turns the way they walk.

**Who isn't in class** (`js/absences.js`): a student who's sick or suspended waits at the nurse's (or in the main office, or yours) until a parent comes, 20 to 45 minutes later. If the parent may not walk to them alone, the student goes to the parent at the entrance. With a nurse, half of the sick feel better after a rest and go back to class. **Detention** is on the same day until 4:00 (or the next day, if it's too late), in a classroom with a teacher.

**Trash** (`js/trash.js`): students drop real pieces, most of all at lunch, and shoes leave dirt. A trash can within 7 tiles in the same room catches about 85%, until it's full (18 pieces). Custodians walk to every piece and can, and stay out of rooms with a class. What's left in the evening is there the next morning, full cans too. In summer custodians go on cleaning; without one, the trash waits for the first day of school. A room's dirt is simply what lies on its floor.

## A3. The principal

- You right-click to move. Problems show a big bubble on the map and a line in a list. **Clicking either one sends the principal there.** Hovering over the bubble says what it is and how much time is left; a ring fills while it's being handled.
- **Trouble starts where no adult can see** (`js/supervision.js`). Every tile has a chance: higher in a crowd and in restrooms, lower around adults, as far as the walls. The principal and a guard calm the most, teachers by their classroom management, cooks and custodians a little. The Trouble overlay shows it, and it really decides which issues start.
- **Issues sit on real students.** In a fight, an argument, when sick or with a jammed locker they stay in place. In the others they go on with their day and the bubble goes with them; they wait when the principal comes close. Parents and reporters walk in, and wait in an office.
- **Right-click a student** for a small menu: Greet (once a day each, a little better mood) or Address Issue. Right-click anywhere else moves the principal.
- **The line:** click more issues while the principal is busy and they go in line: 1, 2, 3 on the map and in the list. Clicking one that waits moves it to the front. Right-click the map to walk somewhere, and the line is gone.
- **Ignore** (right-click the student or the mark) takes away the red "!" for today, or the mark of an issue. The principal skips it. The staff can still solve it; if nobody does, the usual consequences follow.
- **Visitors** (`js/escorts.js`) may be alone outside, in a Secure Entrance, and in offices joined to one by a door, also through each other. Anywhere else they wait (in the entrance, or outside the front door) until the nearest free guard, assistant principal, secretary, counselor or nurse fetches them, or the principal. They're walked back out too. With several Secure Entrances they use the one closest to where they're going.
- Each problem has a **patience timer**. Too slow, and it gets worse (an argument becomes a fight).
- **Small:** stand there a few seconds. **Big:** the game pauses and offers 2-3 choices, showing what each is likely to do.
- **Autorespond (a button and a key):** the principal goes to the most urgent problem alone and picks the safe choice. It gives average results, so playing yourself is better but never required. Your own right-click always goes first.
- Staff take work off you: a custodian handles spills, a nurse handles illness, a counselor and a guard handle arguments and students who skip class.
- **An assistant principal** takes issues that were left alone for a quarter of their time, while you're not on the way.

| Problem | Where | Example choices |
|---|---|---|
| Spill, litter, jammed locker | Anywhere | *(small)* |
| Skipping class | Restrooms, halls | *(small)* |
| Disrupting class | Classroom | *(small)* |
| Fight | Halls, cafeteria | Talk it out / Detention / Suspend |
| Cheating | Classroom | Fail the test / Retake / Call home |
| Angry parent | Office | Listen / Stand by the teacher / Promise a change |
| Flooded toilet | Restrooms | Close it / Emergency plumber ($) |
| Teacher upset | Staff room | Time off ($) / Listen / Refuse |
| Noise complaint | Near construction | Pause the work today / Move the class / Carry on |

Problems have causes the player can fix: crowded halls cause fights, worn pipes cause floods, too few restrooms cause lateness.

**Email** (`js/email.js`, the texts in `js/data/emails.js`): about one or two a day, from parents, teachers and students. What they write about is mostly true at that moment (no lunch, no locker, dirt, big classes, bad grades); some are ideas or thanks. Each has three answers, and shows what they do. Answering takes no time. Without an answer by the next evening it costs a little approval, and an angry parent comes to the school the day after. Half of the angry parents write instead of coming. With autorespond on, the principal gives the average answer. The inbox is empty in summer. The window looks like a real mail program (light screen, own colors: `MAIL`): folders on the left (inbox, parents, teachers, students, answered), the list, and the open email with the answers as reply buttons.

## A4. Students

Each student is a saved individual:
- **Name, grade level, look**, and the year they started.
- **Personality (1-2):** hard-working, class clown, shy, hot-headed, curious, a leader, easily distracted, kind.
- **Background (0-2):** works after school, long bus ride, new in town, learning English, looks after siblings, has a tutor, sporty family.
- **Talent per subject**, which stays the same, and a **current grade per course**, which moves.
- **Mood**, attendance, behaviour record, and notes from problems you handled.

**How grades move.** Every class pulls the grade a little (10% of the way) toward a target:

`70 + talent (±15) + teacher (±8) + room (±6) + mood (±6) - crowding - noise - lateness`

A missed class pulls it down. PlusSchool lists these reasons, so a poor grade can always be explained. State test scores come from the core-course grades, with a little luck.

**Each year** seniors graduate, everyone else moves up, and new freshmen arrive. A yearly average under 60 means repeating the grade, seniors too; report cards say how many it would be. Their number depends on the town and on your name. A public school can't turn students away, so growth forces you to build or renovate.

**Families move** (`js/moving.js`), all year but the last 3 days: about 1 in 20 students leaves in a year, and about as many come. Leaving is announced 2 days ahead, a new student the day before. The family of a very unhappy student first says it's *thinking* about it: get their mood up within 3 days, and they stay.

## A5. PlusSchool

A window that looks like school office software. It shows only what's truly happening in the game.

| Tab | Shows |
|---|---|
| Home | Today's attendance, average grade, open problems, trends |
| Students | Searchable, sortable table with filters (failing, often late, by grade level) |
| A student | Profile, grades with reasons, schedule, attendance, behaviour, **Find on map** |
| Staff | Subjects, skill, mood, salary; **vacant jobs** at the top, each with its applicants |
| Schedule | The master schedule, and Assign Students |
| Test scores | By subject and year, against the town's goal |

## A6. Staff

- Teachers have a main and a second subject, a skill, classroom management, a personality, a mood and a salary.
- Others: custodian, cook, maintenance worker. With a room of their own: nurse, counselor, librarian, assistant principal, secretary (main office: visitors wait longer, being late costs less) and security guard (security office: walks the hallways).
- Hiring happens mostly in summer, from a short list of applicants. For a vacant job there's always at least one who fits. Unhappy staff may leave at year's end. Someone new starts the next morning.
- **Sick days:** about 1 in 40 each. A substitute comes for a teacher or a cook who's away ($1,000 a day; a switch in the Budget). They know less and keep less order. An empty job gets none.
- **Breaks:** everyone eats once a day and uses the staff restroom, between classes or in a free period. The suggested schedule tries to keep a lunch period free for every teacher.

- **Supervision:** everyone who doesn't teach has a score of their own (teachers have Classroom Management). It decides how much they calm the space around them: `WATCH` has the worst and the best for each job.

## A7. Approval

Three bars from 0 to 100. Clicking one lists every cause with its number.

| Group | Goes up with | Goes down with |
|---|---|---|
| Students (average mood) | Good rooms, lunch, fair handling, electives | Crowding, noise, dirt, broken things, harsh punishments |
| Staff (average mood) | Supplies, staff room, free periods, support in conflicts | Big classes, moved rooms, ignored problems |
| Town | Test scores, demands met, careful spending, graduation | Big budget increases, failed promises, scandals, unspent piles |

**Town demands:** 1-3 each year, such as "Math scores of 75", "keep taxes down", "a real gym", "a shop class", "fewer suspensions". They sometimes conflict on purpose.

**Being fired:** at the yearly review, an average (students 30%, staff 30%, town 40%) under 30 brings a warning. If it is still under 40 a year later, the game ends with a summary of your career. (The first year never brings a warning, only a stern word.)

## A8. Money and the town vote

Two separate accounts. The top bar shows the Operating Budget of this year, the Current Year Expenditures so far (red when they're over it), and the New Construction Budget:

| Account | Pays for |
|---|---|
| **Operating** | Salaries, class supplies, cleaning, power, repairs |
| **Construction** | New buildings, renovation, replacing worn systems, portable classrooms |

1. **Prepare.** Set sliders for salaries, supplies, repairs and construction projects. The game shows what next year needs at the least.
2. **Poll.** You see a range, such as "48-56% yes", and the reasons behind it.
3. **Vote on day 17.** Yes: you get the amount in summer. No: you get the **last approved amount**, which won't cover new students or raises.
4. **After a no,** you choose what to cut. A debt makes staff and town angry, more so when it's big; voters do understand unpaid bills, and that last year's "no" left the school short.

The formula (`VOTE` in `js/votes.js`):

`yes % = 50.5 + (town approval - 50) / 2 - size of increase + need shown (0 to 13) ± 4 luck`

For the operating vote, the first 3% of increase is free, then each 1% costs 0.8 points. For construction, each 1% of the total budget costs 0.3 points, so a wing is possible for a trusted principal.

After one big construction approval, "last approved" gives you that large sum every year. The balance: voters turn against unspent money, and town approval drops after each failed vote.

## A9. Construction and renovation

**Prices** (starting numbers):

| Work | Price |
|---|---|
| New shell: slab, roof, heating, wiring, outside walls | $1,500 per tile |
| Inside wall / door | $150 / $300 per tile |
| Floor | $40 per tile |
| Water pipes for restrooms, labs, kitchen | $8,000 per room, free where they exist |
| Student desk | $200 |
| Portable classroom | $25,000 |

A new classroom with its walls costs around $110,000. Turning one into a science lab costs around $20,000. **Rule: a conversion never costs more than a quarter of building the same room new.** The project window always shows both prices side by side.

**After opening day:**
- **Movers** (`js/movers.js`) do furniture, and a new use for a room if it needs no water pipes. This isn't a project, and nothing closes.
- You draw a **project** as a blueprint, see price and days, then start it. Crews walk in and build tile by tile.
- **Temporary walls:** during the school year, students must be fully closed off from the work. If there's a gap, the game marks it and work can't start. One button suggests the walls; the crew puts them up first and takes them down last.
- **Noise** lowers learning in rooms close by. You can limit noisy work to after 3:00, which is slower.
- Crews work twice as fast in summer. A late project runs into the school year.
- Before you start, the game warns if a project would cut off a room in use.

**The four renovation features:**

| Feature | How it works |
|---|---|
| Conversions | Change a room's use, split it or join two. Existing walls, floors and pipes are kept and not paid for again |
| Wear by section | Every section remembers its year. Roof, heating, pipes and wiring each go from 100 to 0 in about 6-12 game years. Under 40 they break down. Repair is cheap and short-lived (operating money); replacement lasts (construction money) |
| Phases and swing space | Split a project into phases. Each phase lists the classes that lose their room and moves them to spare rooms or portables |
| Hidden surprises | Opening old, badly kept walls (6 years or older) may reveal bad wiring, water damage, or something nice: a mural or a time capsule. A paid survey beforehand shows most of them |

## A10. Rooms

A room is an area closed in by walls and doors. You choose its use, and the game lists what is missing.

| Room | Needs |
|---|---|
| Classroom | Student desks, teacher's desk, a whiteboard (2 tiles, on a wall) or a teacher's easel (1 tile, anywhere) |
| Restrooms | Water, stalls, sinks. Boys' and girls', or single stalls for everyone (one for every 20 students) |
| Cafeteria | Lunch tables with benches, counter |
| Kitchen | Stove, fridge, counter, water. No kitchen, no lunch |
| Staff restroom | Water, stall, sink. Or a single-stall one, for everybody |
| Custodian's office | Supply shelf, mop sink, desk. Optional: without it, cleaning is much slower |
| Mechanical room | Boiler, electric panel. Without it, faster wear and colder rooms |
| Principal's office | Desk, chair. Needed to open |
| Main office, security office, assistant principal's office | Desk and more: each needs its own person |
| Secure Entrance | Two doors, one to the outside. Optional |
| Conference room | Tables, whiteboard or easel. Talks with parents and upset staff go better there |
| Staff room | Table, sofa |
| Library | Shelves, tables. Without a librarian it gives half |
| Science lab, art room, gym, computer room, workshop, nurse | Their own furniture; each improves its subject or solves a problem |

**Cramped:** `minSize` is the hard limit. Under `goodSize` (or with less than 1.8 tiles for each seat) a room is Cramped, worse the smaller it is: less quality, and a worse mood for who works or learns there.

**Furniture turns:** the layer `turns` says which way (0 to 3 quarter turns). By itself, furniture like toilets and sofas puts its back to the wall it touches. R turns it by hand.

**Lockers** (`js/lockers.js`): a piece holds 4 students (`holds`). Whoever came to the school first has one first. The others get "No locker of my own" in their mood (`LOCKERS`).

**Outside:** a paved path costs $25 a tile, and people prefer it to the grass (`GRASS_EXTRA`). A metal fence stays for good and a gate lets the school's people through; visitors don't use gates alone.

**Fire exits:** every building needs two outside doors, at least 8 tiles apart. A portable or a very small building needs one. After opening day you only get a warning.

---

# B. What was built, and in which order

0. Test tools
1. Planning before opening day
2. Rooms, floors, furniture
3. Teachers, the schedule, the first 40 students
4. Individual students, grades, PlusSchool
5. Saving, loading, the start screen
6. Problems, choices, autorespond
7. The school year and summer
8. Approval and the board
9. Budget, demands and the town vote
10. Plans, crews, temporary walls, noise
11. Conversions, with both prices side by side
12. Phases, portables, moving classes
13. Wear by wing
14. Hidden surprises (and an old building, taken out later)
15. The schedule editor
16. Hints, sounds, balance, tests for the whole interface
17. After the first playthrough: full-screen and sharp, bottom tabs, dev tools, floors, Wings tab, new rooms and restrooms, 5 periods, clearer incidents, vacancies
18. After the second playthrough: floor first, room tabs, undo and redo, fences, overlays, 8 periods with a master schedule, trash, the trouble map, issues on students, the student menu, visitors, more offices and jobs
19. More like a real school: kitchen, staff restroom, fire exits, substitutes, breaks, detention, repeating a grade, families who move
20. After the third playthrough: clearer words and top bar, a clickable opening list, a schedule page that explains itself, furniture that turns, cramped rooms, Supervision for each person, Secure Entrance and escorts, a line of issues, Ignore, a new example school
21. After the fourth playthrough: Construction by type, Room and Wing Zoning, a checklist in the room panel, movers, temporary walls by hand, paths, metal fences and gates, lockers that count, Remove tools, lists that scroll, a budget window in boxes
22. After the bug hunt: 15 fixes (undo ends on opening day, burst pipes really close rooms, late detention moves to the next school day...), each with a test
23. Email: a tab with a red number, 16 kinds from parents, teachers and students, three answers each

Which file owns what: `CODE-MAP.md`.

**Not built:** sports and clubs, buses, snow days, friendships, accessibility upgrades, energy-saving renovation, other school types, sandbox mode.

# C. Technical rules

- **Tables, not code.** Rooms, problems, traits, prices, demands and surprises each have a table in `js/data/`.
- **Causes everywhere.** Grades, moods and votes are lists of `{ text, amount }` added together. The same list gives the number and the explanation.
- **Walking with 150 people.** Each destination has one shared "distance map", reused until `mapVersion` changes.
- **Drawing.** Only the changed tiles are drawn again.
- **Building has one path.** Planning, crews and conversions all go through the same "change this tile" function, so floors, walls, prices and saves can't disagree.
- **Saves** use keys that start with `schoolgame-` and carry a version number.
- **Pure rules** (votes, grades, schedule, prices) are functions that don't need Phaser, so Node can test them thousands of times.
- **Reuse the look:** `uiText`, `uiButton`, `uiWindow` and `uiModal` from `js/ui-kit.js` for every window.
