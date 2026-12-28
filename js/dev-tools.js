// dev-tools.js - part of the school game (index.html lists every file).
//  The test panel (F9): skip time, add money, start problems. For trying
//  things out while changing the game.

Object.assign(SchoolScene.prototype, {

  // Play on without drawing, until a condition is true. Questions are answered
  // the safe way.
  playUntil(done) {
    for (let n = 0; n < 400000 && !done() && this.phase !== 'over' && this.phase !== 'planning'; n++) {
      this.step(LONGEST_STEP);
      if (this.asking()) {
        this.answerSafely();
      }
    }
  },
});

PANELS.dev = {
  still: true,
  draw(page, args, school) {
    page.text(10, 7, 'Test panel', 'panelTitle');
    const width = page.width - 20;
    const at = { year: school.year, day: school.day, phase: school.phase };
    let y = page.buttons(10, 30, width, [
      { label: 'Skip a day', action: () => school.playUntil(() => school.day !== at.day || school.phase !== at.phase) },
      { label: 'Skip to the vote', action: () => school.playUntil(() => school.phase === 'school' && school.day === 17) },
      { label: 'Skip to summer', action: () => school.playUntil(() => school.phase === 'summer') },
      { label: 'Skip to next year', action: () => school.playUntil(() => school.year !== at.year) },
    ]);
    y = page.buttons(10, y + 4, width, [
      { label: '+$100k building', action: () => { school.money.construction += 100000; } },
      { label: '+$100k running', action: () => { school.money.running += 100000; } },
      { label: 'Everyone happier', action: () => { school.approval.town = Math.min(100, school.approval.town + 10); school.students.concat(school.staff).forEach((p) => { p.mood = Math.min(100, p.mood + 10); }); } },
      { label: 'Everyone unhappier', action: () => { school.approval.town = Math.max(0, school.approval.town - 10); school.students.concat(school.staff).forEach((p) => { p.mood = Math.max(0, p.mood - 10); }); } },
      { label: 'Wear the building', action: () => { school.ownWings().forEach((w) => Object.keys(w.systems).forEach((k) => { w.systems[k] = Math.max(0, w.systems[k] - 30); })); } },
      { label: 'Offer the old building', action: () => { if (school.oldBuilding()) school.ask('oldBuilding'); } },
    ]);
    page.text(10, y + 2, 'Start a problem', 'small', { color: THEME.color.title });
    return page.buttons(10, y + 20, width, Object.keys(PROBLEMS).map((kind) => ({
      label: PROBLEMS[kind].label, action: () => { if (school.phase !== 'school' || !school.startProblem(kind)) page.ui.showNote('Not possible right now'); },
    }))) + 6;
  },
};
CONTROLS.push(['F9', 'Test panel, for trying things out']);
