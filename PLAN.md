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
- **Five long periods a day: four classes and a lunch.** Walking takes a lot of game time, so 7-8 short periods would be mostly hallway. Lunch is in period 2, 3 or 4, so not everybody eats at once.
- **You build in sections.** With "New Building" you drag out a shell (slab, roof, outside walls), then divide the inside with cheap walls. Shells are expensive and insides are cheap, which is what makes renovation cheaper. Each shell is a section ("Section A") that wears out on its own.
- **Wings are something else, and optional.** In the Wings tab you paint rooms for a grade or a subject. It's free, and only a wish for the schedule.
- **Leftover money:** running money goes back to the town at year's end; construction money carries over, but voters notice a big unspent pile.
- **No old building on the lot.** There was one for sale (with asbestos); it was taken out. Surprises now hide only in the player's own old, badly kept walls.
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
| 7:10 | Students start to arrive |
| 7:50-9:00 | Period 1 |
| 9:20-10:30, 10:50-12:00, 12:20-1:30 | Periods 2, 3 and 4: every class has lunch in one of them |
| 1:50-3:00 | Period 5 |
| 3:00-5:00 | Going home, cleaning, noisy construction |

- 20 minutes between classes is 8 seconds at normal speed, about 32 tiles of walking. So **layout matters**: a room too far away makes students late.
- Each student takes 8 courses a year, 4 per semester: English, Math, Science, Social Studies, PE, Art and two electives. Half the grades take one set first and the other half the other set, so teachers stay busy all year.
- A lunch table is one piece with benches: 12 seats, 6 on each side. Students eat in turns, so a table feeds more than 12 in a period.
- Teachers walk around their room during class. Everyone turns the way they walk.

## A3. The principal

- You right-click to move. Problems show a big bubble on the map and a line in a list. **Clicking either one sends the principal there.** Hovering over the bubble says what it is and how much time is left; a ring fills while it's being handled.
- **Where the principal stands, there's much less trouble:** the chance of misbehaviour in that room drops by 80%.
- Each problem has a **patience timer**. Too slow, and it gets worse (an argument becomes a fight).
- **Small:** stand there a few seconds. **Big:** the game pauses and offers 2-3 choices, showing what each is likely to do.
- **Autorespond (a button and a key):** the principal goes to the most urgent problem alone and picks the safe choice. It gives average results, so playing yourself is better but never required. Your own right-click always goes first.
- Staff take work off you: a custodian handles spills, a nurse handles illness, a counselor helps upset students.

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

## A4. Students

Each student is a saved individual:
- **Name, grade level, look**, and the year they started.
- **Personality (1-2):** hard-working, class clown, shy, hot-headed, curious, a leader, easily distracted, kind.
- **Background (0-2):** works after school, long bus ride, new in town, learning English, looks after siblings, has a tutor, sporty family.
- **Talent per subject**, which stays the same, and a **current grade per course**, which moves.
- **Mood**, attendance, behaviour record, and notes from problems you handled.

**How grades move.** Every class pulls the grade a little (15% of the way) toward a target:

`70 + talent (±15) + teacher (±8) + room (±6) + mood (±6) - crowding - noise - lateness`

A missed class pulls it down. PlusSchool lists these reasons, so a poor grade can always be explained. State test scores come from the core-course grades, with a little luck.

**Each year** seniors graduate, everyone else moves up, and new freshmen arrive. Their number depends on the town and on your name. A public school can't turn students away, so growth forces you to build or renovate.

## A5. PlusSchool

A window that looks like school office software. It shows only what's truly happening in the game.

| Tab | Shows |
|---|---|
| Home | Today's attendance, average grade, open problems, trends |
| Students | Searchable, sortable table with filters (failing, often late, by grade level) |
| A student | Profile, grades with reasons, schedule, attendance, behaviour, **Find on map** |
| Staff | Subjects, skill, mood, salary; **vacant jobs** at the top, each with its applicants |
| Schedule | Who, what and where for each period, and editing it |
| Test scores | By subject and year, against the town's goal |

## A6. Staff

- Teachers have a main and a second subject, a skill, a personality, a mood and a salary.
- Others: custodian, cook, nurse, counselor, maintenance worker, and an assistant principal who handles problems too (for bigger schools).
- Hiring happens mostly in summer, from a short list of applicants. For a vacant job there's always at least one who fits. Unhappy staff may leave at year's end.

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

Two separate accounts:

| Account | Pays for |
|---|---|
| **Running** | Salaries, class supplies, cleaning, power, repairs |
| **Construction** | New buildings, renovation, replacing worn systems, portable classrooms |

1. **Prepare.** Set sliders for salaries, supplies, repairs and construction projects. The game shows what next year needs at the least.
2. **Poll.** You see a range, such as "48-56% yes", and the reasons behind it.
3. **Vote on day 17.** Yes: you get the amount in summer. No: you get the **last approved amount**, which won't cover new students or raises.
4. **After a no,** you choose what to cut.

The formula (`VOTE` in `js/votes.js`):

`yes % = 50.5 + (town approval - 50) / 2 - size of increase + need shown (0 to 10) ± 4 luck`

For the running vote, the first 3% of increase is free, then each 1% costs 0.8 points. For construction, each 1% of the total budget costs 0.3 points, so a wing is possible for a trusted principal.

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
- You draw a **project** as a blueprint, see price and days, then start it. Crews walk in and build tile by tile.
- **Temporary walls:** during the school year, students must be fully closed off from the work. If there's a gap, the game marks it and work can't start. One button suggests the walls; the crew puts them up first and takes them down last.
- **Noise** lowers learning in rooms close by. You can limit noisy work to after 3:00, which is slower.
- Crews work twice as fast in summer. A late project runs into the school year.
- Before you start, the game warns if a project would cut off a room in use.

**The four renovation features:**

| Feature | How it works |
|---|---|
| Conversions | Change a room's use, split it or join two. Existing walls, floors and pipes are kept and not paid for again |
| Wear by section | Every section remembers its year. Roof, heating, pipes and wiring each go from 100 to 0 in about 6-12 game years. Under 40 they break down. Repair is cheap and short-lived (running money); replacement lasts (construction money) |
| Phases and swing space | Split a project into phases. Each phase lists the classes that lose their room and moves them to spare rooms or portables |
| Hidden surprises | Opening old, badly kept walls (6 years or older) may reveal bad wiring, water damage, or something nice: a mural or a time capsule. A paid survey beforehand shows most of them |

## A10. Rooms

A room is an area closed in by walls and doors. You choose its use, and the game lists what is missing.

| Room | Needs |
|---|---|
| Classroom | Student desks, teacher's desk, board |
| Restrooms | Water, stalls, sinks. Boys' and girls', or single stalls for everyone (one for every 20 students) |
| Cafeteria and kitchen | Lunch tables with benches, counter, water |
| Custodian's office | Supply shelf, mop sink, desk. Without it, cleaning is much slower |
| Mechanical room | Boiler, electric panel. Without it, faster wear and colder rooms |
| Principal's office | Desk, chairs |
| Staff room | Table, sofa |
| Science lab, art room, gym, library, computer room, workshop, nurse | Their own furniture; each improves its subject or solves a problem |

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
- `reference/` is never edited or loaded.
