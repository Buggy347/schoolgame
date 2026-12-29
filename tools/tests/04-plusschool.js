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
    await page.run(() => { T.ui.openWindow('plus', { tab: 'schedule', lesson: T.s.lessons.find((l) => l.half === 1 && SUBJECTS[l.subject].elective).id }); });
    await page.picture('plus-editor');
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
  'schedule editor: clashes are refused': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      const a = s.lessons.find((l) => l.half === 0 && l.period === 0);
      const b = s.lessons.find((l) => l !== a && l.half === 0 && l.period === 0);
      const wrongTeacher = s.staff.find((p) => p.role === 'teacher' && p.main !== a.subject && p.second !== a.subject);
      const out = { room: s.editLesson(a, { room: b.room }), wrong: s.editLesson(a, { teacher: wrongTeacher.id }), locked: a.locked };
      const free = Object.values(s.rooms).filter((r) => s.roomFits(r, a.subject));
      // Every swap that is allowed leaves nothing double-booked.
      let done = 0;
      for (const l of s.lessons) for (const p of ALL_PERIODS) if (s.editLesson(l, { period: p }) === '') done++;
      const twice = (key) => { const seen = new Set(); return s.lessons.some((l) => { const k = [l.half, l.period, l[key]].join('|'); if (seen.has(k)) return true; seen.add(k); return false; }); };
      out.done = done;
      out.lunches = s.groups.every((g) => [0, 1].every((h) => { const free = ALL_PERIODS.filter((p) => !s.lessonFor(g.name, p, h)); return free.length === 1 && LUNCH_PERIODS.includes(free[0]); }));
      out.clash = twice('teacher') || twice('room') || twice('group');
      s.autoSchedule([0]);
      out.kept = s.lessons.filter((l) => l.half === 0 && l.locked).length;
      out.count = s.lessons.length;
      return out;
    });
    check(r.room.includes('is in') && r.wrong.includes('can\'t teach') && !r.locked, 'refusals: ' + JSON.stringify(r));
    check(r.done > 0 && !r.clash && r.lunches, 'swaps: ' + JSON.stringify(r));
    check(r.kept > 0 && r.count === 32, 'locked lessons stay: ' + JSON.stringify(r));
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
