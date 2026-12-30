// What a real school does: failing students repeat, the sick and the suspended
// go home, detention, families who move, sick staff and substitutes, breaks,
// summer cleaning, and what a school needs to open.
module.exports = {
  async 'real life: failing students repeat the year, seniors too'(page, check) {
    const r = await page.run(() => {
      const s = T.s;
      T.open();
      T.until(() => s.day === 20 && s.minute > 1000);
      const old = s.averageOf;
      const failing = [9, 10, 12].map((g) => s.students.find((x) => x.grade === g).id);
      s.averageOf = (x) => (failing.includes(x.id) ? 40 : 80);
      const expected = s.studentsNextYear();
      const seniors = s.students.filter((x) => x.grade === 12).length;
      T.until(() => s.phase === 'summer');
      s.averageOf = old;
      const text = QUESTIONS.summer.text(s);
      return { grades: failing.map((id) => s.personById(id) && s.personById(id).grade), expected, now: s.students.length, inSummer: s.studentsNextYear(), graduated: s.yearResults.graduated, seniors,
        repeats: s.yearResults.repeats, text, record: s.personById(failing[2]).record[0].text, past: s.personById(failing[0]).past[0].repeats };
    });
    page.report(JSON.stringify(r));
    check(r.grades.join() === '9,10,12' && r.repeats === 3 && r.graduated === r.seniors - 1, 'three repeat, one of them a senior');
    check(r.expected === r.now && r.inSummer === r.now, 'and the budget counted on them: ' + r.expected + ' / ' + r.now);
    check(/repeat the year/.test(r.text) && /Repeats/.test(r.record) && r.past, 'you can read it');
  },

  async 'real life: the sick and the suspended go home with a parent'(page, check) {
    const r = await page.run(() => {
      const s = T.s;
      T.open();
      s.rollProblems = () => {};
      s.staff.filter((p) => p.role === 'nurse').forEach((p) => s.leaveStaff(p));   // (later)
      T.until(() => s.day === 1 && s.minute > PERIODS[1].start + 10);
      const out = {};
      const see = (ids) => { const seen = new Set(); T.until(() => { ids.forEach((id) => { const x = s.personById(id); if (x.here) seen.add(String(x.slot) + (s.roomAt(x.tileX, x.tileY) ? '@' + s.roomAt(x.tileX, x.tileY).use : '')); }); s.visitors.forEach((v) => seen.add('visitor ' + v.visitor)); return ids.every((id) => !s.personById(id).here); }, 0.3); return [...seen]; };
      const f = s.startProblem('fight');
      s.closeProblem(f);
      s.applyEffects(PROBLEMS.fight.options[2].effects, f);
      const start = s.minute;
      out.suspended = see(f.students);
      out.took = s.minute - start;
      T.minutes(60);
      out.back = f.students.some((id) => s.personById(id).here);
      out.doing = s.doingText(s.personById(f.students[0]));
      const k = s.startProblem('sick');
      s.solveProblem(k, 'you');
      out.sick = see(k.students);
      out.gone = s.visitors.length;
      T.until(() => s.day === 2 && s.minute > PERIODS[0].start + 5);
      out.tomorrow = f.students.map((id) => s.personById(id).absent);
      T.until(() => s.day === 4 && s.minute > PERIODS[0].start + 5);
      out.after = f.students.map((id) => s.personById(id).absent !== 'suspended');
      // With a nurse, some rest and go back to class.
      const nurse = s.makeApplicant('nurse');
      s.hire(nurse);
      T.until(() => s.day === 5 && s.minute > PERIODS[1].start + 5);
      out.nurse = { here: nurse.here, back: 0, home: 0 };
      const ids = [];
      for (let n = 0; n < 12; n++) { const q = s.startProblem('sick'); if (q) { ids.push(q.students[0]); s.solveProblem(q, 'you'); } }
      T.minutes(30);
      out.nurse.cots = ids.filter((id) => { const x = s.personById(id); const room = x.here && s.roomAt(x.tileX, x.tileY); return room && room.use === 'nurse'; }).length;
      T.minutes(120);
      ids.forEach((id) => { const x = s.personById(id); if (x.wentHome) out.nurse.home++; else if (x.here && !x.sentHome) out.nurse.back++; });
      out.nurse.all = ids.length;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.suspended.every((x) => /waiting|home|null|visitor/.test(x)) && r.suspended.includes('visitor pickup') && r.suspended.some((x) => /office/.test(x)), 'the suspended wait in an office and leave: ' + r.suspended);
    check(!r.back && r.doing === 'Suspended' && r.took < 100, 'and don\'t come back that day');
    check(r.tomorrow.every((a) => a === 'suspended') && r.after.every((a) => a), 'their days start tomorrow');
    check(r.sick.some((x) => /waiting@nurse/.test(x)) && r.sick.includes('visitor pickup') && !r.sick.some((x) => /^\d/.test(x)), 'the sick lie down and go home: ' + r.sick);
    check(r.nurse.here && r.nurse.back > 0 && r.nurse.home > 0 && r.nurse.back + r.nurse.home === r.nurse.all && r.nurse.cots > 1, 'with a nurse some get better');
  },

  async 'real life: detention, with a teacher, until four'(page, check) {
    const r = await page.run(() => {
      const s = T.s;
      T.open();
      s.rollProblems = () => {};
      T.until(() => s.minute > PERIODS[3].start + 5);
      const f = s.startProblem('fight') || s.startProblem('bullying');
      s.closeProblem(f);
      s.applyEffects(PROBLEMS.fight.options[1].effects, f);
      const b = s.startProblem('bullying');
      s.closeProblem(b);
      s.applyEffects(PROBLEMS.bullying.options[1].effects, b);
      const bully = b.students.map((id) => s.personById(id).detention || 0);
      T.until(() => s.minute > 15.6 * 60);
      const room = s.rooms[s.detention.room];
      const inRoom = (p) => p.here && s.roomAt(p.tileX, p.tileY) === room;
      const out = { bully, f: f.students, b: b.students, room: room.use, students: f.students.map((id) => inRoom(s.personById(id))), teacher: inRoom(s.personById(s.detention.teacher)),
        others: s.students.filter((x) => x.here).length, doing: s.doingText(s.personById(f.students[0])) };
      T.until(() => s.minute > 16.5 * 60);
      out.home = [...f.students, s.detention.teacher].map((id) => s.personById(id).here);
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.students.every((x) => x) && r.teacher && r.room === 'classroom' && /Detention/.test(r.doing), 'they sit there with a teacher');
    check(r.others <= 4 && r.home.every((x) => !x), 'only they, and all go home');
    check(r.f.includes(r.b[1]) || r.bully[1] === 0, 'only the bully gets it, not the other one');
  },

  async 'real life: every family that moves is announced'(page, check) {
    const r = await page.run(() => {
      const s = T.s;
      T.open();
      const out = { gone: 0, came: 0, silent: [], late: 0 };
      const old = MOVING.leaves; const come = MOVING.arrives;
      MOVING.leaves = 1.5; MOVING.arrives = 1.5;
      let before = new Map(s.students.map((x) => [x.id, s.nameOf(x)]));
      const said = [];
      const add = s.addNews;
      s.addNews = function (text, ...more) { said.push([s.day, text]); return add.call(s, text, ...more); };
      while (s.day < 20) {
        const day = s.day;
        T.until(() => s.day !== day);
        const now = new Map(s.students.map((x) => [x.id, s.nameOf(x)]));
        for (const [id, name] of before) if (!now.has(id)) { out.gone++; if (day >= 18) out.late++; if (!said.some(([d, t]) => t.includes(name) && /will leave|thinking/.test(t) && d <= day - 2)) out.silent.push(name); }
        for (const [id, name] of now) if (!before.has(id)) { out.came++; if (day >= 18) out.late++; if (!said.some(([d, t]) => t.includes(name) && /New tomorrow/.test(t) && d === day)) out.silent.push(name); }
        before = now;
      }
      out.full = s.fullSchedules() + '/' + s.students.length;
      out.wrong = T.checkSchedule(true).filter((t) => !/^student \d+:/.test(t));
      // An unhappy one stays when it gets better, and leaves when it doesn't.
      MOVING.leaves = old; MOVING.arrives = come;
      T.until(() => s.phase === 'summer'); while (s.asking()) T.answer();
      T.until(() => s.phase === 'school' && s.day === 2);
      const [a, b] = s.students;
      MOVING.leaves = 0; MOVING.arrives = 0;
      s.moves = [a, b].map((x) => ({ student: x.id, day: s.day + 3, why: 'They weren\'t happy here', sure: false }));
      out.line = SIDE_SOURCES.flatMap((f) => f(s, T.ui)).filter((l) => /may leave/.test(l.text)).length;
      const last = s.day + 3;
      T.until(() => { a.mood = 60; b.mood = 20; return s.day > last; });
      out.stays = !!s.personById(a.id); out.leaves = !s.personById(b.id);
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.gone > 15 && r.came > 15 && r.silent.length === 0, 'all were announced in time');
    check(r.late === 0, 'nobody moves in the last days');
    check(r.wrong.length === 0, 'the schedule still holds: ' + r.wrong.slice(0, 3));
    check(r.line === 2 && r.stays && r.leaves, 'you can change their mind');
  },

  async 'real life: sick staff, substitutes, and starting tomorrow'(page, check) {
    const r = await page.run(() => {
      const s = T.s;
      T.open();
      s.rollProblems = () => {};
      const out = { sick: 0, days: 0 };
      const day = (off) => {
        const t = s.staff.find((p) => p.role === 'teacher' && s.lessonOfTeacher(p.id, 1));
        const c = s.staff.find((p) => p.role === 'cook');
        t.off = c.off = 2;
        const d = s.day;
        T.until(() => s.day > d);
        const spent = s.money.running;
        T.until(() => s.minute > PERIODS[1].end + 1);
        const l = s.lessonOfTeacher(t.id, 1);
        const student = s.studentsIn(l).find((x) => x.here && !x.sentHome && x.arrived[1] !== null);
        const causes = student.courses[l.subject].causes.map((x) => x.text).filter((x) => /eacher|Subst/.test(x));
        T.until(() => s.minute > PERIODS[5].end + 5);
        return { subs: s.subs.length, causes, ate: s.students.filter((x) => x.ate).length, here: t.here, counted: s.counts.subs || 0 };
      };
      out.with = day();
      s.policy.subs = false;
      out.without = day();
      s.policy.subs = true;
      const n = s.makeApplicant('custodian');
      s.hire(n);
      T.minutes(60);
      out.today = [n.here, s.doingText(n)];
      T.until(() => s.day === 4 && s.minute > 500);
      out.tomorrow = n.here || !!n.sick;   // (one in forty is sick)
      s.staff.forEach((p) => { p.off = 0; });
      for (let k = 0; k < 400; k++) { s.staff.forEach((p) => { p.off = 0; }); s.absencesMorning(); out.days += s.staff.length; out.sick += s.staff.filter((p) => p.sick).length; }
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.with.subs >= 2 && r.with.causes.some((c) => /^Substitute/.test(c)) && r.with.ate > 25 && !r.with.here, 'a substitute teaches, and one cooks');
    check(r.without.subs === 0 && r.without.causes.includes('No teacher') && r.without.ate === 0, 'without them the class sits alone, and there\'s no lunch');
    check(!r.today[0] && r.today[1] === 'Starts tomorrow' && r.tomorrow, 'new staff start tomorrow');
    check(Math.abs(r.sick / r.days - 0.025) < 0.008, 'about one day in forty: ' + (r.sick / r.days).toFixed(3));
  },

  async 'real life: the staff eats and finds a restroom, and no class waits'(page, check) {
    const r = await page.run(() => {
      const s = T.s;
      T.open();
      s.rollProblems = () => {};
      T.until(() => s.day === 2 && s.minute > TIME.arrive);
      const wc = {}; const eat = {}; const seen = {}; let late = 0; let classes = 0;
      let last = -1;
      T.until(() => {
        for (const p of s.workers()) {
          if (p.rest && p.rest.until !== null) { (p.rest.kind === 'toilet' ? wc : eat)[p.id] = (s.rooms[p.rest.room] || { use: 'own place' }).use; }
          if (p.here) seen[p.id] = p.role;
        }
        const n = PERIODS.findIndex((p) => s.minute >= p.start + 5 && s.minute < p.start + 6);
        if (n >= 0 && n !== last) { last = n; for (const l of s.lessons.filter((x) => x.period === n)) { classes++; const t = s.teacherOf(l); if (t && !s.teacherInClass(l, s.rooms[l.room])) late++; } }
        return s.minute > 900;
      });
      const all = Object.keys(seen);
      return { seen, wc, eat, late, classes, noWc: all.filter((id) => !wc[id]).map((id) => seen[id]), noFood: all.filter((id) => !eat[id]).map((id) => seen[id]), noBreak: s.staff.filter((p) => s.noLunchBreak(p)).length };
    });
    page.report(JSON.stringify(r));
    check(r.noWc.length === 0 && Object.values(r.wc).every((u) => u === 'staffrestroom'), 'everyone finds the staff restroom: not ' + r.noWc);
    check(r.noFood.length <= r.noBreak, 'everyone has lunch: not ' + r.noFood);
    check(r.late === 0, r.late + ' of ' + r.classes + ' classes wait for their teacher');
  },

  async 'real life: custodians clean in summer'(page, check) {
    const r = await page.run(() => {
      const s = T.s;
      const play = (custodian) => {
        T.until(() => s.day === 20 && s.minute > 1010);
        if (!custodian) s.staff.filter((p) => p.role === 'custodian').forEach((p) => s.leaveStaff(p));
        Object.values(s.rooms).filter((x) => x.use === 'classroom').forEach((x) => s.addDirt(x, 60, 'mud'));
        s.bins().forEach((i) => { s.binFill[i] = 18; });
        const count = () => Object.keys(s.litter).length + Object.values(s.binFill).filter((n) => n >= 18).length;
        T.until(() => s.phase === 'summer');
        while (s.asking()) T.answer();
        const before = count();
        const year = s.year;
        if (custodian && !s.staff.some((p) => p.role === 'custodian')) { const c = s.makeApplicant('custodian'); s.hire(c); }
        while (s.year === year) { s.finishSummer(); while (s.asking()) T.answer(); }
        return [before, count()];
      };
      T.open();
      return { with: play(true), without: play(false) };
    });
    page.report(JSON.stringify(r));
    check(r.with[0] > 40 && r.with[1] <= 2, 'all clean on the first day');
    check(r.without[0] > 40 && r.without[1] >= r.without[0] - 2, 'without a custodian it stays');
  },

  async 'real life: kitchen, staff restroom and fire exits before you can open'(page, check) {
    const r = await page.run(() => {
      const s = T.s;
      T.build();
      const fails = () => s.openingChecklist().filter((c) => !c.ok).map((c) => c.text);
      const out = { example: fails(), left: s.money.construction, unreachable: Object.values(s.rooms).filter((q) => !s.canReachRoom(q)).length };
      const without = (use) => { const room = Object.values(s.rooms).find((q) => q.use === use); s.setRoomUse(room, null); const f = fails(); s.undo(); return f; };
      out.kitchen = without('kitchen');
      out.wc = without('staffrestroom');
      T.use('remove', 23, 37); T.use('wall', 23, 37); T.use('remove', 58, 37); T.use('wall', 58, 37);
      out.exits = fails();
      T.use('remove', 23, 37); T.use('door', 23, 37);
      out.fixed = fails();
      T.use('portable', 14, 50);
      out.portable = fails();
      // A bad old school: it opened without a kitchen.
      s.openSchool();
      T.until(() => s.minute > PERIODS[5].end + 5);
      out.ate = s.students.filter((x) => x.ate).length;
      s.setRoomUse(Object.values(s.rooms).find((q) => q.use === 'kitchen'), null);
      const kitchen = Object.values(s.rooms).find((q) => q.use === 'kitchen');
      if (kitchen) { s.brokenRooms[kitchen.id] = true; }
      out.meals = s.mealsLeft();
      out.why = (() => { const x = s.students.find((o) => o.here); s.finishMeal(x, true); return x.noLunch; })();
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.example.length === 0 && r.unreachable === 0 && r.left > 0, 'the example school can open');
    check(r.kitchen.length === 1 && /Kitchen/.test(r.kitchen[0]) && r.wc.length === 1 && /taff/.test(r.wc[0]), 'not without a kitchen or a staff restroom');
    check(r.exits.length === 1 && /exits/.test(r.exits[0]) && r.fixed.length === 0 && r.portable.length === 0, 'two exits, one for a portable');
    check(r.ate > 25 && r.meals === 0 && /kitchen/.test(r.why), 'no kitchen, no lunch');
  },
};
