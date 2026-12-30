// A school day: the schedule, walking, on time, grades with reasons.
module.exports = {
  'schedule: seven classes and a lunch for everyone': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      const out = { bad: T.checkSchedule(), lunches: {}, wrongRoom: 0, outside: 0, wandered: 0 };
      s.students.forEach((x) => { const p = s.lunchOf(x); out.lunches[p] = (out.lunches[p] || 0) + 1; });
      out.most = Math.max(...s.staff.map((p) => s.loadOf(p.id)));
      // One day: who uses which restroom, and where teachers are in class.
      s.rollProblems = () => {};
      const spots = {};
      out.standing = 0;
      let eating = 0;
      T.until(() => {
        for (const x of s.students) {
          const room = x.here && s.roomAt(x.tileX, x.tileY);
          if (room && x.errand === 'toilet' && x.path.length === 0 && !s.restroomsFor(x).includes(room)) out.wrongRoom++;
          if (x.here && x.slot === 'lunch' && x.seat) eating++;
          if (s.troubleOf(x)) out.standing++;
        }
        const n = s.periodNow();
        if (n >= 0 && s.minute > PERIODS[n].start + 1 && s.minute < PERIODS[n].end - 1) for (const t of s.staff) {
          const l = t.role === 'teacher' && s.lessonOfTeacher(t.id, n);
          if (!l) continue;
          if (s.roomIdAt[s.tileIndex(t.tileX, t.tileY)] !== l.room) out.outside++;
          (spots[t.id] = spots[t.id] || new Set()).add(t.tileX + ',' + t.tileY);
        }
        return s.minute > 910;
      });
      out.spots = Object.values(spots).map((x) => x.size);
      out.eating = eating;
      out.ate = s.students.filter((x) => x.ate).length;
      out.present = s.students.filter((x) => !x.absent).length;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.bad.length === 0, 'schedules: ' + r.bad.join('; '));
    check(Object.keys(r.lunches).length === 3, 'lunch in three periods: ' + JSON.stringify(r.lunches));
    check(r.most <= 6, 'no teacher has more than 6 classes: ' + r.most);
    check(r.wrongRoom === 0, 'wrong restroom: ' + r.wrongRoom);
    check(r.outside === 0, 'teachers stay in their room: ' + r.outside);
    check(r.spots.every((n) => n > 8), 'teachers walk around: ' + r.spots);
    check(r.ate > r.present * 0.9, 'they eat');
    check(r.standing === 0, 'nobody stands around without a seat: ' + r.standing);
  },
  'schedule: a suggestion with few teachers': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      return { lessons: s.lessons.length, noTeacher: s.lessons.filter((l) => !l.teacher).length, noRoom: s.lessons.filter((l) => !l.room).length,
        teachers: s.staff.filter((p) => p.role === 'teacher').length, staff: s.staff.length, running: Math.round(sumCauses(s.runningCosts())), approved: s.approved.running,
        load: s.staff.filter((p) => p.role === 'teacher').map((p) => p.main + ' ' + s.loadOf(p.id)) };
    });
    page.report(JSON.stringify(r));
    check(r.lessons === 28, 'lessons: ' + r.lessons);
    check(r.noTeacher + r.noRoom === 0, 'lacking: ' + JSON.stringify(r));
    check(r.teachers >= 6 && r.teachers <= 8, 'teachers hired: ' + JSON.stringify(r));
  },
  'schedule: big and odd schools, over and over': async (page, check) => {
    const r = await page.run(() => {
      T.build();
      const s = T.s;
      const out = [];
      const real = s.students;
      for (const [sizes, limit] of [[[13, 9, 10, 8], 24], [[44, 38, 33, 30], 24], [[48, 48, 24, 24], 24], [[25, 25, 25, 25], 20], [[33, 47, 16, 32], 16]]) {
        s.students = [];
        sizes.forEach((n, g) => { for (let k = 0; k < n; k++) s.makeStudent(9 + g); });
        s.classSize = limit;
        s.lessons = [];
        const teams = s.scheduleTeams([]);
        const rooms = teams.map((t, n) => ({ id: 1000 + n, use: 'classroom', seats: limit, zone: null }));
        const teachers = [];
        const need = {};
        teams.forEach((t) => t.subjects.forEach((x) => { need[x] = (need[x] || 0) + 1; }));
        Object.entries(need).forEach(([x, n]) => { for (let k = 0; k < Math.ceil(n / 5); k++) teachers.push({ id: teachers.length + 1, main: x, second: SECOND_SUBJECTS[x][0], skill: 60 }); });
        const t0 = performance.now();
        const m = planMaster(teams, teachers, rooms);
        const t1 = performance.now();
        s.lessons = m.lessons.map((l, n) => Object.assign(l, { id: n + 1 }));
        const missing = s.assignAll();
        const t2 = performance.now();
        // (These rooms and teachers aren't real: only the students' days count.)
        out.push({ sizes, limit, lessons: m.lessons.length, teachers: teachers.length, gaps: m.gaps, missing: missing.length, bad: T.checkSchedule(true).slice(0, 3), plan: Math.round(t1 - t0), assign: Math.round(t2 - t1) });
      }
      s.students = real;
      return out;
    });
    page.report(r.map((x) => JSON.stringify(x)).join('\n          '));
    check(r.every((x) => x.missing === 0 && x.bad.length === 0), 'everyone has a full day');
    check(r.every((x) => x.gaps <= 1), 'every class has a teacher and a room');
    check(r.every((x) => x.plan + x.assign < 1500), 'fast enough');
  },
  'day: students are on time, eat and go home': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const out = { days: [] };
      for (let d = 0; d < 5; d++) {
        T.until(() => T.s.minute >= 903);
        const s = T.s;
        out.days.push(Object.assign({ ate: s.students.filter((x) => x.ate).length, trouble: s.studentTrouble(), byPeriod: ALL_PERIODS.map((p) => s.students.filter((x) => x.arrived[p] !== null && x.arrived[p] > PERIODS[p].start + 3).length) }, s.attendance));
        T.until(() => T.s.minute >= 1010);
        out.days[d].stillHere = s.students.filter((x) => x.here).length;
        out.days[d].dirt = Math.round(Math.max(...Object.values(s.rooms).map((x) => x.dirt)));
        T.until(() => T.s.minute < 500);
      }
      return out;
    });
    const classes = r.days.reduce((a, d) => a + d.classes, 0);
    const late = r.days.reduce((a, d) => a + d.lateClasses, 0);
    check(late / classes < 0.05, 'late classes: ' + (100 * late / classes).toFixed(1) + '% ' + JSON.stringify(r.days));
    check(r.days.every((d) => d.stillHere === 0), 'everyone went home');
    check(r.days.every((d) => d.ate > d.present * 0.85), 'most ate: ' + JSON.stringify(r.days));
    check(r.days.every((d) => d.trouble.length === 0), 'no trouble: ' + JSON.stringify(r.days));
  },
  'day: grades add up to their reasons': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      T.days(5);
      const s = T.s;
      const all = s.students.flatMap((x) => Object.values(x.courses));
      return { count: all.length, wrong: all.filter((c) => Math.abs(clamp(sumCauses(c.causes), 0, 100) - c.target) > 0.01).length,
        average: average(all.map((c) => c.grade)), low: Math.min(...all.map((c) => c.grade)), high: Math.max(...all.map((c) => c.grade)), day: s.day, sample: all[0].causes };
    });
    check(r.count >= 270, 'courses: ' + r.count);
    check(r.wrong === 0, 'grades without the right reasons: ' + r.wrong);
    check(r.average > 66 && r.average < 82, 'average grade: ' + JSON.stringify(r));
  },
  'day: a picture of the hallway': async (page, check) => {
    await page.run(() => { T.open(); T.until(() => T.s.minute >= 565); T.look(39, 37, 0.8); });
    await page.wait(400);
    await page.picture('hallway');
    await page.run(() => { T.until(() => T.s.minute >= 620); });
    await page.wait(1200);
    await page.picture('classes');
    check(true);
  },
};
