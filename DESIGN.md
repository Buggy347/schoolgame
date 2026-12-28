# School game: design

Lines marked *(suggested)* are Claude's proposals. They count as decided only once the user agrees; then remove the mark.

## The idea

You run a modern school, seen from above. You build the rooms, hire the staff and set the timetable. Students and teachers then follow it on their own, and you watch how well your plan works. A good school earns money and a good name, which lets you build a bigger one.

## The main rule

**You plan, they act.** The player never orders students or teachers around. You change the building, the staff or the timetable, and people react to it. When something goes wrong (a late class, a full corridor), the game must show why, so the player can fix the plan.

**The one exception is the principal.** The player moves the principal around the school. The principal is in charge, and responds to the issues that come up.

## What the player does

1. **Build rooms:** draw the walls yourself; building is instant *(suggested)*. Classrooms first, then others such as toilets, a canteen and a staff room *(suggested)*. A room needs walls, a door and the right furniture to work *(suggested)*.
2. **Hire staff:** teachers first. Each costs a salary and teaches certain subjects *(suggested)*.
3. **Set the timetable:** for each class and period: which subject, which teacher, which room.
4. **Watch the day, then improve the plan.**

## What people do on their own

- **Students** arrive, walk to the right room for each period, sit down, take breaks and go home.
- **Teachers** walk to the room of their next lesson and teach it.
- A lesson works when the teacher, the students and a working room come together on time.

## Success: money and reputation

- **Money** comes in for each student and goes out on building, salaries and upkeep *(suggested)*.
- **Reputation** rises when lessons go well and falls when they are missed, late or overcrowded *(suggested)*.
- They feed each other: a better reputation brings more students, who bring more money but need more rooms and teachers *(suggested)*.

## Later, not now

- **Grades:** how well students learn. Don't build them, or prepare for them, until the user asks.

## Look and technology

- Modern day, top-down 2D, on a grid of square tiles.
- JavaScript and Phaser 3, no build tools: double-click `index.html` to play, also without internet.
- Desktop browser, mouse and keyboard.

## Order of building *(suggested)*

1. Empty map, camera, pause menu, settings
2. Walls and doors
3. Student desks, a clock with game speeds, the principal, and students who walk to a free desk
4. Issues for the principal to respond to
5. Rooms the game recognises, floors and more furniture
6. Periods and teachers
7. The timetable, and people following it
8. Money and hiring
9. Reputation and new students
10. Saving and loading (sooner if games get long)

## Open questions for the user

- Which issues come up (fights, broken things, angry parents...), and how does the principal solve them?
- Does building stay instant, or do builders do it?
- Is it a public school (paid per student by the state) or a private one (parents pay)?
- How old are the students?
- Can you lose, for example by running out of money?
- What is the game called?
