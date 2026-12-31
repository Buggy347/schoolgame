// What came out of the third playthrough: furniture that turns, whiteboards,
// cramped rooms, visitors who aren't alone in the hallways, the line of
// issues, Ignore, clearing the schedule, the opening list, and saves from before all that.
const quiet = `
  T.open();
  T.s.rollProblems = () => {};
  T.s.hintsSeen = HINTS.map((h) => h.key);
  while (T.s.asking()) T.answer();
  T.ui.closeWindow(true);
`;
// Where a tile, or the mark of an issue, is on the screen.
const at = (page, x, y) => page.run((x, y) => { const v = T.s.cameras.main.worldView; const z = T.s.viewZoom(); return [(x - v.x) * z, (y - v.y) * z]; }, x, y);

module.exports = {
  'new: furniture turns, and goes with undo, plans and saves': async (page, check) => {
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      const i = (x, y) => s.tileIndex(x, y);
      T.use('wing', 10, 10, 20, 18);
      T.use('door', 15, 18);
      const put = (tool, x, y) => { s.tool = tool; T.use(tool, x, y); const t = s.turns[i(x, y)]; s.tool = null; return t; };
      // By itself: with its back to the wall. In the middle: as it is.
      out.walls = [put('stall', 13, 11), put('stall', 19, 14), put('stall', 13, 17), put('stall', 11, 14), put('sofa', 15, 14), put('desk', 11, 15)];
      s.undo();
      out.undone = [s.buildings[i(11, 15)], s.turns[i(11, 15)]];
      s.undo(); s.undo();
      out.gone = s.turns[i(11, 14)];
      s.redo();
      out.again = s.turns[i(11, 14)];
      // By hand: R, also for what stands there already.
      s.setTool('desk'); s.shownTurn = 0; s.turnTool(); s.turnTool();
      T.use('desk', 16, 14);
      s.turnTool();
      const money = s.money.construction;
      T.use('desk', 16, 14);
      out.hand = s.turns[i(16, 14)];
      out.free = money === s.money.construction;
      s.setTool(null);
      out.reset = s.toolTurn;
      T.use('remove', 16, 14);
      out.removed = s.turns[i(16, 14)];
      return out;
    });
    check(JSON.stringify(r.walls) === '[0,1,2,3,0,0]', 'backs to the wall: ' + r.walls);
    check(r.undone[0] === null && r.gone === 0 && r.again === 3, 'undo and redo: ' + JSON.stringify(r));
    check(r.hand === 3 && r.free && r.reset === null && r.removed === 0, 'by hand: ' + JSON.stringify(r));
    const p = await page.run(() => {
      const s = T.s;
      const all = s.boxTiles(0, 0, 79, 59);
      s.useTool(s.toolChanges('remove', all)); s.useTool(s.toolChanges('remove', all));
      T.open(); s.rollProblems = () => {}; while (s.asking()) T.answer();
      // After opening day: only turned, so it's cheap. And the movers do it.
      const desk = s.roomAt(27, 31).tiles.find((i) => s.buildings[i] === 'desk');
      s.setTool('desk'); s.toolTurn = 1;
      T.use('desk', s.tileX(desk), s.tileY(desk));
      s.setTool(null);
      const out = { price: s.ordersPaid, planned: s.seenTurn(desk), plan: !!s.draft };
      T.use('sofa', 45, 37);
      const text = JSON.stringify(s.snapshot().data.orders);
      s.restore(s.snapshot());
      out.saved = JSON.stringify(s.orders) === text;
      T.until(() => !s.hasOrders(), 2);
      out.done = [s.buildings[desk], s.turns[desk], s.buildings[s.tileIndex(45, 37)]];
      return out;
    });
    page.report(JSON.stringify(p));
    check(p.price > 0 && p.price < 600 && p.planned === 1 && p.saved && !p.plan, 'ordered: ' + JSON.stringify(p));
    check(p.done.join() === 'desk,1,sofa', 'set up: ' + p.done);
  },

  'new: whiteboards, easels and the preview': async (page, check) => {
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      const count = (kind) => s.buildings.filter((b) => b === kind).length;
      T.use('wing', 10, 10, 20, 18);
      T.use('door', 15, 18);
      const board = (x, y) => s.useTool(s.toolChanges('board', [s.tileIndex(x, y)]));
      out.middle = board(15, 14);
      out.wall = board(19, 14);
      out.halves = [count('board'), count('boardend')];
      out.walk = s.isWalkable(19, 14);
      const before = s.money.construction;
      const end = s.buildings.indexOf('boardend');
      T.use('remove', s.tileX(end), s.tileY(end));
      out.whole = [count('board'), count('boardend'), s.money.construction - before];
      T.use('teachereasel', 15, 14);
      T.use('room-classroom', 15, 14);
      const lacks = () => s.roomAt(12, 12).missing.join();
      out.easel = lacks();
      T.use('remove', 15, 14);
      out.none = lacks();
      T.use('furnish', 12, 12);
      out.furnished = [s.roomAt(12, 12).works, count('board'), count('boardend')];
      // Everything Auto Furnish does for every kind of room, in rooms of many shapes: no board without a wall.
      out.bad = [];
      for (const [w, h] of [[4, 4], [3, 6], [6, 3], [9, 7], [5, 12]]) {
        for (const use of Object.keys(ROOM_TYPES)) {
          for (const door of [[1, h + 1], [0, 2], [w + 1, 1]]) {
            const tiles = s.boxTiles(41, 11, 40 + w, 10 + h);
            const layout = s.furnishLayout(tiles, [s.tileIndex(40 + door[0], 10 + door[1])], use);
            const list = [...layout];
            const boards = list.filter(([, k]) => k === 'board').length;
            if (boards !== list.filter(([, k]) => k === 'boardend').length) out.bad.push(use + w + 'x' + h + ' half a board');
            for (const [i, k] of list) {
              if (k === 'board' && tiles.includes(s.tileBehind(i, layout.turns.get(i)))) out.bad.push(use + w + 'x' + h + ' board without a wall');
              if (k === 'stall' && tiles.includes(s.tileBehind(i, layout.turns.get(i)))) out.bad.push(use + w + 'x' + h + ' stall without a wall');
            }
          }
        }
      }
      return out;
    });
    page.report(JSON.stringify(r));
    check(!r.middle && r.wall && r.halves.join() === '1,1' && r.walk, 'only on a wall, two tiles');
    check(r.whole.join() === '0,0,350', 'both halves go: ' + r.whole);
    check(!r.easel.includes('board') && r.none.includes('whiteboard or teacher'), 'an easel is fine too: ' + r.easel + ' / ' + r.none);
    check(r.furnished.join() === 'true,1,1', 'Auto Furnish hangs one: ' + r.furnished);
    check(r.bad.length === 0, r.bad.slice(0, 5).join('; '));
    // The preview: the picture under the mouse, before the click.
    await page.run(() => { T.s.hintsSeen = HINTS.map((h) => h.key); T.look(15, 14, 1.5); T.s.setTool('sofa'); });
    await page.wait(150);
    const free = await page.run(() => T.s.boxTiles(13, 13, 17, 16).find((i) => !T.s.buildings[i]));
    const spot = await at(page, (free % 80) * 32 + 16, Math.floor(free / 80) * 32 + 16);
    await page.mouse('mouseMoved', ...spot, 'none');
    await page.wait(200);
    const ghost = () => page.run('T.s.buildGhost.commandBuffer.length');
    check(await ghost() > 0 && await page.run('T.s.buildings[' + free + ']') === null, 'a preview, and nothing built');
    const before = await page.run('T.s.shownTurn');
    await page.key('r', 'KeyR', 82);
    await page.wait(150);
    check(await page.run('T.s.shownTurn') === (before + 1) % 4, 'R turns it');
    await page.picture('preview-sofa');
    await page.run(() => T.s.setTool('lunchtable'));
    await page.key('r', 'KeyR', 82);
    await page.wait(150);
    await page.picture('preview-table');
    await page.run(() => { T.s.setTool(null); });
    await page.wait(100);
    check(await ghost() === 0, 'gone without a tool');
  },

  'new: cramped rooms, and Supervision for each person': async (page, check) => {
    await page.run(quiet);
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      const room = (use, w, h, seats = 0) => s.crampedAmount({ use: use, tiles: new Array(w * h).fill(0), seats: new Array(seats).fill(0) });
      out.sizes = [room('office', 4, 4), room('office', 3, 4), room('office', 2, 3), room('classroom', 7, 6, 12), room('classroom', 5, 6, 24), room(null, 2, 2)];
      out.example = Object.values(s.rooms).filter((x) => x.use && s.crampedAmount(x)).map((x) => s.roomName(x));
      const teacher = s.staff.find((p) => p.role === 'teacher');
      const cause = (list) => (list.find((c) => c.text === 'Cramped rooms') || { amount: 0 }).amount;
      out.before = [cause(s.staffMoodCauses(teacher)), cause(s.studentMoodCauses(s.students[0]))];
      const good = ROOM_TYPES.classroom.goodSize;
      ROOM_TYPES.classroom.goodSize = 80;
      out.after = [cause(s.staffMoodCauses(teacher)), cause(s.studentMoodCauses(s.students[0]))];
      ROOM_TYPES.classroom.goodSize = good;
      // The same guard, good and bad at it.
      const guard = s.makeApplicant('guard');
      s.putOn(guard, 30, 37);
      const calm = (score) => { guard.management = score; guard.trait = Object.keys(STAFF_TRAITS).find((t) => !STAFF_TRAITS[t].management); const map = new Float32Array(MAP_WIDTH * MAP_HEIGHT).fill(1); s.calmAround(guard, map); return map[s.tileIndex(30, 37)]; };
      out.guard = [calm(10), calm(95)];
      out.scores = new Set(Array.from({ length: 40 }, () => s.makeApplicant('secretary').management)).size;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.sizes[0] === 0 && r.sizes[1] < 0 && r.sizes[2] < r.sizes[1] && r.sizes[3] === 0 && r.sizes[4] < 0 && r.sizes[5] === 0, 'smaller is worse: ' + r.sizes);
    check(r.example.length === 0, 'nothing is cramped in the example: ' + r.example);
    check(r.before.every((n) => n === 0) && r.after.every((n) => n < 0), 'the moods feel it: ' + JSON.stringify(r));
    check(r.guard[0] > r.guard[1] * 3 && r.scores > 10, 'a good guard calms more: ' + r.guard);
  },

  'new: visitors are never alone in a hallway': async (page, check) => {
    await page.run(quiet);
    for (const entrance of [true, false]) {
      const r = await page.run((entrance) => {
        const s = T.s;
        const out = { log: [], alone: 0, apart: 0 };
        if (!entrance) {
          s.roomsFor('secure')[0].tiles.forEach((i) => { s.useAt[i] = null; });
          s.mapChanged([]);
        }
        const play = (kind, how) => {
          T.until(() => s.minute > 480 && s.minute < 600, 3);
          if (how === 'principal') s.staff.forEach((p) => { p.hold = p.busy; p.busy = p.busy || 'test'; });
          s.putOn(s.principal, 40, 37);
          s.principal.queue = [];
          s.principal.going = null;
          const child = kind === 'pickup' && s.students.find((x) => x.here && !x.sentHome && !x.inProblem);
          let p = null;
          let v = null;
          if (child) {
            s.sendHome(child, 'suspended');
            child.sentHome.callAt = s.minute + 6;
          } else {
            for (let k = 0; k < 60 && !p; k++) { p = s.startProblem(kind); if (!p) T.minutes(2); }
            if (!p) throw new Error('Never started: ' + kind);
            v = s.personById(p.on);
          }
          const seen = [];
          const start = s.minute;
          let sent = false;
          while (s.minute - start < 150 && s.phase === 'school') {
            s.step(LONGEST_STEP);
            v = v || (child.sentHome && child.sentHome.parent && s.personById(child.sentHome.parent)) || null;
            if (v && !s.visitors.includes(v)) break;
            if (v) {
              const room = s.roomAt(v.tileX, v.tileY);
              const e = s.escortOf(v);
              if (room && !room.use && !(e && v.fetched)) out.alone++;
              if (e && v.fetched && Math.hypot(e.x - v.x, e.y - v.y) > 6 * TILE_SIZE) out.apart++;
              const now = (e ? (e.isPrincipal ? 'principal' : 'staff') + (v.fetched ? '+' : '') : v.state) + '@' + (room ? room.use || 'hall' : 'out');
              if (seen[seen.length - 1] !== now) seen.push(now);
            }
            if (p && !sent && s.minute - start > (how === 'principal' ? 2 : 25) && s.problems.includes(p)) { sent = true; s.respondTo(p, true); }
            T.answer();
          }
          s.staff.forEach((x) => { if (x.busy === 'test') x.busy = null; });
          out.log.push({ kind: kind, how: how, took: Math.round(s.minute - start), gone: v && !s.visitors.includes(v), solved: !p || !s.problems.includes(p), seen: seen.join(' ') });
        };
        play('parent', 'staff');
        play('parent', 'principal');
        play('reporter', 'staff');
        play('pickup', 'staff');
        return out;
      }, entrance);
      page.report((entrance ? 'with' : 'without') + ' an entrance: ' + JSON.stringify(r));
      check(r.alone === 0 && r.apart === 0, 'alone ' + r.alone + ', apart ' + r.apart);
      check(r.log.every((l) => l.gone && l.solved), 'everyone gets out again');
      if (entrance) {
        check(r.log.every((l) => !l.seen.includes('hall') && !l.seen.includes('staff') && !l.seen.includes('principal')), 'no escort needed');
      } else {
        check(r.log[0].seen.includes('staff+@hall'), 'the staff walks with them');
        check(r.log[1].seen.includes('principal+@hall'), 'the principal walks with them');
        check(!r.log[3].seen.includes('hall'), 'the student goes to the parent');
      }
    }
  },

  'new: issues wait in line, and can be ignored': async (page, check) => {
    await page.run(quiet);
    const r = await page.run(() => {
      const s = T.s;
      const me = s.principal;
      const out = {};
      T.until(() => s.minute > 520);
      s.staff.forEach((p) => { p.busy = 'test'; });   // (nobody helps)
      s.putOn(me, 40, 37);
      const spill = (x) => s.startProblem('spill', { at: s.tileIndex(x, 37) });
      const [a, b, c, d] = [26, 34, 46, 52].map(spill);
      [a, b, c].forEach((p) => s.respondTo(p, true));
      out.line = [a, b, c, d].map((p) => s.placeInLine(p));
      s.respondTo(c, true);
      out.front = [a, b, c, d].map((p) => s.placeInLine(p));
      const done = [];
      const solve = s.solveProblem;
      s.solveProblem = function (p, by) { done.push(p.id); return solve.call(this, p, by); };
      T.minutes(45);
      out.order = done.join() === [a.id, c.id, b.id].join();
      out.left = s.problems.length === 1 && me.going === null;
      // Ignored: no mark, the principal alone skips it, and the staff may still do it.
      d.until += 300;
      s.dismissProblem(d);
      s.setAuto(true);
      T.minutes(6);
      out.skipped = s.problems.includes(d) && me.going !== d.id;
      s.setAuto(false);
      s.staff.forEach((p) => { p.busy = null; });
      T.minutes(1);
      out.helper = !s.problems.includes(d) || !!d.helper;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.line.join() === '1,2,3,0' && r.front.join() === '1,3,2,0', 'in line: ' + r.line + ' / ' + r.front);
    check(r.order && r.left, 'one after the other');
    check(r.skipped && r.helper, 'ignored: ' + JSON.stringify(r));
    // With the mouse: right-click the yellow box, then Ignore.
    await page.run(() => {
      const s = T.s;
      s.problems.slice().forEach((p) => s.closeProblem(p));
      T.until(() => s.minute > 480 && s.minute < 1000 && s.students.some((x) => x.here && x.seat !== null), 3);
      s.setSpeed(0);
      window.council = s.startProblem('council');
      const x = s.personById(council.on);
      T.look(x.tileX, x.tileY, 1.4);
    });
    await page.wait(200);
    const mark = await page.run(() => { const b = T.s.bubbleAt(council); return [b.x, b.y]; });
    await page.picture('question-box');
    await page.click(...await at(page, ...mark), 'right');
    await page.wait(150);
    await page.picture('issue-menu');
    const button = await page.run(() => { const f = T.things().find((o) => o.thing.text === 'Ignore' && o.thing.input); return f ? [f.box.centerX, f.box.centerY] : null; });
    check(button, 'Ignore is in the menu');
    if (button) await page.click(...button);
    await page.wait(150);
    check(await page.run('council.dismissed === true && !T.s.problemPictures.has(council.id)'), 'the box is gone');
    // The red "!" too, and a spill (nobody's issue) has a menu of its own.
    const red = await page.run(() => {
      const s = T.s;
      const x = s.students.find((o) => o.here && !o.inProblem);
      x.problem = 'noClass';
      s.showPeople();
      const before = x.sign.visible;
      STUDENT_ACTIONS[STUDENT_ACTIONS.length - 1].run(s, x);
      s.showPeople();
      const p = s.startProblem('spill', { at: s.tileIndex(30, 37) });
      T.ui.openIssueMenu(p);
      const labels = T.things().filter((o) => o.root === T.ui.studentMenu && o.thing.input && o.thing.text).map((o) => o.thing.text);
      return { before, after: x.sign.visible, labels };
    });
    check(red.before && !red.after && red.labels.join() === 'Address Issue,Ignore', JSON.stringify(red));
  },

  'new: the opening list, hiring everyone, and clearing the schedule': async (page, check) => {
    // Every line opens a place where it can be done.
    const opens = await page.run(() => {
      const out = [];
      T.s.openingChecklist().filter((c) => !c.ok).forEach((c) => {
        T.ui.closeWindow(true); T.ui.closePanel('bottom');
        if (!c.open) { out.push('Nothing opens: ' + c.text); return; }
        c.open(T.ui);
        if (!T.ui.window && !T.ui.panels.bottom) out.push('Nothing opened: ' + c.text);
      });
      T.ui.closeWindow(true);
      return out;
    });
    check(opens.length === 0, opens.join('; '));
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      s.buildExample();
      s.hireSuggested(30, true);
      out.roles = ['nurse', 'secretary', 'cook', 'custodian'].filter((role) => !s.staff.some((p) => p.role === role));
      s.autoSchedule();
      out.full = s.fullSchedules();
      s.openSchool();
      while (s.asking()) T.answer();
      T.until(() => s.minute > 540);
      T.ui.openWindow('plus', { tab: 'schedule' });
      return out;
    });
    check(r.roles.length === 0 && r.full === 40, 'hired and scheduled: ' + JSON.stringify(r));
    const press = async (label) => {
      await page.wait(150);
      const b = await page.run((label) => T.clickables().find((c) => c.label.startsWith(label)), label);
      check(b && b.state !== 'locked', 'the button "' + label + '" works');
      if (b) await page.click(b.x, b.y);
      await page.wait(150);
    };
    await page.picture('schedule-new');
    await press('Clear Schedule');
    check(await page.run('T.s.lessons.length') > 0, 'it asks first');
    await press('Yes, Clear');
    const empty = await page.run(() => { T.minutes(60); return { lessons: T.s.lessons.length, issues: T.s.scheduleProblems().length, trouble: T.s.studentTrouble() }; });
    check(empty.lessons === 0 && empty.issues > 0, 'cleared during the year: ' + JSON.stringify(empty));
    await page.picture('schedule-empty');
    await press('Auto Populate');
    check(await page.run('T.s.fullSchedules()') === 40, 'and made again');
  },

  'new: a save from before goes on': async (page, check) => {
    await page.run(quiet);
    const r = await page.run(() => {
      const s = T.s;
      T.until(() => s.minute > 560);
      s.startProblem('parent');
      const old = JSON.parse(JSON.stringify(s.snapshot()));
      // As version 4 wrote it.
      old.version = 4;
      delete old.data.turns;
      delete old.data.yearBudget;
      delete old.data.principal.queue;
      old.data.buildings = old.data.buildings.map((b) => (b === 'boardend' ? null : b));
      old.data.staff.concat(old.data.applicants).forEach((p) => { if (p.role !== 'teacher') delete p.management; delete p.leads; });
      old.data.visitors.forEach((v) => { v.who = 'school'; ['state', 'goal', 'escort', 'fetched'].forEach((k) => delete v[k]); });
      s.restore(old);
      const out = { scores: s.staff.every((p) => p.management >= 0), turns: s.turns.length, budget: s.yearBudget, works: s.roomsFor('classroom').length, visitors: s.visitors.length, parents: s.problems.length };
      T.days(4);
      out.day = s.day;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.scores && r.turns === 4800 && r.budget > 0 && r.works === 4 && r.visitors === 0 && r.parents === 0 && r.day >= 5, JSON.stringify(r));
  },
};
