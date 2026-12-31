// tools/test-helpers.js - runs INSIDE the game's page, for the tests.
//  T.build() builds a sensible first school with the same functions the
//  mouse uses; T.days(n) plays days in seconds.

const T = {
  get s() { return game.scene.getScene('School'); },
  get ui() { return game.scene.getScene('UI'); },

  // Use a tool on a box of tiles, like a drag with the mouse.
  use(tool, x0, y0, x1 = x0, y1 = y0) {
    if (TOOLS[tool].shape === 'stamp') {   // (its corner is at x0, y0)
      x1 = x0 + TOOLS[tool].size.width - 1;
      y1 = y0 + TOOLS[tool].size.height - 1;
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

  // The first school: the game's own example, and the staff it needs.
  build() {
    if (!T.s.buildExample()) throw new Error('The example can\'t be built');
    T.s.hireSuggested(30, true);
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

// What's wrong with everyone's schedule: [sentence]. free: rooms and teachers don't have to be there.
T.checkSchedule = (free) => {
  const s = T.s;
  const wrong = [];
  for (const x of s.students) {
    const day = x.schedule || [];
    const lessons = s.lessonsOf(x);
    const subjects = new Set(lessons.map((l) => l.subject));
    if (day.length !== PERIODS.length || lessons.length !== 7 || subjects.size !== 7 || day.filter((e) => e === 'lunch').length !== 1 || !LUNCH_PERIODS.includes(day.indexOf('lunch')) ||
      REQUIRED_SUBJECTS.some((q) => !subjects.has(q))) wrong.push('student ' + x.id + ': ' + JSON.stringify(day.map((e, p) => (typeof e === 'number' ? (s.lessonOf(x, p) || { subject: '?' }).subject : e))));
    if (lessons.some((l) => l.grade !== x.grade || day[l.period] !== l.id)) wrong.push('student ' + x.id + ' is in the wrong class');
  }
  for (const key of ['teacher', 'room']) {
    const seen = new Set();
    for (const l of s.lessons.filter((o) => o[key])) {
      if (seen.has(l.period + '-' + l[key])) wrong.push(key + ' ' + l[key] + ' has two classes in period ' + (l.period + 1));
      seen.add(l.period + '-' + l[key]);
    }
  }
  s.lessons.filter((l) => s.studentsIn(l).length > s.classSize).forEach((l) => wrong.push(courseName(l) + ' has ' + s.studentsIn(l).length + ' students'));
  if (!free) s.lessons.filter((l) => !l.teacher || !s.roomFits(s.rooms[l.room], l.subject)).forEach((l) => wrong.push(courseName(l) + ' lacks a teacher or a room'));
  return wrong;
};

// Whole careers, for the balance tests. T.career(kind, years) plays a kind of
// principal and gives a report of every year.
//   careful:  builds what's needed, asks for what can pass, keeps things repaired
//   auto:     only autorespond and the suggested hires, sensible budgets
//   careless: looks after nothing
T.career = (kind, years = 10) => {
  const s = T.s;
  T.open();
  s.setAuto(kind !== 'careless');
  T.kinds = {};
  const ignore = s.ignoreProblem;
  s.ignoreProblem = function (p) { T.kinds[p.kind] = (T.kinds[p.kind] || 0) + 1; return ignore.call(this, p); };
  const out = [];
  if (kind === 'careless') {
    T.choose = (q, options) => (q.kind === 'problem' ? options[options.length - 1] : null);
  }
  while (out.length < years && s.phase !== 'over') {
    if (kind !== 'careless') {
      T.until(() => s.day === 7);
      T.ask(kind);
    } else {
      T.until(() => s.day === 7);
      s.changeRequest('running', s.approved.running * 1.25);
      s.changeRequest('construction', 400000);
    }
    const r = T.year(() => (kind === 'careless' ? null : T.summer(kind)));
    r.rooms = s.roomsFor('classroom').length + ' rooms';
    out.push(r);
  }
  return { years: out, ignored: T.kinds, built: T.built.join(' ') };
};

T.built = [];
// The budget request: what's needed, and construction money if there's a good
// chance for it.
T.ask = (kind) => {
  const s = T.s;
  const lacking = s.classroomsLacking(true);
  const wants = kind === 'careful' ? [300000, 250000, 200000, 150000, 120000, 100000] : [100000];
  // (A big pile makes voters angry, and with a debt there's something to cut.)
  const enough = kind === 'careful' && s.money.construction > (lacking === 0 ? 300000 : 500000);
  if (kind === 'careful') s.policy.salary = s.money.running < 0 || s.runningAtYearEnd() < -20000 ? -5 : 0;
  for (const want of enough ? (s.money.construction > 500000 ? [0] : [100000, 60000, 0]) : wants) {
    s.changeRequest('construction', want);
    if (votePoll(s.requestCauses('construction')).low >= 50) break;
  }
  if (kind !== 'careful') return;
  if (!s.staff.some((p) => p.role === 'maintenance')) s.extraJobs = ['maintenance'];
  // Running: what's needed, or as much of it as can pass (but never less than last time).
  s.request.running = null;
  let ask = s.requestNow('running');
  for (let k = 0; k < 40 && ask - 5000 > s.approved.running && votePoll(s.requestCauses('running')).low < 49; k++) {
    ask -= 5000;
    s.changeRequest('running', ask);
  }
};
T.summer = (kind) => {
  const s = T.s;
  if (kind === 'careful') {
    // Worn systems: repair, or replace when there's money.
    for (const w of s.wornSystems()) {
      if (s.money.construction > s.systemCost(w.wing, w.key).price + 60000) s.planSystem(w.wing, w.key);
      else if (s.money.running > 60000) s.repairSystem(w.wing, w.key);
    }
    let lacking = s.classroomsLacking(false);
    const spend = () => s.money.construction - (s.draft ? s.aboutDraft().total : 0);
    const seats = s.roomsFor('cafeteria').reduce((sum, r) => sum + r.seats.length, 0) * LUNCH_RULES.turns;
    const wantsRoom = s.demands.find((d) => d.kind === 'room' && !s.demandState(d).met);
    if ((lacking > 0 || seats < s.students.length) && spend() > 330000 && T.modules < 4) {   // (it costs about 323,000)
      lacking -= T.module();
    }
    for (let k = 0; k < lacking && spend() > 40000 && T.portables < 6; k++) {
      T.use('portable', 14 + (T.portables % 2) * 10, 1 + Math.floor(T.portables / 2) * 9);
      T.portables++;
      T.built.push(s.year + ':portable');
    }
    if (wantsRoom && lacking < 0 && spend() > 40000 && wantsRoom.args.use !== 'gym') {
      const room = s.roomsFor('classroom')[0];
      s.setRoomUse(room, wantsRoom.args.use);
      s.placeChanges(s.furnishChanges(s.plannedRoomAt(room.tiles[0]), wantsRoom.args.use), {});
      T.built.push(s.year + ':' + wantsRoom.args.use);
    }
    if (s.draft && !s.isDraftEmpty()) {
      s.draft.big = spend() > 60000;
      if (!s.startProject()) { T.built.push('NOT:' + s.whyNotStart()); s.dropDraft(); }
    }
    if (s.money.running > sumCauses(s.runningCosts()) + 35000 && !s.staff.some((p) => p.role === 'maintenance')) s.hire(s.applicants.find((a) => a.role === 'maintenance') || s.makeApplicant('maintenance'));
  }
  s.hireSuggested();
};
T.modules = 0;
T.portables = 0;
// More of the school to the west, two times (a room above and below a longer
// hallway), then to the east (one above). Gives the classrooms added.
T.module = () => {
  const s = T.s;
  const n = T.modules++;
  T.built.push(s.year + ':module' + (n + 1));
  if (n < 2) {
    const left = 23 - 9 * (n + 1);
    const wall = left + 9;
    const bottom = n === 0 ? 50 : 46;
    T.use('wing', left, 28, wall - 1, bottom);
    T.use('wall', left + 1, 35, wall - 1, 35);
    T.use('wall', left + 1, 39, wall - 1, 39);
    T.use('door', left + 4, 35);
    T.use('door', left + 4, 39);
    T.use('remove', wall, 36, wall, 38);
    T.use('door', left, 37);
    T.room(left + 4, 31, 'classroom');
    T.room(left + 4, 42, n === 0 ? 'cafeteria' : 'classroom');
    return n === 0 ? 1 : 2;
  }
  const wall = 58 + 9 * (n - 2);
  T.use('wing', wall + 1, 28, wall + 9, 39);
  T.use('wall', wall + 1, 35, wall + 8, 35);
  T.use('door', wall + 4, 35);
  T.use('remove', wall, 36, wall, 38);
  T.use('door', wall + 9, 37);
  T.room(wall + 4, 31, 'classroom');
  return 1;
};

// ----- THE INTERFACE -----

// Every visible thing on the UI, with its place: [{ thing, box, root }].
T.things = () => {
  const out = [];
  const visit = (thing, root) => {
    if (!thing.visible) return;
    if (thing.list) return thing.list.forEach((t) => visit(t, root || thing));
    if (thing.getBounds) out.push({ thing: thing, box: thing.getBounds(), root: root });
  };
  T.ui.children.list.forEach((t) => visit(t, null));
  return out;
};
// Texts that lie over each other, or stick out of their window: [sentence].
// (A tab's yellow badge is meant to stick out.)
T.audit = () => {
  const wrong = [];
  const all = T.things();
  const texts = all.filter((o) => o.thing.type === 'Text' && o.thing.text.trim() && !o.thing.cutOff);   // (cutOff: half behind the edge of a list that scrolls)
  const roots = new Map();
  for (const o of all) {
    // The box of a window or panel: its biggest rectangle.
    if (o.root && o.thing.type === 'Rectangle' && o.box.width < VIEW_WIDTH) {
      const old = roots.get(o.root);
      if (!old || o.box.width * o.box.height > old.width * old.height) roots.set(o.root, o.box);
    }
  }
  const name = (o) => '"' + o.thing.text.slice(0, 40).replace(/\n/g, ' / ') + '"';
  for (const o of texts) {
    const b = o.box;
    if (b.left < -1 || b.top < -1 || b.right > VIEW_WIDTH + 1 || b.bottom > VIEW_HEIGHT + 1) wrong.push(name(o) + ' is off the screen');
    const r = roots.get(o.root);
    if (r && o.thing.name !== 'badge' && (b.left < r.left || b.right > r.right + 1 || b.bottom > r.bottom + 1 || b.top < r.top)) wrong.push(name(o) + ' sticks out of its window');
  }
  for (let a = 0; a < texts.length; a++) {
    for (let b = a + 1; b < texts.length; b++) {
      if (texts[a].root !== texts[b].root) continue;
      const A = texts[a].box;
      const B = texts[b].box;
      const w = Math.min(A.right, B.right) - Math.max(A.left, B.left);
      const h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      if (w > 3 && h > 5) wrong.push(name(texts[a]) + ' and ' + name(texts[b]) + ' overlap');
    }
  }
  return wrong;
};
// The buttons of the open window or panel (a slot of ui.panels), where to click them.
T.clickables = (slot) => {
  const ui = T.ui;
  const root = slot ? ui.panels[slot] && ui.panels[slot].container : ui.window && ui.window.win.container;
  return T.things().filter((o) => o.root && (o.root === root || (ui.window && !slot && o.root === ui.window.win.layer)) && o.thing.input && o.thing.input.enabled && o.thing.listenerCount('pointerdown') > 0)
    .map((o) => ({ label: o.thing.text || o.thing.name || 'row', x: o.box.centerX, y: o.box.centerY, state: o.thing.paintState || '' }));
};
// What the player sees and what the school is, as one text: did a click do something?
T.sign = () => JSON.stringify(T.s.snapshot()) + T.things().map((o) => (o.thing.text || '') + (o.thing.paintState || '') + Math.round(o.box.x) + ',' + Math.round(o.box.y)).join('|');
