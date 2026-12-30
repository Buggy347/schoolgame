// PlusSchool: every tab opens, and shows what's true.
module.exports = {
  'plusschool: every tab draws': async (page, check) => {
    await page.run(() => { T.open(); T.days(12); T.until(() => T.s.minute > 560); T.s.setSpeed(0); });
    for (const tab of ['home', 'students', 'staff', 'schedule', 'scores']) {
      await page.run((tab) => T.ui.openWindow('plus', { tab }), tab);
      await page.picture('plus-' + tab);
      const cut = await page.run(() => T.ui.window.win.container.list.filter((o) => o.text && (o.x + o.width * (1 - o.originX) > T.ui.window.page.width + 1 || o.y + o.height > T.ui.window.page.height + 1)).map((o) => o.text));
      check(cut.length === 0, tab + ' has texts outside the window: ' + JSON.stringify(cut));
    }
    await page.run(() => T.ui.openWindow('plus', { tab: 'students', person: T.s.students[3].id }));
    await page.picture('plus-student');
    await page.run(() => T.ui.openWindow('plus', { tab: 'staff', person: T.s.staff[0].id }));
    await page.picture('plus-teacher');
    await page.run(() => T.ui.openWindow('plus', { tab: 'staff', list: 'applicants' }));
    await page.picture('plus-applicants');
    await page.run(() => { T.ui.openWindow('plus', { tab: 'schedule', lesson: T.s.lessons.find((l) => SUBJECTS[l.subject].elective).id }); });
    await page.picture('plus-editor');
    await page.run(() => { const t = T.s.staff.find((p) => p.role === 'teacher'); T.ui.openWindow('plus', { tab: 'schedule', spot: { teacher: t.id, period: ALL_PERIODS.find((p) => !T.s.lessonOfTeacher(t.id, p)) } }); });
    await page.picture('plus-spot');
    await page.run(() => T.ui.openWindow('plus', { tab: 'students', person: T.s.students[3].id, slot: 4 }));
    await page.picture('plus-student-slot');
    for (const tab of ['now', 'next', 'votes', 'days']) {
      await page.run((tab) => T.ui.openWindow('budget', { tab }), tab);
      await page.picture('budget-' + tab);
    }
    for (const group of ['students', 'staff', 'town']) {
      await page.run((group) => T.ui.openWindow('approval', { group }), group);
      await page.picture('approval-' + group);
    }
    check(true);
  },
  'schedule editor: clashes are refused, own choices stay': async (page, check) => {
    const r = await page.run(() => {
      T.build();
      const s = T.s;
      const out = { bad: [] };
      const a = s.lessons.find((l) => s.lessons.some((o) => o !== l && o.period === l.period && o.room !== l.room));
      const b = s.lessons.find((l) => l !== a && l.period === a.period && l.room !== a.room);
      const wrongTeacher = s.staff.find((p) => p.role === 'teacher' && p.main !== a.subject && p.second !== a.subject);
      Object.assign(out, { room: s.editLesson(a, { room: b.room }), wrong: s.editLesson(a, { teacher: wrongTeacher.id }), locked: a.locked });
      // Every move that is allowed leaves nothing double-booked.
      let done = 0;
      for (const l of s.lessons) for (const p of ALL_PERIODS) if (p !== l.period && s.editLesson(l, { period: p }) === '') { done++; if (done % 9 === 0) s.assignStudentsNow(); }
      out.done = done;
      out.clash = T.checkSchedule(true).filter((x) => !x.startsWith('student'));
      out.dropped = s.students.some((x) => s.lessonsOf(x).length < 7);
      // By hand from nothing: a few classes, then a suggestion that keeps them.
      s.clearMaster();
      out.empty = s.lessons.length === 0 && s.students.every((x) => !x.schedule) && !s.canOpen();
      const math = s.staff.find((p) => p.main);
      const Math_ = math.main;
      const mine = [s.addLesson(9, Math_, 0, math.id), s.addLesson(10, Math_, 6, math.id)];
      out.twice = s.addLesson(11, Math_, 0, math.id);
      s.suggestMaster();
      out.kept = mine.every((m) => s.lessons.some((l) => l.grade === m.grade && l.subject === Math_ && l.period === m.period && l.teacher === math.id && l.locked));
      out.count = s.lessons.length;
      s.assignStudentsNow();
      out.after = T.checkSchedule();
      // One student: another period for lunch, and it stays.
      const x = s.students[0];
      const lunch = LUNCH_PERIODS.find((p) => p !== s.lunchOf(x));
      out.lunch = s.changeSchedule(x, lunch, 'lunch');
      out.noLunch = s.changeSchedule(x, 0, 'lunch');
      const pick = s.lessonsOf(x).find((l) => !LUNCH_PERIODS.includes(l.period));
      out.pick = s.changeSchedule(x, pick.period, pick);
      const has = () => s.lunchOf(x) === lunch && s.lessonOf(x, pick.period) === pick;
      out.has = [has()];
      s.assignStudentsNow();
      out.has.push(has());
      out.end = T.checkSchedule();
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.room.includes('is in') && r.wrong.includes('can\'t teach') && !r.locked, 'refusals');
    check(r.done > 0 && r.clash.length === 0 && r.dropped, 'moves: ' + r.clash);
    check(r.empty && typeof r.twice === 'string', 'clearing it, and twice at the same time');
    check(r.kept && r.count === 28, 'what the player placed stays');
    check(r.after.length === 0 && r.end.length <= 1, 'full days: ' + r.after + r.end);   // (a lunch at another time can cost that one student a class)
    check(r.noLunch.includes('Lunch is in') && r.pick === '' && r.has.every((h) => h), 'one student\'s picks stay');
  },
  'plusschool: with the mouse and keyboard': async (page, check) => {
    await page.run(() => { T.open(); T.s.questions = []; T.ui.closeWindow(true); T.minutes(80); T.s.questions = []; });
    await page.wait(300);
    await page.key('p', 'KeyP', 80);
    check(await page.run('T.ui.window && T.ui.window.name') === 'plus', 'P opens PlusSchool');
    const spot = (text) => page.run((text) => { const o = T.ui.window.win.container.list.find((o) => o.text && o.text.startsWith(text)); const c = T.ui.window.win.container; return { x: c.x + o.x + 8, y: c.y + o.y + 8 }; }, text);
    let at = await spot('Students');
    await page.click(at.x, at.y);
    await page.wait(150);
    at = await spot('Search a name');
    await page.click(at.x, at.y).catch(() => {});
    await page.wait(150);
    const name = await page.run('T.s.students[7].last');
    for (const ch of name.replace(/[^A-Za-z]/g, '').slice(0, 5)) await page.key(ch, 'Key' + ch.toUpperCase(), ch.toUpperCase().charCodeAt(0));
    await page.wait(150);
    check((await page.run('T.ui.window.args.search')) === name.replace(/[^A-Za-z]/g, '').slice(0, 5), 'typing searches');
    await page.picture('plus-search');
    await page.key('Escape', 'Escape', 27);
    await page.key('Escape', 'Escape', 27);
    await page.wait(100);
    check(await page.run('T.ui.window') === null, 'Esc closes it');
  },
};
