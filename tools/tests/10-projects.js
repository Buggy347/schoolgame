// Projects: plans, crews, temporary walls, phases, renovation prices, wear, surprises.
const setup = `
  T.open();
  T.s.rollProblems = () => {};
  T.s.setAuto(true);
  while (T.s.asking()) T.answer();
  // Can students walk into any closed work area while heavy work goes on?
  T.watch = () => {
    const s = T.s, bad = [];
    const old = s.finishJob;
    s.finishJob = function (project, phase, step, job) {
      if (this.phase === 'school' && phase.heavy && step.key !== 'temp' && step.key !== 'untemp') {
        const gaps = this.findGaps(new Set(phase.area), []);
        if (gaps.length || this.schoolPeopleIn(phase.area)) bad.push(step.key + ' gaps ' + gaps.length + ' people ' + this.schoolPeopleIn(phase.area) + ' at ' + clockText(this.minute));
      }
      return old.call(this, project, phase, step, job);
    };
    return bad;
  };
`;
module.exports = {
  'projects: a lab from a classroom, during the year': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      const bad = T.watch();
      const room = s.roomAt(27, 31);
      s.setRoomUse(room, 'lab');
      const planned = s.plannedRoomAt(s.tileIndex(27, 31));
      s.placeChanges(s.furnishChanges(planned, 'lab'), {});
      const facts = s.aboutDraft();
      const p = facts.phases[0];
      const out = { price: p.price, total: facts.total, days: p.days, why: s.whyNotStart(), moves: p.effects.moves.map((m) => courseName(m.lesson) + ' ' + (m.to ? s.roomName(m.to) : 'none')), closed: p.effects.rooms.length };
      const money = s.money.construction;
      const project = s.startProject();
      out.paid = money - s.money.construction;
      out.name = project && project.name;
      const start = s.day;
      T.until(() => s.projects.length === 0, 15);
      out.took = s.day - start;
      out.room = s.roomName(s.roomAt(27, 31)) + ' ' + s.roomAt(27, 31).works + ' closed ' + s.isRoomClosed(s.roomAt(27, 31));
      out.temps = s.buildings.filter((b) => b === 'tempwall').length;
      T.days(1);
      out.crew = s.crew.length;
      out.homeless = s.lessons.filter((l) => !l.room).length;
      out.bad = bad;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.why === '', 'can start: ' + r.why);
    check(r.paid === r.total && r.total <= Math.ceil(r.price.asNew * 0.25) + 1, 'at most a quarter of new');
    check(r.room === 'Science lab 1 true closed false', r.room);
    check(r.bad.length === 0, r.bad.slice(0, 3).join('; '));
    check(r.temps === 0 && r.crew === 0, 'everything tidied up');
    check(r.days.school > 0.3 && r.took <= 5, 'took ' + r.took + ' days');
  },
  'projects: an addition is closed off with fences and temporary walls': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      const bad = T.watch();
      s.money.construction = 900000;
      // Two classrooms above the building, and a hallway through to it.
      T.use('wing', 23, 20, 40, 28);
      T.use('wall', 31, 21, 31, 27);
      T.use('door', 31, 24);
      T.use('window', 25, 20); T.use('window', 36, 20);
      const west = T.room(26, 24, 'classroom');
      const before = { why: s.whyNotStart(), gaps: s.aboutDraft().gaps };
      s.addTempWalls();
      const after = { why: s.whyNotStart(), gaps: s.aboutDraft().gaps, temps: s.draft.phases[0].temps.length, kinds: [...new Set(s.draft.phases[0].temps.map((i) => s.tempKind(i) + !!s.floors[i]))].sort().join(), total: s.aboutDraft().total };
      const project = s.startProject();
      const out = { before, after };
      T.until(() => project.phases[0].at > 0, 10);
      out.stand = s.buildings.map((b, i) => (b === 'fence' && s.floors[i]) || (b === 'tempwall' && !s.floors[i])).filter((x) => x).length;
      T.until(() => s.projects.length === 0, 25);
      out.day = s.day; out.bad = bad;
      out.phase = s.phase;
      out.room = s.roomName(s.roomAt(26, 24)) + ' ' + s.roomAt(26, 24).works;
      out.temps = s.buildings.filter((b) => b === 'tempwall' || b === 'fence').length;
      out.closed = s.closedAt.filter((c) => c).length;
      out.wings = s.ownWings().map((w) => w.name + ' ' + s.wingTiles(w.id).length);
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.before.gaps > 0 && r.before.why.includes('lose'), 'refused without: ' + r.before.why);
    check(r.after.gaps === 0 && r.after.why === '', 'fine with them');
    check(/^(fencefalse)?,?(tempwalltrue)?$/.test(r.after.kinds) && r.stand === 0, 'fences outside, temporary walls inside: ' + r.after.kinds);
    check(r.bad.length === 0, r.bad.length + ' ' + r.bad.slice(0, 3).join('; '));
    check(r.room.endsWith('true') && r.temps === 0 && r.closed === 0, r.room + ' ' + r.temps + ' ' + r.closed);
  },
  'projects: a fence placed by hand keeps students out': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      const money = s.money.construction;
      const at = (x, y) => s.tileIndex(x, y);
      // Around a piece of grass; and not on a floor.
      T.use('fence', 10, 10, 16, 10); T.use('fence', 10, 16, 16, 16); T.use('fence', 10, 11, 10, 15); T.use('fence', 16, 11, 16, 15);
      out.stands = s.buildings.filter((b) => b === 'fence').length;
      out.cost = money - s.money.construction;
      out.plan = !!s.draft && !s.isDraftEmpty();
      out.inside = s.useTool(s.toolChanges('fence', s.boxTiles(27, 37, 30, 37)));
      out.tempOutside = s.useTool(s.toolChanges('tempwall', s.boxTiles(38, 48, 38, 48)));
      const way = (to) => !!s.findPath(38, 50, ...to, 'school');
      out.ways = [way([13, 13]), way([8, 13])];
      s.undo();
      out.undone = s.buildings.filter((b) => b === 'fence').length;
      s.redo();
      T.use('remove', 10, 10, 16, 16);
      out.gone = s.buildings.filter((b) => b === 'fence').length;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.stands === 24 && r.cost === 24 * 40 && !r.plan, 'stands at once');
    check(!r.inside && !r.tempOutside, 'fences not inside, temporary walls not outside');
    check(!r.ways[0] && r.ways[1], 'nobody gets in: ' + r.ways);
    check(r.undone === 19 && r.gone === 0, 'undo and remove');
  },
  'projects: save and load in the middle': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      s.money.construction = 900000;
      T.use('wing', 23, 20, 40, 28);
      s.addPhase();
      T.use('wall', 31, 21, 31, 27);
      s.addTempWalls();
      s.startProject();
      T.until(() => s.projects.length && s.phaseShare(s.projects[0].phases[0]) > 0.3, 20);
      const a = s.snapshot();
      const text = JSON.stringify(a.data);
      s.restore(a);
      const b = JSON.stringify(s.snapshot().data);
      const share = s.phaseShare(s.projects[0].phases[0]);
      T.until(() => s.projects.length === 0, 60);
      return { same: text === b, share, wall: s.buildings[s.tileIndex(31, 24)], year: s.year, size: text.length };
    });
    page.report(JSON.stringify(r));
    check(r.same, 'the same after loading');
    check(r.wall === 'wall', 'the second phase was built');
  },
  'projects: renovation is never more than a quarter of new': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      const out = [];
      for (const from of ['classroom', 'cafeteria', 'boys', 'office', 'staffroom']) {
        for (const use of Object.keys(ROOM_TYPES)) {
          const room = s.roomsFor(from)[0];
          s.draft = null; s.draftVersion++; s.cancelOrders();
          s.money.construction = 5000000;
          s.setRoomUse(room, use);
          const planned = s.plannedRoomAt(room.tiles[0]);
          if (!planned) continue;
          s.placeChanges(s.furnishChanges(planned, use), {});
          // (What the crew does, or else what the movers do.)
          const f = s.draft ? s.aboutDraft().phases[0].price : s.phasePrice({ changes: s.orders, temps: [], systems: [] }, false);
          const after = s.plannedRoomAt(room.tiles[0]);
          if (f.total === 0) continue;   // (it was that already)
          out.push({ from, use, total: f.total, asNew: f.asNew, share: Math.round(f.total / f.asNew * 100), works: after.works, missing: after.missing.join(',') });
        }
      }
      return out;
    });
    page.report(r.filter((x) => x.from === 'classroom').map((x) => x.use + ' ' + x.total + ' of ' + x.asNew + ' (' + x.share + '%)' + (x.works ? '' : ' lacks ' + x.missing)).join('\n          '));
    check(r.every((x) => x.total <= x.asNew * 0.25 + 1), 'all at most a quarter');
    check(r.length > 50, 'tried ' + r.length);
  },
  'projects: phases, a portable, and classes that move': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      s.money.construction = 900000;
      // Phase 1: a portable. Phase 2: a lab, while its class uses the portable.
      T.use('portable', 14, 48);
      const portable = s.aboutDraft().total;
      s.addPhase();
      s.setRoomUse(s.roomAt(27, 31), 'lab');
      s.placeChanges(s.furnishChanges(s.plannedRoomAt(s.tileIndex(27, 31)), 'lab'), {});
      const phases = s.draft.phases.map((p) => Object.keys(p.changes).length);
      s.startProject();
      T.until(() => s.projects[0].phases[1].state === 'building', 10);
      const during = { homeless: s.lessons.filter((l) => !l.room).length, moved: s.lessons.filter((l) => l.movedFrom && l.room).length };
      T.until(() => s.projects.length === 0, 15);
      T.days(1);
      return { portable, phases, during, wings: s.ownWings().map((w) => w.kind), works: s.roomsFor('classroom').length + s.roomsFor('lab').length, homeless: s.lessons.filter((l) => !l.room).length };
    });
    page.report(JSON.stringify(r));
    check(r.portable === 25000, 'a portable costs 25,000: ' + r.portable);
    check(r.phases[0] === 72 && r.phases[1] > 30, 'two phases');
    check(r.during.moved > 0 && r.during.homeless <= 2, 'classes moved to the portable');
    check(r.works === 5 && r.wings.includes('portable'), 'all rooms work');
  },
  'building: wear, breakdowns, repairs and replacing': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      const wing = s.ownWings()[0];
      const run = (years, keeper) => {
        Object.keys(SYSTEMS).forEach((k) => { wing.systems[k] = 100; wing.broken[k] = false; });
        s.policy.autoRepair = false;
        const staff = s.staff;
        s.staff = staff.filter((p) => p.role !== 'maintenance').concat(keeper ? [s.makeApplicant('maintenance')] : []);
        let broke = null;
        for (let d = 0; d < years * 20; d++) { s.wearWings(); if (broke === null && Object.values(wing.broken).some((b) => b)) broke = d / 20; }
        s.staff = staff;
        return { broke, systems: Object.values(wing.systems).map(Math.round) };
      };
      const alone = run(12, false);
      const kept = run(12, true);
      Object.keys(SYSTEMS).forEach((k) => { wing.systems[k] = 20; wing.broken[k] = true; });
      const causes = s.wingCauses(wing.id);
      const running = s.money.running;
      s.policy.autoRepair = true;
      s.wingsMorning();
      const repaired = { cost: running - s.money.running, systems: Object.values(wing.systems), broken: Object.values(wing.broken) };
      // Replace two of them with a crew.
      s.money.construction = 500000;
      s.planSystem(wing.id, 'roof');
      s.planSystem(wing.id, 'heating');
      const facts = s.aboutDraft();
      const why = s.whyNotStart();
      s.startProject();
      const day = s.day;
      T.until(() => s.projects.length === 0, 20);
      return { alone, kept, causes, repaired, why, price: facts.total, days: s.day - day, after: { roof: wing.systems.roof, heating: wing.systems.heating } };
    });
    page.report(JSON.stringify(r));
    check(r.alone.broke > 4 && r.alone.broke < 9, 'neglected: breaks down after ' + r.alone.broke + ' years');
    check(r.kept.broke === null || r.kept.broke > r.alone.broke + 1.2, 'maintained: ' + r.kept.broke);
    check(r.repaired.broken.every((b) => !b) && r.repaired.systems.every((v) => v === 38), 'repaired');
    check(r.after.roof > 95 && r.after.heating > 95, 'replaced');
  },
  'surprises: a survey, and what the walls hide': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      s.money.construction = 900000;
      const wing = s.ownWings()[0];
      // (A new school hides nothing: put something in its walls.)
      const inner = s.wingTiles(wing.id).filter((i) => s.buildings[i] === 'wall' && !s.isOutsideWall(i));
      const out = { atStart: s.surprises.length, solved: [] };
      Object.keys(SURPRISES).forEach((kind, n) => s.hideSurprise(kind, inner[n * 9]));
      // Survey: most are found.
      out.known = 0;
      const before = Object.assign({}, s.money);
      for (let n = 0; n < 20; n++) {   // (the average of 20: each one is found by chance)
        s.surprises.forEach((x) => { x.known = false; });
        Object.assign(s.money, before);
        s.surveyWing(wing.id);
        out.known += s.surprises.filter((x) => x.known).length / 20;
      }
      // Tear down a wall at every kind, each answer.
      for (const kind of Object.keys(SURPRISES)) {
        SURPRISES[kind].options.forEach((option, n) => {
          s.surprises = [];
          const wall = s.wingTiles(wing.id).find((i) => s.buildings[i] === 'wall' && !s.isOutsideWall(i) && !s.isBusyTile(i));
          s.hideSurprise(kind, wall);
          T.use('remove', s.tileX(wall), s.tileY(wall));
          s.addTempWalls();
          const why = s.whyNotStart();
          const money = s.money.construction;
          const project = s.startProject();
          if (!project) { out.solved.push(kind + n + ' no start: ' + why); return; }
          T.choose = (q, options) => (q.kind === 'surprise' ? options[n] : null);
          const day = s.dayNumber();
          T.until(() => s.projects.length === 0, 12);
          T.choose = null;
          const gone = s.buildings[wall] === null;
          if (!s.surprises[0].done || gone === !!option.skip || s.dayNumber() - day < option.days) out.solved.push(kind + n + ' went wrong ' + gone + ' ' + (s.dayNumber() - day));
          else out.solved.push('ok');
          if (s.phase !== 'school') { s.finishSummer(); while (s.asking()) T.answer(); }
        });
      }
      out.murals = s.murals.length;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.atStart === 0, 'a new school hides nothing');
    check(r.known >= 2 && r.known <= 4, 'the survey found ' + r.known);
    check(r.solved.length === 8 && r.solved.every((x) => x === 'ok'), 'each surprise, each answer');
    check(r.murals === 1, 'the mural stays');
  },
  'projects: pictures of a plan, a crew and the Building window': async (page, check) => {
    await page.run(setup);
    await page.run(() => {
      const s = T.s;
      s.money.construction = 900000;
      T.until(() => s.minute > 1010);
      T.use('wing', 23, 20, 40, 28);
      T.use('wall', 31, 21, 31, 27);
      T.room(26, 24, 'classroom');
      T.look(31, 28, 1);
    });
    await page.picture('plan-gaps');
    await page.run(() => { T.s.addTempWalls(); T.s.addPhase(); T.s.setRoomUse(T.s.roomAt(35, 31), 'lab'); T.s.placeChanges(T.s.furnishChanges(T.s.plannedRoomAt(T.s.tileIndex(35, 31)), 'lab'), {}); T.ui.openPanel('project'); });
    await page.picture('plan-phases');
    await page.run(() => { T.s.startProject(); T.until(() => T.s.day === 4 && T.s.minute > 520); T.ui.newsLines = []; });
    await page.picture('crew');
    await page.run(() => { const s = T.s; const w = s.ownWings()[0]; w.systems.roof = 31; w.broken.roof = true; T.ui.openWindow('building'); });
    await page.picture('building-window');
  },
};
