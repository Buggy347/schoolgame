# School game: design

The details of every system are in `PLAN.md`: read the part you need.

## The idea

You are the principal of a public high school, seen from above. Every school year the students and the town's demands change. You keep three groups happy: **students, staff and the town**. You do it by keeping the building in shape, test scores up and the money under control.

## The main rule

**You plan, they act.** Students and teachers follow the schedule on their own. The player changes the building, the staff, the schedule and the budget. When something goes wrong, the game must show why, so the player can fix the plan.

**The exception is the principal.** The player walks the principal through the school to respond to problems; several can wait in line, and any can be ignored. With **autorespond** on, the principal does it alone, with average results.

## A game

1. **Planning:** build the whole school before the first day, from one construction fund. Building is instant and undoing is free.
2. **The school year:** 20 days in 4 quarters, with report cards, state tests and a town vote on the budget.
3. **Summer:** 4 days for big construction, hiring and the next schedule. Seniors have left, freshmen come. Who failed the year repeats the grade (seniors too).

## The main parts

- **The day** has 8 periods: every student has 7 classes and a lunch in period 4, 5 or 6. The player sets one **master schedule** for the year (one button does all of it), and can change a single student's schedule.
- **Building:** drag a floor, then walls, then zone each room in **Room and Wing Zoning**. Or zone first, on the empty grass: a planned zone is free, says what it still needs (a floor, walls, a door), and becomes the room by itself. The room's panel then lists what is still missing, and a click leads there. Spaces without a use are hallways. Outside: paved paths, and metal fences with gates. Undo and redo. Furniture shows before you place it, stands with its back to a wall, and R turns it.
- **Rooms you need to open:** four classrooms, cafeteria, kitchen, the principal's office, mechanical room, restrooms (boys' and girls', or single stalls) and one for the staff. And two outside doors, well apart (fire exits). Other offices (assistant principal, main office, security, conference room...) are optional and help a bigger school. A room can be small, but then it's **cramped**, and people like it less.
- **Lockers:** each piece holds 4 students. Whoever has none complains. The school can open without enough.
- **Trash** is real: it lies where students drop it, trash cans fill up, and custodians must get to it.
- **Trouble** starts where no adult can see. Issues sit on real students and go with them. Right-click a student to greet them or address their issue.
- **Email:** parents, teachers and students write to the principal: complaints, ideas and thanks. Each has three answers, and you have until the next evening. A red number on the tab counts who waits. Half of the angry parents write; if you don't answer, they come to the school.
- **Parents never roam the hallways.** From an optional **Secure Entrance** (two doors, one to the outside) they may walk alone into the offices joined to it. Anywhere else, a guard, someone from an office or the principal walks with them.
- **Wings** are optional: paint a part of the school for a grade or a subject, and classes that fit prefer rooms there.
- **Sick and suspended students** wait in an office until a parent takes them home. **Detention** is after school, in a classroom with a teacher.
- **Families move,** all year: students come and go, and it's always announced first.
- **Staff** eat, use the restroom, start the morning after you hire them, and get sick. Substitutes come by themselves (a switch in the Budget). Custodians clean in summer too.
- **Students** are individuals: grades per course, personality traits, background, mood, records. All of it is in **PlusSchool**, the school's (simulated) office software.
- **Money:** two accounts, operating and new construction. Each year you ask the town for an amount for each. If a vote fails, you get the amount last approved.
- **Construction** has depth. New space is expensive; **renovating is always much cheaper** (at most a quarter of the price of building new).
- After opening day, visible crews build. During the school year, the work must be closed off: **fences outside, temporary walls inside**. The player can also put those up by hand, at once.
- **Furniture needs no crew.** After opening day you pay when you place it, and movers set it up after school. Nothing closes for it.
- The sections of the building age, projects can go in phases, classes move to spare rooms or portables, and old, badly kept walls hide surprises.
- **Losing:** if approval stays low, the board warns you; a year later you're fired.

## Look and technology

- Modern day, top-down 2D, on a grid of square tiles. One floor only.
- JavaScript and Phaser 3, no build tools: double-click `index.html` to play, also without internet.
- Desktop browser, mouse and keyboard. The game fills the window at any size, always sharp.
- Bottom tabs: Construction (walls, floors, fences and furniture by type, each thing in one place; plans, condition), Room and Wing Zoning, PlusSchool (students, staff, schedule), Email, Approval, Budget. Overlays (top left): room names, supervision, trash, noise, condition, wings. Dev tools: the ` key.

## Later ideas (ask the user first)

Sports and clubs, buses, snow days, friendships, accessibility upgrades, energy-saving renovation, other school types, a sandbox mode.
