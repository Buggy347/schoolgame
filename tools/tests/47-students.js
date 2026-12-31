// Issues on real students, who prevents trouble, the right-click menu,
// visitors, and the assistant principal, secretary and guard.
module.exports = {
  'on students: the bubble goes with them, and the principal reaches them': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.rollProblems = () => {};
      s.callHelper = () => {};
      const out = { off: 0, steps: 0, moved: 0, should: 0, stuck: [], times: [], stay: [] };
      for (const kind of ['bullying', 'council', 'cheating', 'skipping', 'disrupting', 'bullying', 'council', 'skipping']) {
        // Just before the bell, so they walk to another class.
        const period = out.times.length % 6;
        T.until(() => s.phase === 'school' && s.minute > PERIODS[period].end - 6 && s.minute < PERIODS[period].end - 3);
        s.putOn(s.principal, 40, 48);
        s.principal.going = null;
        let p = null;
        for (let n = 0; n < 40 && !p; n++) p = s.startProblem(kind);
        if (!p) { out.times.push('no ' + kind); continue; }
        const student = s.personById(p.on);
        const from = p.at;
        // (Who has the next class in the same room stays. Who skips class walks when they like.)
        const [now, next] = [period, period + 1].map((k) => (s.lessonOf(student, k) || {}).room);
        const walks = kind !== 'skipping' && now !== next;
        T.minutes(9);
        if (p.at !== from) out.moved++;
        if (walks) { out.should++; if (p.at === from) out.stuck.push(kind); }
        s.respondTo(p, true);
        const start = s.minute;
        let n = 0;
        while (s.problems.includes(p) && n++ < 3000) {
          s.step(LONGEST_STEP);
          if (s.problems.includes(p)) {
            const b = s.bubbleAt(p);
            out.steps++;
            if (p.at !== s.tileIndex(student.tileX, student.tileY) && Math.hypot(student.x - s.tileCenter(s.tileX(p.at)), student.y - s.tileCenter(s.tileY(p.at))) > 40) out.off++;
            if (Math.abs(b.x - student.x) > 1) out.off++;
          }
          if (s.asking()) { out.met = Math.round(s.minute - start); T.answer(); }
        }
        out.times.push(kind + ' ' + Math.round(s.minute - start) + (n >= 3000 ? ' NEVER' : ''));
        s.problems.slice().forEach((o) => s.closeProblem(o));
      }
      // These stay where it happened.
      for (const kind of ['fight', 'argument', 'sick']) {
        T.until(() => s.minute > PERIODS[3].start && s.minute < PERIODS[3].start + 12);
        const p = s.startProblem(kind);
        if (!p) { out.stay.push('no ' + kind); continue; }
        const at = p.at;
        T.minutes(12);
        if (p.at !== at || p.students.some((id) => { const x = s.personById(id); return Math.hypot(x.tileX - s.tileX(at), x.tileY - s.tileY(at)) > 1.5; })) out.stay.push(kind + ' walked off');
        s.closeProblem(p);
        T.minutes(700);
      }
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.off === 0 && r.steps > 200, 'the bubble is always on the student');
    check(r.moved > 0 && r.stuck.length === 0, 'who has class elsewhere walks on: ' + r.stuck);
    check(!r.times.some((t) => /no |NEVER/.test(t)), 'all were reached: ' + r.times);
    check(r.stay.length === 0, r.stay.join());
  },
  'supervision: less trouble starts where it\'s green': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.callHelper = () => {};
      // A year's worth of chances at one moment, with weak and with strong teachers.
      const roll = s.rollProblems;
      const count = (management) => {
        s.staff.forEach((p) => { if (p.role === 'teacher') p.management = management; });
        s.troubleFor = null;
        let n = 0;
        for (let k = 0; k < 6000; k++) {
          roll.call(s, 400000);
          n += s.problems.filter((p) => PROBLEMS[p.kind].trouble && !['graffiti'].includes(p.kind)).length;
          s.problems.slice().forEach((p) => s.closeProblem(p));
          s.visitorsMorning();
        }
        const map = s.troubleMap();
        const rooms = s.lessonsIn ? s.roomsFor('classroom') : [];
        return { n: n, risk: Math.round(average(rooms.flatMap((x) => x.tiles).map((i) => map[i])) * 100) };
      };
      s.rollProblems = () => {};
      T.until(() => s.minute > PERIODS[1].start + 8);
      const out = { weak: count(15), strong: count(95) };
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.strong.risk < r.weak.risk * 0.75, 'the map is greener');
    check(r.strong.n < r.weak.n * 0.85, 'and less trouble starts: ' + JSON.stringify(r));
    await page.run(() => { T.s.setSpeed(0); T.s.questions = []; T.s.hintsSeen = HINTS.map((h) => h.key); T.look(39, 38, 1); T.s.pickOverlay('trouble'); });
    await page.wait(700);
    await page.picture('trouble');
  },
  'right-click: greet a student, address an issue': async (page, check) => {
    await page.run(() => {
      T.open();
      const s = T.s;
      s.rollProblems = () => {};
      s.callHelper = () => {};
      s.questions = [];
      s.hintsSeen = HINTS.map((h) => h.key);
      T.until(() => s.minute > PERIODS[0].start + 12);
      T.look(39, 36, 1);
      s.setSpeed(0);
      window.child = s.students.find((x) => x.here && x.seat && Math.abs(x.tileX - 39) < 9 && Math.abs(x.tileY - 32) < 6);
    });
    await page.wait(200);
    const spot = () => page.run(() => { const s = T.s; const c = s.cameras.main; return { x: (child.x - c.worldView.x) * s.viewZoom(), y: (child.y + 4 - c.worldView.y) * s.viewZoom() }; });
    const button = (text) => page.run((text) => { const b = T.ui.studentMenu.list.find((o) => o.text && o.text.startsWith(text)); if (!b) return null; const r = b.getBounds(); return { x: r.centerX, y: r.centerY }; }, text);
    let at = await spot();
    await page.click(at.x, at.y, 'right');
    await page.wait(150);
    check(await page.run('!!T.ui.studentMenu && T.ui.studentMenu.student === child && T.s.principal.path.length === 0'), 'the menu opens, the principal stays');
    check(await button('Address') === null, 'no issue, so nothing to address');
    await page.picture('student-menu');
    at = await button('Greet');
    await page.click(at.x, at.y);
    await page.wait(150);
    check(await page.run('T.s.principal.greeting === child.id && !T.ui.studentMenu'), 'the principal goes to say hello');
    const mood = await page.run(() => { const s = T.s; T.until(() => !s.principal.greeting, 0.2); return { greeted: child.greeted === s.day, memory: child.memories.some((m) => m.text.includes('hello')) }; });
    check(mood.greeted && mood.memory, 'and the student remembers it');
    // Once a day.
    await page.run(() => T.look(child.tileX, child.tileY + 3, 1));
    await page.wait(150);
    at = await spot();
    await page.click(at.x, at.y, 'right');
    await page.wait(150);
    check(await button('Greeted') !== null, 'once a day');
    await page.key('Escape', 'Escape', 27);
    await page.wait(100);
    check(await page.run('!T.ui.studentMenu && !T.ui.menuOpen'), 'Esc closes only the menu');
    // An issue.
    await page.run(() => { const s = T.s; s.putOn(s.principal, 40, 48); window.issue = s.startProblem('bullying', { at: s.tileIndex(child.tileX, child.tileY), students: [child.id, s.students.find((x) => x !== child && x.here).id] }); });
    await page.wait(150);
    at = await spot();
    await page.click(at.x, at.y + 6, 'right');
    await page.wait(150);
    await page.picture('student-menu-issue');
    at = await button('Address');
    check(!!at, 'Address Issue is there');
    await page.click(at.x, at.y);
    await page.wait(150);
    check(await page.run('T.s.isOnTheWay(issue)'), 'and sends the principal');
    // Right-click somewhere else still moves the principal.
    await page.run(() => { T.s.closeProblem(issue); T.look(40, 44, 1); });
    await page.wait(100);
    await page.click(500, 420, 'right');
    await page.wait(150);
    check(await page.run('T.s.principal.path.length > 0 && !T.s.principal.going && !T.ui.studentMenu'), 'elsewhere: just walk');
  },
  'offices: visitors, secretary, conference room, guard, assistant': async (page, check) => {
    const r = await page.run(() => {
      T.build();
      const s = T.s;
      s.canAfford = () => true;
      // Three more offices in the east.
      T.use('wing', 59, 28, 76, 39);
      T.use('wall', 59, 35, 75, 35);
      [64, 70].forEach((x) => T.use('wall', x, 29, x, 34));
      T.use('remove', 58, 36, 58, 38);
      T.use('door', 76, 37);
      [61, 67, 73].forEach((x) => T.use('door', x, 35));
      const uses = ['conference', 'security', 'assistantoffice'];
      uses.forEach((u, n) => T.room(61 + n * 6, 31, u));
      const lacks = uses.filter((u) => s.roomsFor(u).length === 0);
      const wanted = s.hiringNeeds().filter((n) => n.optional).map((n) => n.role).concat(s.staff.map((p) => p.role)).join();   // (the secretary is there already)
      ['guard', 'assistant'].forEach((role) => s.hire(s.applicants.find((a) => a.role === role)));
      if (!s.openSchool()) throw new Error('closed');
      s.rollProblems = () => {};
      const out = { lacks, wanted, atWork: ['secretary', 'guard', 'assistant'].filter((x) => s.hasRole(x)).length };
      // The guard walks the hallways.
      const guard = s.staff.find((p) => p.role === 'guard');
      const seen = new Set();
      let inHall = 0;
      T.until(() => s.minute > 480);
      for (let n = 0; n < 60; n++) { T.minutes(1); seen.add(guard.tileX + ',' + guard.tileY); const room = s.roomAt(guard.tileX, guard.tileY); inHall += room && !room.use ? 1 : 0; }
      out.guard = { spots: seen.size, inHall: inHall };
      // A parent walks in, sits in the conference room, and leaves.
      const p = s.startProblem('parent');
      const v = s.personById(p.on);
      out.gate = v.tileY === MAP_HEIGHT - 1;
      s.principal.path = [];
      T.until(() => v.path.length === 0, 0.2);
      out.where = s.roomAt(v.tileX, v.tileY) && s.roomAt(v.tileX, v.tileY).use;
      out.patience = p.total;
      const o = PROBLEMS.parent.options[0].effects;
      out.better = s.softened(p, o).town > o.town && s.softened(p, o).teacher > o.teacher;
      // The assistant: not at first, only after a while.
      const early = p.helper;
      s.respondTo(p, true);
      T.until(() => !s.problems.includes(p), 0.3);
      out.early = early;
      out.solved = s.counts.solved;
      T.until(() => s.visitors.length === 0, 0.3);
      // One the principal is on the way to, and one nobody takes.
      s.putOn(s.principal, 40, 48);
      const a = s.startProblem('council');
      let b = s.startProblem('council');
      const apart = () => { const [x, y] = [s.personById(a.on), s.personById(b.on)]; return s.roomIdAt[s.tileIndex(x.tileX, x.tileY)] !== s.roomIdAt[s.tileIndex(y.tileX, y.tileY)]; };
      while (!apart()) { s.closeProblem(b); b = s.startProblem('council'); }   // (not in the room where the principal will be)
      const both = [a.helper, b.helper];
      s.chooseOption(a, 2);
      a.work = 200;
      let when = null;
      const start = s.minute;
      T.until(() => { s.respondTo(a, true); if (b.helper && when === null) when = s.minute - start; return b.helper || s.minute - start > 90; }, 0.3);
      out.assistant = { atOnce: both.some((h) => h), when: when, who: b.helper && s.personById(b.helper).role, share: when / b.total, a: a.helper };
      T.until(() => !s.problems.includes(b), 0.3);
      out.taken = !s.counts.ignored;
      // A teacher who's upset waits in the conference room when they're free.
      T.until(() => s.day === 2 && s.minute > PERIODS[0].start + 10);
      const free = s.staff.find((x) => x.role === 'teacher' && x.here && !s.lessonOfTeacher(x.id, 0));
      if (free) { const u = s.startProblem('upset', { at: s.tileIndex(free.tileX, free.tileY), teacher: free.id }); const inRoom = () => (s.roomAt(free.tileX, free.tileY) || {}).use; for (let n = 0; n < 25 && inRoom() !== 'conference'; n++) T.minutes(1); out.upset = inRoom(); s.closeProblem(u); }
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.lacks.length === 0 && ['assistant', 'guard', 'secretary'].every((x) => r.wanted.includes(x)) && r.atWork === 3, 'the offices work, and their jobs are offered');
    check(r.guard.spots > 12 && r.guard.inHall > 50, 'the guard walks the hallways');
    check(r.gate && r.where === 'conference' && r.patience === 150 && r.better, 'the parent walks in and sits in the conference room');
    check(!r.early && r.solved >= 1, 'you talk to them');
    check(!r.assistant.atOnce && r.assistant.who === 'assistant' && r.assistant.share >= 0.25 && !r.assistant.a, 'the assistant takes only what you leave');
    check(r.upset === undefined || r.upset === 'conference', 'upset staff go there too: ' + r.upset);
    await page.run(() => { T.s.setSpeed(0); T.s.questions = []; T.s.hintsSeen = HINTS.map((h) => h.key); T.look(66, 35, 0.9); });
    await page.wait(300);
    await page.picture('offices');
  },
};
