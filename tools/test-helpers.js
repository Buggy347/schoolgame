// tools/test-helpers.js - runs INSIDE the game's page, for the tests.
//  T.build() builds a sensible first school with the same functions the
//  mouse uses; T.days(n) plays days in seconds.

const T = {
  get s() { return game.scene.getScene('School'); },
  get ui() { return game.scene.getScene('UI'); },

  // Use a tool on a box of tiles, like a drag with the mouse.
  use(tool, x0, y0, x1 = x0, y1 = y0) {
    if (TOOLS[tool].shape === 'stamp') {   // (its corner is at x0, y0)
      x1 = x0 + PORTABLE.width - 1;
      y1 = y0 + PORTABLE.height - 1;
    }
    const r = T.s.toolChanges(tool, T.s.boxTiles(x0, y0, x1, y1));
    if (!T.s.useTool(r)) {
      throw new Error(tool + ' at ' + [x0, y0, x1, y1] + ' failed: ' + (r.why || 'too expensive?'));
    }
  },
  // Give the room around a tile a use, and furnish it.
  room(x, y, use) {
    const find = () => T.s.plannedRoomAt(T.s.tileIndex(x, y)) || T.s.roomAt(x, y);
    const room = find();
    if (!room) throw new Error('No room at ' + x + ',' + y);
    if (room.use !== use && !T.s.setRoomUse(room, use)) throw new Error('No use ' + use);
    const changes = T.s.furnishChanges(find(), use);
    if (changes.length && !T.s.placeChanges(changes, {})) throw new Error('Not furnished: ' + use);
    return find();
  },

  // The first school: four classrooms above a hallway, the rest below it.
  build() {
    T.use('wing', 23, 28, 55, 45);
    T.use('wall', 24, 35, 54, 35);
    T.use('wall', 24, 39, 54, 39);
    for (const x of [31, 39, 47]) T.use('wall', x, 29, x, 34);
    for (const x of [27, 35, 43, 51]) T.use('door', x, 35);
    for (const x of [38, 41, 47, 51]) T.use('wall', x, 40, x, 44);
    T.use('remove', 39, 39, 40, 39);
    T.use('door', 39, 45, 40, 45);
    for (const x of [28, 34, 44, 49, 53]) T.use('door', x, 39);
    for (const x of [26, 29, 34, 37, 42, 45, 50, 53]) T.use('window', x, 28);
    for (const x of [27, 35, 43, 51]) T.room(x, 31, 'classroom');
    T.room(30, 42, 'cafeteria');
    T.room(44, 42, 'toilets');
    T.room(49, 42, 'office');
    T.room(53, 42, 'staffroom');
    if (T.s.hireSuggested) T.s.hireSuggested();
  },

  // Play until a condition is true (or too long).
  until(test, maxDays = 30) {
    let n = 0;
    const most = maxDays * 600 * TIME.msPerMinute / LONGEST_STEP;
    while (!test()) {
      T.s.step(LONGEST_STEP);
      T.answer();
      if (++n > most) throw new Error('Played too long');
    }
  },
  // Answer whatever the game asks (set T.choose to pick differently).
  choose: null,
  answer() {
    if (T.s.asking && T.s.asking()) T.s.answerSafely(T.choose);
  },
  minutes(n) {
    for (let k = 0; k < n * TIME.msPerMinute / LONGEST_STEP; k++) { T.s.step(LONGEST_STEP); T.answer(); }
  },
  days(n) { T.minutes(n * (TIME.dayEnd - TIME.dayStart)); },
  open() { T.build(); if (!T.s.openSchool()) throw new Error('Can\'t open: ' + JSON.stringify(T.s.openingChecklist().filter((c) => !c.ok))); },
  // Play one year, summer included, and tell how it went. summer(): what the
  // player does in it.
  year(summer) {
    const s = T.s;
    T.until(() => s.phase !== 'school' || s.day === 18);
    const votes = s.voteResults.filter((v) => v.year === s.year).map((v) => v.kind[0] + (v.passed ? '+' : '-') + v.yes + ' ' + Math.round(v.asked / 1000)).join(' ');
    T.until(() => s.phase !== 'school' || s.day === 20);
    const top = (list) => list.filter((c) => !c.text.includes('rdinary')).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, 6)
      .map((c) => c.text + ' ' + c.amount.toFixed(1)).join(', ');
    const out = { year: s.year, students: s.students.length, staff: s.staff.length, tall: Object.values(s.approval).map(Math.round).join('/'), votes: votes,
      running: Math.round(s.money.running / 1000), building: Math.round(s.money.construction / 1000), score: s.scores[0] && Math.round(s.scores[0].average),
      grade: Math.round(average(s.students.map((x) => s.averageOf(x)).filter((g) => g !== null))),
      problems: (s.counts.problems || 0) + ' (' + (s.counts.ignored || 0) + ' ignored)', dirt: Math.round(s.averageDirt()),
      demands: s.demands.map((d) => d.kind + (s.demandState(d).met ? '+' : '-')).join(' '),
      why: { S: top(s.groupCauses(s.students)), T: top(s.groupCauses(s.staff)), town: top(s.townCauses) } };
    T.until(() => s.phase !== 'school');
    out.warned = s.warnedIn;
    out.phase = s.phase;
    if (s.phase === 'over') return out;
    while (s.asking()) T.answer();
    if (summer) summer();
    const year = s.year;
    while (s.year === year) { s.finishSummer(); while (s.asking()) T.answer(); }
    return out;
  },
  look(x, y, zoom = 1) { T.s.setViewZoom(zoom); T.s.cameras.main.centerOn(x * 32, y * 32); },
};
