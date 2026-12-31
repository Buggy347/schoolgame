// After the fourth playthrough: movers, lockers, temporary walls, paths, metal
// fences and gates, the Remove tools, and panels that scroll or lead to the right place.
const setup = `T.open(); T.s.rollProblems = () => {}; T.s.setAuto(true); while (T.s.asking()) T.answer(); T.s.hintsSeen = HINTS.map((h) => h.key);`;

module.exports = {
  'fourth: movers bring furniture after school, and nothing closes': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      T.until(() => s.minute > 600, 2);
      const i = s.tileIndex(45, 37);
      const money = s.money.construction;
      T.use('sofa', 45, 37);
      out.paid = money - s.money.construction;
      out.draft = !!s.draft && !s.isDraftEmpty();
      out.now = s.buildings[i];
      out.seen = s.seenBuilding(i);
      s.undo();
      out.undone = [s.hasOrders(), money - s.money.construction];
      s.redo();
      out.redone = [s.hasOrders(), money - s.money.construction];
      s.cancelOrders();
      out.cancelled = [s.hasOrders(), money - s.money.construction];
      T.use('sofa', 45, 37);
      const text = JSON.stringify(s.snapshot().data);
      s.restore(s.snapshot());
      out.saved = JSON.stringify(s.snapshot().data) === text;
      // Nothing during classes; everything stays open.
      const day = s.day;
      T.until(() => { if (s.minute < TIME.leave && s.day === day && (s.buildings[i] || Object.values(s.rooms).some((x) => s.isRoomClosed(x)))) out.early = true; return !s.hasOrders(); }, 2);
      out.came = [s.day - day, s.minute >= TIME.leave || s.minute < TIME.arrive, s.buildings[i], s.ordersPaid];
      out.kept = money - s.money.construction;
      // Taking it away again: the movers too.
      T.use('removefurniture', 45, 37);
      out.going = [s.buildings[i], s.seenBuilding(i)];
      T.until(() => !s.hasOrders(), 2);
      out.gone = s.buildings[i];
      // Another use for a room without water needs no crew.
      const room = s.roomsFor('classroom')[0];
      s.setRoomUse(room, 'library');
      s.placeChanges(s.furnishChanges(s.plannedRoomAt(room.tiles[0]), 'library'), {});
      out.crew = !!s.draft && !s.isDraftEmpty();
      T.until(() => !s.hasOrders(), 3);
      const now = s.roomAt(s.tileX(room.tiles[0]), s.tileY(room.tiles[0]));
      out.library = [now.use, now.works, now.missing.join()];
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.paid > 0 && !r.draft && !r.now && r.seen === 'sofa', 'ordered and paid, without a plan');
    check(!r.undone[0] && r.undone[1] === 0 && r.redone[0] && r.redone[1] === r.paid && !r.cancelled[0] && r.cancelled[1] === 0, 'undo, redo and cancel: ' + JSON.stringify(r));
    check(r.saved, 'the order is saved');
    check(!r.early && r.came[0] <= 1 && r.came[1] && r.came[2] === 'sofa' && r.came[3] === 0 && r.kept === r.paid, 'after school: ' + r.came);
    check(r.going.join() === 'sofa,' && !r.gone, 'and away again: ' + r.going + ' ' + r.gone);
    check(!r.crew && r.library.join() === 'library,true,', 'a library: ' + r.library);
  },

  'fourth: furniture for a room that is not there yet waits for the crew': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      s.money.construction = 900000;
      T.use('wing', 23, 20, 32, 28);
      T.use('door', 27, 28);
      T.room(27, 24, 'classroom');
      s.addTempWalls();
      const out = { orders: s.hasOrders(), why: s.whyNotStart(), jobs: s.phaseJobs ? 1 : 0 };
      s.startProject();
      T.until(() => s.projects.length === 0, 30);
      T.minutes(30);
      const room = s.roomAt(27, 24);
      out.room = room && [room.use, room.works, room.missing.join()];
      return out;
    });
    page.report(JSON.stringify(r));
    check(!r.orders && !r.why, 'part of the plan: ' + r.why);
    check(r.room && r.room[0] === 'classroom' && r.room[1], 'the room is ready with its furniture: ' + r.room);
  },

  'fourth: temporary walls stand at once and can go again': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      T.until(() => s.minute < TIME.arrive || s.minute > TIME.leave + 60, 2);
      const count = () => s.buildings.filter((b) => b === 'tempwall').length;
      const money = s.money.construction;
      T.use('tempwall', 29, 36, 29, 38);
      const out = { stands: count(), paid: money - s.money.construction, plan: !!s.draft && !s.isDraftEmpty() };
      const text = JSON.stringify(s.snapshot().data);
      s.restore(s.snapshot());
      out.saved = JSON.stringify(s.snapshot().data) === text;
      T.use('removewalls', 29, 36, 29, 38);
      out.gone = count();
      // In a room while school is on: no.
      T.until(() => s.minute > TIME.arrive + 60 && s.minute < TIME.leave - 200, 3);
      out.class = s.toolChanges('tempwall', s.roomsFor('classroom')[0].tiles).why;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.stands === 3 && r.paid > 0 && !r.plan, 'at once');
    check(r.saved && r.gone === 0, 'saved, and taken away: ' + r.gone);
    check(/in use/.test(r.class), 'not in a class: ' + r.class);
  },

  'fourth: paths, metal fences and gates': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      const i = (x, y) => s.tileIndex(x, y);
      s.money.construction = 900000;
      s.phase = 'planning';
      T.use('paved', 5, 5, 5, 20);
      out.path = [s.isPaved(i(5, 10)), s.floors[i(5, 10)], s.useTool(s.toolChanges('paved', [i(27, 31)]))];
      // People walk along it, even if it's a little longer.
      const way = s.findPath(5, 4, 7, 21, 'school');
      out.onPath = way.filter((p) => s.isPaved(typeof p === 'number' ? p : i(p.x, p.y))).length;
      T.use('removefloor', 5, 5, 5, 20);
      out.noPath = s.isPaved(i(5, 10));
      // A closed-in courtyard, with a gate.
      T.use('metalfence', 8, 8, 14, 8); T.use('metalfence', 8, 14, 14, 14); T.use('metalfence', 8, 9, 8, 13); T.use('metalfence', 14, 9, 14, 13);
      out.closed = !!s.findPath(5, 5, 11, 11, 'school');
      T.use('gate', 11, 14);
      out.gate = [s.buildings[i(11, 14)], !!s.findPath(5, 5, 11, 11, 'school')];
      out.inside = s.useTool(s.toolChanges('metalfence', [i(27, 37)]));
      // The Remove tools only take their own kind.
      const fences = () => s.buildings.filter((b) => b === 'metalfence' || b === 'gate').length;
      const n = fences();
      s.useTool(s.toolChanges('removefurniture', s.boxTiles(8, 8, 14, 14)));
      s.useTool(s.toolChanges('removewalls', s.boxTiles(8, 8, 14, 14)));
      out.others = fences() === n;
      T.use('removefence', 8, 8, 14, 14);
      out.gone = fences();
      const walls = () => s.buildings.filter((b) => b === 'wall').length;
      const before = walls();
      const desks = s.roomAt(27, 31).tiles.filter((t) => s.buildings[t] === 'desk').length;
      T.use('removefurniture', 24, 29, 31, 34);
      out.furniture = [desks > 0, s.roomAt(27, 31).tiles.filter((t) => s.buildings[t]).length, walls() === before];
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.path[0] && !r.path[1] && !r.path[2] && !r.noPath, 'a path on grass only: ' + r.path);
    check(r.onPath > 10, 'people take the path: ' + r.onPath);
    check(!r.closed && r.gate.join() === 'gate,true' && !r.inside, 'closed, and open through the gate: ' + r.gate);
    check(r.others && r.gone === 0, 'only Remove Fences takes them');
    check(r.furniture.join() === 'true,0,true', 'only the furniture goes: ' + r.furniture);
  },

  'fourth: students want a locker': async (page, check) => {
    await page.run(setup);
    const r = await page.run(() => {
      const s = T.s;
      const last = s.students[s.students.length - 1];
      const causes = () => s.groupCauses(s.students).filter((c) => /ocker/.test(c.text)).length;
      const out = { space: s.lockerSpace(), students: s.students.length, before: [s.hasLocker(last), causes()] };
      const all = s.buildings.map((b, i) => i).filter((i) => s.buildings[i] === 'locker');
      s.applyChanges(all.slice(4).map((i) => [i, { building: null }]));
      s.updateApproval();   // (what happens every evening)
      out.after = [s.lockerSpace(), s.studentsWithoutLocker(), s.hasLocker(s.students[0]), s.hasLocker(last), causes()];
      out.line = s.openingChecklist().find((c) => /ocker/.test(c.text));
      out.line = out.line && [out.line.ok, !!out.line.optional];
      out.open = s.canOpen();
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.space >= r.students && r.before[0] && r.before[1] === 0, 'the example has enough');
    check(r.after[0] === 16 && r.after[1] === r.students - 16 && r.after[2] && !r.after[3] && r.after[4] === 1, 'without: ' + r.after);
    check(r.line && !r.line[0] && r.line[1], 'a line in the checklist that may wait: ' + r.line);
  },

  'fourth: the first-day list keeps its size, and leads to the right place': async (page, check) => {
    const r = await page.run(() => {
      const s = T.s;
      const ui = T.ui;
      s.hintsSeen = HINTS.map((h) => h.key);
      const out = { wrong: [] };
      const look = (name) => { ui.pageOld = true; ui.update(0, 16); T.audit().forEach((w) => out.wrong.push(name + ': ' + w)); return ui.panels.side && [ui.panels.side.y, ui.panels.side.height].join(); };
      ui.openPanel('checklist');
      const sizes = [look('empty')];
      const checks = () => s.openingChecklist();
      out.todo = checks().filter((c) => !c.ok).length;
      // Every task that can be clicked opens something.
      checks().filter((c) => !c.ok && c.open).forEach((c, n) => {
        ui.closeWindow(true); ui.closePanel('bottom'); s.setTool(null); ui.openPanel('checklist');
        const task = checks().filter((o) => !o.ok && o.open)[n];
        const before = T.sign();
        task.open(ui);
        look('task ' + task.text);
        if (T.sign() === before) out.wrong.push('nothing happens: ' + task.text);
      });
      ui.closeWindow(true); ui.closePanel('bottom'); s.setTool(null);
      T.use('wing', 20, 20, 32, 30);
      T.use('door', 26, 30);
      ui.openPanel('checklist'); ui.openPanel('build');
      sizes.push(look('a wing'));
      // A new use: the room's panel opens, with what it lacks.
      s.setTool('room-classroom');
      s.drag = { x: 26, y: 25 };   // (as if the mouse was just let go)
      s.updateBuilding();
      look('room');
      out.side = ui.panels.side.name;
      const rows = T.clickables('side').filter((b) => b.label.startsWith('need '));
      out.rows = rows.map((b) => b.label);
      ui.openItem('desk');
      look('desks');
      out.tab = [ui.panels.bottom.name, ui.panels.bottom.args.group, s.tool];
      s.setTool(null);
      T.s.undo(); T.s.undo(); T.s.undo();
      T.build();
      ui.openPanel('checklist');
      sizes.push(look('all done'));
      out.sizes = sizes;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.wrong.length === 0, r.wrong.slice(0, 6).join('; '));
    check(new Set(r.sizes).size === 1, 'the list never changes its size: ' + r.sizes.join(' | '));
    check(r.side === 'room' && r.rows.length >= 2, 'the room panel with its list: ' + r.side + ' ' + r.rows);
    check(r.tab.join() === 'build,classroom,desk', 'a missing thing leads to its tab: ' + r.tab);
  },

  'fourth: scrolling with the mouse': async (page, check) => {
    await page.run(() => { T.s.hintsSeen = HINTS.map((h) => h.key); T.ui.openPanel('build'); T.ui.openPanel('checklist'); });
    await page.wait(200);
    const state = () => page.run(() => {
      const p = T.ui.panels.side;
      const bar = T.things().filter((o) => o.root === p.container && o.thing.name === 'scroll').pop();
      return { at: p.args.scroll || 0, x: bar.box.centerX, y: bar.box.centerY, box: [p.y, p.height].join(), middle: [p.x + 60, p.y + 80], zoom: T.s.viewZoom() };
    });
    const top = await state();
    await page.wheel(...top.middle, 100);
    await page.wait(150);
    const wheel = await state();
    check(wheel.at > 0 && wheel.zoom === top.zoom, 'the wheel scrolls the list, not the map: ' + JSON.stringify(wheel));
    await page.drag(wheel.x, wheel.y, wheel.x, wheel.y + 400);
    await page.wait(150);
    const end = await state();
    check(end.at > wheel.at && end.y > wheel.y, 'dragging the bar: ' + end.at);
    await page.picture('scroll-end');
    await page.mouse('mouseMoved', end.x, end.y - 60, 'none');
    await page.wait(150);
    check((await state()).at === end.at, 'let go is let go');
    await page.drag(end.x, end.y, end.x, 20);   // (far above the bar, but on the screen)
    await page.wait(150);
    const back = await state();
    check(back.at === 0 && back.box === top.box, 'back at the top, and the box is as big as before: ' + back.at);
  },

  'fourth: pictures': async (page, check) => {
    await page.run(() => {
      const s = T.s;
      T.build(); s.hintsSeen = HINTS.map((h) => h.key);
      s.money.construction = 900000;
      T.use('paved', 26, 53, 34, 53); T.use('paved', 30, 54, 30, 57);
      T.use('metalfence', 24, 55, 36, 55); T.use('gate', 30, 55); T.use('metalfence', 24, 56, 24, 58); T.use('fence', 36, 56, 36, 58);
      T.ui.closePanel('bottom'); T.ui.closePanel('side'); T.look(32, 52, 1.3);
    });
    await page.wait(300);
    await page.picture('fourth-outside');
    await page.run(() => { T.s.openSchool(); T.s.rollProblems = () => {}; while (T.s.asking()) T.answer(); T.ui.closeWindow(true); T.s.setSpeed(0); T.use('tempwall', 29, 36, 29, 38); T.use('sofa', 45, 37); T.look(36, 36, 1); });
    await page.wait(300);
    await page.picture('fourth-movers');
    await page.run(() => T.ui.openPanel('room', { tile: T.s.tileIndex(27, 31) }));
    await page.wait(200);
    await page.picture('fourth-room');
    await page.run(() => T.ui.openWindow('budget', { tab: 'next' }));
    await page.wait(200);
    await page.picture('fourth-budget');
    check((await page.run('T.audit()')).length === 0, 'no overlaps');
  },
};
