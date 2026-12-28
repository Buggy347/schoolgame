// A school day: the schedule, walking, on time, grades with reasons.
module.exports = {
  'schedule: nothing is double-booked': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      const clash = (key) => {
        const seen = new Set();
        return s.lessons.filter((l) => { if (!l[key]) return false; const k = [l.half, l.period, l[key]].join('|'); const twice = seen.has(k); seen.add(k); return twice; }).length;
      };
      return { lessons: s.lessons.length, teacher: clash('teacher'), room: clash('room'), group: clash('group'),
        noTeacher: s.lessons.filter((l) => !l.teacher).length, noRoom: s.lessons.filter((l) => !l.room).length,
        teachers: s.staff.filter((p) => p.role === 'teacher').length, staff: s.staff.length,
        load: s.staff.map((p) => s.loadOf(p.id, 0)) };
    });
    check(r.lessons === 32, 'lessons: ' + r.lessons);
    check(r.teacher + r.room + r.group === 0, 'double-booked: ' + JSON.stringify(r));
    check(r.noTeacher + r.noRoom === 0, 'lacking: ' + JSON.stringify(r));
    check(r.teachers >= 5 && r.teachers <= 9, 'teachers hired: ' + JSON.stringify(r));
  },
  'day: students are on time, eat and go home': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const out = { days: [] };
      for (let d = 0; d < 5; d++) {
        T.until(() => T.s.minute >= 903);
        const s = T.s;
        out.days.push(Object.assign({ ate: s.students.filter((x) => x.ate).length, trouble: s.studentTrouble(), byPeriod: [0, 1, 2, 3].map((p) => s.students.filter((x) => x.arrived[p] !== null && x.arrived[p] > PERIODS[p].start + 3).length) }, s.attendance));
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
    check(r.count === 160 || r.count > 150, 'courses: ' + r.count);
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
