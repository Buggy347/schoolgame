// Problems: every kind starts, can be solved each way, and gets worse alone.
module.exports = {
  'incidents: a click sends the principal, into the right room': async (page, check) => {
    // Every tile of every room and the hallway: the principal always ends up
    // on the same side of the wall.
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.rollProblems = () => {};
      s.questions = [];
      const out = { bad: [], tried: 0 };
      T.until(() => s.minute > 560);
      for (const room of Object.values(s.rooms)) for (const i of room.tiles.filter((t, n) => n % 5 === 0 && s.isWalkable(s.tileX(t), s.tileY(t)))) {
        s.putOn(s.principal, 40, 48); s.principal.path = [];
        const p = { id: 9999, kind: 'spill', at: i };
        out.tried++;
        if (!s.respondTo(p, true)) { out.bad.push('no way to ' + i); continue; }
        const end = s.principal.path[s.principal.path.length - 1];
        if (end && s.roomIdAt[s.tileIndex(end.x, end.y)] !== room.id) out.bad.push(s.roomName(room) + ' from the outside');
      }
      // One for real, with the mouse: next to a wall.
      s.putOn(s.principal, 40, 48); s.principal.path = [];
      s.callHelper = () => {};
      window.spill = s.startProblem('spill', { at: s.tileIndex(35, 34) });
      T.ui.closeWindow(true);
      T.look(39, 36, 0.8);
      s.setSpeed(0);
      return out;
    });
    check(r.tried > 50 && r.bad.length === 0, r.tried + ' tried: ' + r.bad.slice(0, 4).join('; '));
    await page.wait(200);
    const spot = () => page.run(() => { const s = T.s; const b = s.bubbleAt(spill); const c = s.cameras.main; return { x: (b.x - c.worldView.x) * s.viewZoom(), y: (b.y - c.worldView.y) * s.viewZoom() }; });
    let at = await spot();
    await page.picture('incident');
    await page.click(at.x, at.y);
    await page.wait(150);
    check(await page.run('T.s.isOnTheWay(spill)'), 'a click on the icon sends the principal');
    await page.picture('incident-hover');
    await page.run(() => T.until(() => !T.s.problems.includes(spill), 0.2));
    check(await page.run('T.s.counts.solved') === 1, 'and it is dealt with');
    // The line in the list does the same.
    await page.run(() => { window.spill = T.s.startProblem('spill', { at: T.s.tileIndex(51, 34) }); T.ui.sideOld = true; });
    await page.wait(200);
    at = await page.run(() => { const l = T.ui.sideTexts.find((t) => t.text.includes('Spill')); const b = l.getBounds(); return { x: b.centerX, y: b.centerY }; });
    await page.click(at.x, at.y);
    await page.wait(150);
    check(await page.run('T.s.isOnTheWay(spill)'), 'a click on the line sends the principal');
  },
  'incidents: less trouble where the principal stands': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.rollProblems = () => {};
      T.until(() => s.minute > 505 && s.minute < 530);
      const lesson = s.lessons.find((l) => l.period === 0);
      const room = s.rooms[lesson.room];
      const share = () => { let n = 0; for (let k = 0; k < 4000; k++) { const f = s.withClassStudent(true); if (f && s.roomIdAt[f.at] === room.id && s.troubleStarts(f.at)) n++; } return n / 4000; };
      s.personById(lesson.teacher).management = 30;
      s.putOn(s.principal, 40, 48);
      const away = share();
      s.putOn(s.principal, room.middle.x, room.middle.y);
      return { away, there: share() };
    });
    page.report(JSON.stringify(r));
    check(r.there < r.away * 0.5 && r.away > 0.05, 'much less trouble: ' + JSON.stringify(r));
  },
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
          s.respondTo(p, true);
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
      let p = null;
      T.until(() => (p = s.startProblem('argument')));   // (as soon as two students are close together)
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
      T.s.startProblem('spill', { at: T.s.tileIndex(36, 37) }); T.s.startProblem('graffiti', { at: T.s.tileIndex(42, 36) }); T.s.startProblem('reporter');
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
