// dev-tools.js - part of the school game (index.html lists every file).
//  The dev tools (the ` key, left of the 1): skip time, add money, build the
//  example school, hire everyone, start problems. For trying things out while
//  making the game.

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

  // Everyone's mood, and what the town thinks.
  cheerUp(amount) {
    this.approval.town = clamp(this.approval.town + amount, 0, 100);
    for (const p of this.students.concat(this.staff)) {
      p.mood = clamp(p.mood + amount, 0, 100);
    }
    this.approval.students = average(this.students.map((s) => s.mood), 60);
    this.approval.staff = average(this.staff.map((p) => p.mood), 60);
  },
});

WINDOWS.dev = {
  width: 640,
  height: 500,
  title: 'Dev tools',
  draw(page, args, school) {
    const at = { year: school.year, day: school.day, phase: school.phase };
    const planning = at.phase === 'planning';
    const width = page.width - 120;
    const running = !planning && at.phase !== 'over';
    let y = 50;
    // One row: a heading on the left, buttons on the right.
    const row = (label, list) => {
      page.text(16, y + 2, label, 'panelTitle');
      y = page.buttons(104, y, width, list) + 10;
    };
    page.plain(140, 18, 'For testing only. Press ` to open and close this.', 'small', { color: THEME.color.dim });
    row('Building', [
      { label: 'Build an example school', action: () => school.buildExample(), opts: { locked: !planning || school.floors.some((f) => f), paint: 'picked' } },
      { label: 'Wear the building', action: () => { school.ownWings().forEach((w) => Object.keys(w.systems).forEach((k) => { w.systems[k] = Math.max(0, w.systems[k] - 30); })); }, opts: { locked: school.ownWings().length === 0 } },
    ]);
    const needs = school.hiringNeeds().length;
    row('Staff', [
      { label: 'Hire everyone needed', action: () => {
        const n = school.hireSuggested(30, true);
        page.ui.showNote(counted(n, 'person', 'people') + ' hired');
      }, opts: { locked: needs === 0, paint: 'picked' } },
    ]);
    row('Time', [
      { label: 'Skip a day', action: () => school.playUntil(() => school.day !== at.day || school.phase !== at.phase) },
      { label: 'Skip to the vote', action: () => school.playUntil(() => school.phase === 'school' && school.day === 17) },
      { label: 'Skip to summer', action: () => school.playUntil(() => school.phase === 'summer') },
      { label: 'Skip to next year', action: () => school.playUntil(() => school.year !== at.year) },
    ].map((b) => Object.assign(b, { opts: { locked: !running } })));
    row('Money', [
      // (While planning, the fund is worked out from what's built.)
      { label: '+$100k construction', action: () => { school.money.construction += 100000; }, opts: { locked: planning } },
      { label: '+$100k operating', action: () => { school.money.running += 100000; school.yearBudget += 100000; }, opts: { locked: planning } },
    ]);
    row('Moods', [
      { label: 'Everyone happier', action: () => school.cheerUp(10) },
      { label: 'Everyone unhappier', action: () => school.cheerUp(-10) },
    ].map((b) => Object.assign(b, { opts: { locked: planning } })));
    row('Problems', Object.keys(PROBLEMS).map((kind) => ({
      label: PROBLEMS[kind].label, action: () => page.ui.showNote(school.startProblem(kind) ? 'Started: ' + PROBLEMS[kind].label : 'Not possible right now'), opts: { locked: at.phase !== 'school' },
    })));
    row('Emails', [
      { label: 'Get an email', action: () => { const e = school.newEmail(); page.ui.showNote(e ? 'From ' + e.from : 'Nobody writes right now'); }, opts: { locked: at.phase !== 'school' } },
    ]);
    page.ui.window.win.fit(y + 6);
  },
};
CONTROLS.push(['`', 'Dev tools, for trying things out']);
