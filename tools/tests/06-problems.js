// Problems: every kind starts, can be solved each way, and gets worse alone.
module.exports = {
  'problems: every kind, every answer': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.rollProblems = () => {};
      const out = { bad: [], solved: 0 };
      T.until(() => s.minute > 520);
      // A locker, a counselor's office... not needed: only what can start now.
      s.noiseIn = () => -4;   // (as if a crew works next door)
      for (const [kind, def] of Object.entries(PROBLEMS)) {
        const answers = def.size === 'big' ? def.options.length : 1;
        for (let n = 0; n < answers; n++) {
          T.until(() => s.phase === 'school' && s.minute > 500 && s.minute < 530);
          s.staff.forEach((p) => { p.busy = null; });
          s.callHelper = () => {};
          if (kind === 'lost') s.students.forEach((x) => { x.since = s.year; });
          const p = s.startProblem(kind, kind === 'locker' ? s.withStudents(1, { at: s.spotInHall() }) : undefined);
          if (!p) { out.bad.push(kind + ' didn\'t start'); continue; }
          s.sendPrincipal(s.tileX(p.at), s.tileY(p.at), true);
          const solved = s.counts.solved || 0;
          T.choose = (q, options) => (q.kind === 'problem' ? options[Math.min(n, options.length - 1)] : null);
          try { T.until(() => !s.problems.includes(p), 0.4); } catch (e) { out.bad.push(kind + ' ' + n + ' never ended'); }
          if ((s.counts.solved || 0) !== solved + 1) out.bad.push(kind + ' ' + n + ' wasn\'t solved');
          else out.solved++;
          if (s.students.some((x) => x.inProblem === p.id)) out.bad.push(kind + ' keeps students');
          T.until(() => s.minute < 480);
        }
      }
      return out;
    });
    check(r.bad.length === 0, r.bad.join('; '));
    check(r.solved >= 25, 'solved: ' + r.solved);
  },
  'problems: ignored ones get worse': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.rollProblems = () => {};
      T.until(() => s.minute > 665);
      const p = s.startProblem('argument');
      T.until(() => !s.problems.includes(p), 0.2);
      const fight = s.problems.map((x) => x.kind);
      T.until(() => s.problems.length === 0, 0.3);
      const out = { fight, ignored: s.counts.ignored, town: s.townMemories.length, record: s.students.filter((x) => x.record.length).length };
      return out;
    });
    check(r.fight.includes('fight') && r.ignored === 1 && r.record === 2, JSON.stringify(r));
  },
  'problems: autorespond handles most of a week': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      T.s.setAuto(true);
      T.days(10);
      return Object.assign({ approval: T.s.approval }, T.s.counts);
    });
    page.report(JSON.stringify(r));
    check(r.problems > 25 && r.problems < 110, 'problems in 10 days: ' + r.problems);
    check((r.ignored || 0) < r.problems * 0.3, 'ignored: ' + r.ignored);
  },
  'problems: the window and the list': async (page, check) => {
    await page.run(() => {
      T.open();
      T.s.questions = [];
      T.s.rollProblems = () => {};
      T.until(() => T.s.minute > 670);
      const p = T.s.startProblem('fight');
      T.s.startProblem('spill'); T.s.startProblem('reporter');
      T.s.sendPrincipal(T.s.tileX(p.at), T.s.tileY(p.at), true);
      T.look(39, 38, 1);
      T.s.setSpeed(2);
    });
    await page.wait(700);
    await page.picture('problem-map');
    await page.until('T.ui.window && T.ui.window.name === "question"');
    await page.picture('problem-window');
    const at = await page.run(() => { const c = T.ui.window.win.container; const b = c.list.find((o) => o.text === 'Detention'); return { x: c.x + b.x + 10, y: c.y + b.y + 8 }; });
    await page.click(at.x, at.y);
    await page.wait(200);
    check(await page.run('T.ui.window === null && T.s.problems[0].chosen === 1'), 'the click chose Detention');
  },
};
