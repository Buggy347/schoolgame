// The bugs of the bug hunt: each one stays fixed.
const run = (code) => (page) => page.run(new Function(`T.open(); const s = T.s; s.questions = []; s.rollProblems = () => {};
  const teacher = () => s.staff.find((p) => p.role === 'teacher' && s.lessonOfTeacher(p.id, 6));
  const pipes = (on) => { const w = s.ownWings()[0]; if (on) s.breakSystem(w, 'pipes'); else s.repairSystem(w.id, 'pipes'); };
  const asked = () => { const real = T.answer; T.answer = () => {}; T.until(() => s.asking(), 0.2); T.answer = real; };   // (without an answer yet)
  ${code}`));

module.exports = {
  'bugs: undo stops at opening day, and painting a wing is a step': async (page, check) => {
    const r = await page.run(() => {
      T.build();
      const s = T.s;
      const zone = s.addZone ? s.addZone() : null;
      const id = zone ? zone.id || zone : Object.keys(s.zones)[0];
      const painted = () => s.zoneAt.filter((z) => z).length;
      const walls = () => s.buildings.filter((b) => b === 'wall').length;
      const before = walls();
      T.use('wall', 26, 20);
      const wall = walls() - before;
      const steps = s.undoList.length;
      s.paintZone([s.tileIndex(30, 34)], +id);
      const out = { wall, step: s.undoList.length - steps, painted: painted() };
      s.undo(); out.first = [walls() - before, painted()];
      s.redo(); out.again = painted();
      s.undo(); s.undo(); out.second = walls() - before;
      s.openSchool();
      out.floors = s.floors.filter((f) => f).length;
      out.can = s.canUndo();
      for (let n = 0; n < 50; n++) s.undo();
      out.left = s.floors.filter((f) => f).length;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.floors > 100 && r.left === r.floors && !r.can, 'Undo leaves an open school alone');
    check(r.step === 1 && r.painted > 0 && r.first[0] === r.wall && r.first[1] === 0 && r.again === r.painted && r.second === 0, 'first the paint goes, then the wall');
  },

  'bugs: walking away from an issue, or letting the helper go': async (page, check) => {
    const r = await run(`
      const out = {};
      T.until(() => s.minute > 560);
      const p = s.startProblem('fight');
      const go = () => { s.sendPrincipal(s.tileX(p.at), s.tileY(p.at), true); asked(); };
      go();
      s.answer(QUESTIONS.problem.options(s, s.questions[0].args)[0]);
      out.chosen = p.chosen;
      T.minutes(2);
      out.working = p.work;
      s.sendPrincipal(40, 50, true);
      T.minutes(1);
      out.open = [p.chosen, p.work];
      const kids = p.students.map((i) => s.personById(i));
      T.until(() => !s.problems.includes(p), 0.3);
      T.minutes(3);
      out.ignored = s.counts.ignored; out.held = kids.some((k) => s.heldByProblem(k));
      // One where the principal stays.
      const q = s.startProblem('fight');
      s.sendPrincipal(s.tileX(q.at), s.tileY(q.at), true); asked();
      s.answer(QUESTIONS.problem.options(s, s.questions[0].args)[0]);
      T.until(() => !s.problems.includes(q), 0.3);
      out.solved = s.counts.solved;
      // The helper goes.
      for (let n = 0; n < 2; n++) { s.hire(s.makeApplicant('maintenance')); }
      T.until(() => s.day === 2 && s.minute > 560);
      const f = s.startProblem('flood');
      const one = f.helper;
      s.letGo(s.personById(one));
      T.minutes(2);
      out.other = !!f.helper && f.helper !== one;
      s.letGo(s.personById(f.helper));
      s.chooseOption(f, 0);
      out.helper = f.helper;
      return out;`)(page);
    page.report(JSON.stringify(r));
    check(r.chosen === 0 && r.working < 14 && r.open[0] === null && r.open[1] === null, 'the answer is open again');
    check(r.ignored === 1 && !r.held, 'too late: it has consequences, and nobody stands frozen');
    check(r.solved === 1, 'who stays solves it');
    check(r.other && r.helper === null, 'someone else takes over, and choosing works');
  },

  'bugs: burst pipes close the restrooms and the kitchen until the repair': async (page, check) => {
    const r = await run(`
      s.policy.autoRepair = false;
      const open = () => ['boys', 'girls', 'kitchen', 'classroom'].map((u) => s.roomsFor(u).length);
      const out = { before: open() };
      T.until(() => s.day === 2);
      pipes(true);
      T.until(() => s.day === 3 && s.minute > PERIODS[5].end + 5);
      out.broken = open(); out.ate = s.students.filter((x) => x.ate).length;
      pipes(false);
      out.repaired = open();
      T.until(() => s.day === 4 && s.minute > PERIODS[5].end + 5);
      out.eat = s.students.filter((x) => x.ate).length;
      return out;`)(page);
    page.report(JSON.stringify(r));
    check(r.broken.slice(0, 3).every((n) => n === 0) && r.broken[3] === r.before[3] && r.ate === 0, 'closed, and no lunch; classrooms stay open');
    check(JSON.stringify(r.repaired) === JSON.stringify(r.before) && r.eat > 25, 'open again at once');
  },

  'bugs: a day off starts tomorrow, and so does a new cook': async (page, check) => {
    const r = await run(`
      const out = {};
      T.until(() => s.minute > 560);
      const t = teacher();
      s.applyEffects({ off: 1 }, { students: [], teacher: t.id, kind: 'upset', at: 0 });
      T.until(() => s.minute > PERIODS[6].start + 10);
      out.today = [t.off > 0, (s.roomAt(t.tileX, t.tileY) || {}).id === s.lessonOfTeacher(t.id, 6).room];
      T.until(() => s.day === 2 && s.minute > 560);
      out.tomorrow = [t.off, t.here, !!s.subOf(t.id)];
      s.staff.forEach((p) => { p.sickToday = p.sick; });
      T.until(() => s.day === 3 && s.minute > 560);
      out.after = t.sick ? 'sick' : [t.off, t.here];
      s.staff.filter((p) => p.role === 'cook').forEach((p) => s.letGo(p));
      s.hire(s.makeApplicant('cook'));
      out.meals = s.mealsLeft() + s.mealsToday;
      T.until(() => s.day === 4 && s.minute > 560);
      s.staff.forEach((p) => { p.off = 0; });
      out.next = s.mealsLeft() + s.mealsToday;
      return out;`)(page);
    page.report(JSON.stringify(r));
    check(!r.today[0] && r.today[1], 'today they still teach');
    check(r.tomorrow[0] === 1 && !r.tomorrow[1] && r.tomorrow[2], 'tomorrow they are away, with a substitute');
    check(r.after === 'sick' || (r.after[0] === 0 && r.after[1]), 'then they are back');
    check(r.meals <= 0 && r.next > 0, 'the new cook cooks from tomorrow');
  },

  'bugs: detention after the last class is on the next school day': async (page, check) => {
    const r = await run(`
      const out = {};
      const give = () => { const k = s.students.find((x) => x.here && !x.sentHome); s.applyEffects({ detention: 'all' }, { students: [k.id], teacher: null, kind: 'fight', at: 0 }); return k; };
      T.until(() => s.minute > PERIODS[7].end + 1);
      out.text = s.effectsText({ detention: 'all' }, { students: [1] });
      const kid = give();
      out.due = kid.detention;
      T.until(() => s.day === 2 && s.minute > PERIODS[7].start);
      kid.absent || kid.sentHome ? out.skip = true : 0;
      out.now = s.effectsText({ detention: 'all' }, { students: [1] });
      const early = give();
      T.until(() => s.minute > DETENTION.starts + 20);
      out.slots = [kid.slot, early.slot];
      T.until(() => s.day === YEAR.days && s.minute > PERIODS[7].end + 1);
      out.last = s.detentionDay();
      return out;`)(page);
    page.report(JSON.stringify(r));
    check(r.due === 2 && /next school day/.test(r.text) && !/next/.test(r.now), 'late: the next day, and the choice says so');
    check((r.skip || r.slots[0] === 'detention') && r.slots[1] === 'detention', 'and it really happens');
    check(r.last === 25, 'after the last day: the first day of the next year');
  },

  'bugs: a new roof waits until 3:00 if you ask, and takes as long as the plan says': async (page, check) => {
    const one = (quiet) => run(`
      s.policy.autoRepair = false;
      T.until(() => s.minute > TIME.leave + 30);
      s.money.construction = 9e6;
      s.planSystem(s.ownWings()[0].id, 'roof');
      s.draft.quiet = ${quiet};
      s.draftChanged();
      const days = s.aboutDraft().phases[0].days.school;
      const startDay = s.day + s.minute / 1440;
      s.startProject();
      const p = s.projects[0];
      let noon = null, heard = 0, seen = null;
      const from = s.day;
      T.until(() => { if (s.minute > 11 * 60 && s.minute < 12 * 60 && s.activePhase(p) && s.activePhase(p).state === 'building') { noon = noon || s.whyNoWork(p) || 'works'; heard = Math.min(heard, s.noiseAt(40, 34)); } return !s.projects.includes(p) || !s.activePhase(p) || s.day >= YEAR.days; });
      return { days, took: s.day - from, noon, heard, finished: s.day < YEAR.days };`)(page);
    const quiet = await one(true);
    page.report('quiet ' + JSON.stringify(quiet));
    check(/3:00/.test(quiet.noon) && quiet.heard === 0, 'nothing before 3:00');
    check(quiet.finished && Math.abs(quiet.took - quiet.days) <= Math.max(1.5, quiet.days * 0.35), 'the estimate holds');
  },
  'bugs: a new roof works all day otherwise': async (page, check) => {
    const r = await run(`
      s.policy.autoRepair = false;
      T.until(() => s.minute > TIME.leave + 30);
      s.money.construction = 9e6;
      s.planSystem(s.ownWings()[0].id, 'roof');
      const days = s.aboutDraft().phases[0].days.school;
      s.startProject();
      const p = s.projects[0];
      const from = s.day;
      let noon = null;
      T.until(() => { if (s.minute > 11 * 60 && s.minute < 12 * 60 && s.activePhase(p) && s.activePhase(p).state === 'building') noon = s.whyNoWork(p) || 'works'; return !s.projects.includes(p) || !s.activePhase(p) || s.day >= YEAR.days; });
      return { days, took: s.day - from, noon };`)(page);
    page.report(JSON.stringify(r));
    check(r.noon === 'works' && Math.abs(r.took - r.days) <= 1.5, 'the crew works at noon, and the estimate holds');
  },

  'bugs: a blocked teacher tries again, and staff who can\'t get out stay': async (page, check) => {
    const r = await run(`
      const out = {};
      T.until(() => s.minute > PERIODS[6].start - 20);
      const t = teacher();
      const room = s.rooms[s.lessonOfTeacher(t.id, 6).room];
      const real = s.walkIntoRoom;
      s.walkIntoRoom = function (p, to, seats) { return p === t && to.id === room.id ? false : real.call(this, p, to, seats); };
      if (s.roomIdAt[s.tileIndex(t.tileX, t.tileY)] === room.id) { s.putOn(t, 40, 48); t.place = null; }
      T.until(() => s.minute > PERIODS[6].start + 5);
      const inside = () => s.roomIdAt[s.tileIndex(t.tileX, t.tileY)] === room.id;
      out.blocked = inside();
      s.walkIntoRoom = real;
      s.mapVersion++;   // (a wall went away)
      T.minutes(12);
      out.again = inside();
      // A fence all along the street.
      T.until(() => s.minute > PERIODS[7].start);
      const y = MAP_HEIGHT - 2;
      const row = Array.from({ length: MAP_WIDTH }, (_, x) => s.tileIndex(x, y));
      const old = row.map((i) => [i, { building: s.buildings[i] }]);
      s.applyChanges(row.filter((i) => !s.buildings[i]).map((i) => [i, { building: 'metalfence' }]));
      const here = s.staff.filter((p) => p.here).length;
      T.until(() => s.minute > 16 * 60 + 20);
      out.stay = [here, s.staff.filter((p) => p.here).length];
      out.text = [...new Set(s.staff.filter((p) => p.here && p.place === 'home').map((p) => s.doingText(p).split(',')[0]))];
      s.applyChanges(old);
      T.until(() => s.minute > 16 * 60 + 57);
      out.left = s.staff.filter((p) => p.here && (p.lost || p.path.length === 0)).length;   // (the custodian leaves last, and may still be walking)
      return out;`)(page);
    page.report(JSON.stringify(r));
    check(!r.blocked && r.again, 'the teacher comes when the way is free');
    check(r.stay[0] === r.stay[1] && r.text.length === 1 && /get out/.test(r.text[0]), 'nobody vanishes');
    check(r.left === 0, 'and they go home when the way is open');
  },

  'bugs: cheating again has a teacher, in class': async (page, check) => {
    const r = await run(`
      const out = { bad: [], started: 0, gone: 0 };
      const real = s.startProblem;
      const seen = [];
      s.startProblem = function (kind, given) { const p = real.call(this, kind, given); if (p) { seen.push([kind, p.text, s.minute, p.at]); } return p; };
      T.until(() => s.minute > PERIODS[1].start + 10);
      const kids = s.students.filter((x) => x.here).slice(0, 12);
      const lost = s.lessonsOf(kids[0]).find((l) => l.teacher).teacher;
      s.letGo(s.personById(lost));
      s.later = kids.map((k) => ({ kind: 'cheating', students: [k.id], days: 1 })).concat({ kind: 'parent', students: [kids[0].id], teacher: lost, days: 1 }, { kind: 'bullying', students: [kids[1].id, kids[2].id], days: 1 });
      T.until(() => s.minute > PERIODS[6].end - 5);
      out.left = s.later.length;
      out.kinds = seen.map((x) => x[0]);
      out.nobody = seen.filter((x) => /(blame|of|and) Nobody|Nobody wants|class of Nobody/.test(x[1]));
      out.early = seen.filter((x) => x[0] === 'cheating' && (x[2] < PERIODS[6].start || x[2] > PERIODS[6].end)).length;
      return out;`)(page);
    page.report(JSON.stringify(r));
    check(r.kinds.filter((k) => k === 'cheating').length > 5 && r.early === 0, 'in the middle of a lesson');
    check(r.kinds.includes('parent') && r.kinds.includes('bullying') && r.nobody.length === 0 && r.left === 0, 'and nobody is called Nobody');
  },

  'bugs: no second seat at lunch, the first hint and greeting': async (page, check) => {
    const r = await run(`
      const out = { trips: 0, seats: 0 };
      const real = s.goToToilet;
      const back = new Set();
      s.goToToilet = function (x) { const ok = real.call(this, x); if (ok && x.slot === 'lunch' && x.ate !== null) { out.trips++; back.add(x); } return ok; };
      const again = new Set();
      s.students.forEach((x) => { x.needToilet = true; });
      const chanceOf = TOILET.atLunch; TOILET.atLunch = 1;
      T.until(() => { back.forEach((x) => { if (x.slot === 'lunch' && x.seat && !x.errand) again.add(x.id); }); return s.minute > PERIODS[5].end + 5; });
      TOILET.atLunch = chanceOf;
      out.seats = again.size;
      out.ate = s.students.filter((x) => x.ate).length;
      const first = HINTS.find((h) => h.key === 'first');
      out.hint = [first.done(s)];
      const kid = s.students[0];
      kid.greeted = s.dayNumber();
      const action = STUDENT_ACTIONS[1];
      out.greet = [action.label(s, kid)];
      T.until(() => s.day === 2);
      out.hint.push(first.done(s));
      s.day = 1; s.year = 2;
      out.greet.push(action.label(s, kid)); out.hint.push(first.done(s));
      return out;`)(page);
    page.report(JSON.stringify(r));
    check(r.trips > 10 && r.seats === 0 && r.ate > 25, 'who has eaten leaves the seat to others');
    check(JSON.stringify(r.hint) === '[false,true,true]', 'the first-day hint is for the first day');
    check(r.greet[0] === 'Greeted today' && r.greet[1] === 'Greet', 'greeted today isn\'t greeted a year ago');
  },
};
