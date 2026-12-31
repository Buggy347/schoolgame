// Planning: building within the fund, undoing for free, opening.
module.exports = {
  'planning: undo and redo give back exactly the same school': async (page, check) => {
    const r = await page.run(() => {
      const s = T.s;
      const now = () => { const d = s.snapshot().data; return JSON.stringify([d.money, d.floors, d.buildings, d.covers, d.wings, d.zoneAt, Object.values(s.rooms).map((x) => [x.id, x.use, x.number, x.works, x.tiles.length])]); };
      const states = [now()];
      const did = (f) => { f(); states.push(now()); };
      did(() => T.use('vinyl', 20, 20, 33, 32));
      did(() => T.use('wall', 20, 20, 33, 20)); did(() => T.use('wall', 20, 32, 33, 32));
      did(() => T.use('wall', 20, 20, 20, 32)); did(() => T.use('wall', 33, 20, 33, 32));
      did(() => T.use('wall', 26, 20, 26, 32)); did(() => T.use('door', 26, 25)); did(() => T.use('door', 30, 32));
      did(() => T.use('room-classroom', 28, 25)); did(() => T.use('furnish', 28, 25));
      did(() => T.use('room-library', 22, 22, 24, 30)); did(() => T.use('furnish', 22, 25));
      did(() => T.use('carpet', 21, 21, 23, 23)); did(() => T.use('fence', 10, 10, 16, 10));
      did(() => T.use('remove', 26, 20, 26, 32)); did(() => T.use('remove', 20, 20, 33, 32)); did(() => T.use('remove', 20, 20, 33, 32));
      did(() => T.s.buildExample());
      const wrong = [];
      const last = states.length - 1;
      for (let k = last - 1; k >= 0; k--) { s.undo(); if (now() !== states[k]) wrong.push('undo ' + k); }
      const empty = !s.canUndo();
      for (let k = 1; k <= last; k++) { s.redo(); if (now() !== states[k]) wrong.push('redo ' + k); }
      return { wrong, empty, end: !s.canRedo(), last };
    });
    check(r.wrong.length === 0 && r.empty && r.end, JSON.stringify(r));
  },
  'planning: every kind of room from its own tab': async (page, check) => {
    const r = await page.run(() => {
      const s = T.s;
      const out = [];
      s.money.construction = 5000000;
      T.use('wing', 20, 5, 33, 15);
      T.use('door', 26, 15); T.use('door', 33, 9);
      for (const use of Object.keys(ROOM_TYPES)) {
        T.use('room-' + use, 25, 9);
        if (!s.roomAt(25, 9).works) T.use('furnish', 25, 9);
        const room = s.roomAt(25, 9);
        const tab = ROOM_GROUPS.filter((g) => g.rooms.includes(use)).length;
        const lacks = Object.keys(room.needs || ROOM_TYPES[use].needs).concat(roomExtras(use)).filter((k) => BUILD_TABS.filter((g) => g.tools.includes(toolFor(k))).length !== 1);
        if (!room.works || tab !== 1 || lacks.length) out.push(use + ' works ' + room.works + ' tabs ' + tab + ' lacks ' + lacks + ' missing ' + room.missing);
        T.use('room-hall', 25, 9);
        if (s.roomName(s.roomAt(25, 9)) !== 'Hallway') out.push('no hallway after ' + use);
      }
      return out;
    });
    check(r.length === 0, r.join('; '));
  },
  'planning: floors, cafeteria tables and restrooms': async (page, check) => {
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      const start = s.money.construction;
      // A floor on the grass, then another one over it.
      T.use('carpet', 5, 5, 8, 8);
      out.floor = start - s.money.construction;
      out.cover = s.covers[s.tileIndex(6, 6)];
      T.use('wood', 5, 5, 8, 8);
      out.changed = start - s.money.construction;
      out.path = s.useTool(s.toolChanges('wood', s.boxTiles(39, 50, 40, 51)));
      // Only a table with its benches, on enough floor.
      out.small = s.useTool(s.toolChanges('lunchtable', s.boxTiles(5, 5, 10, 7)));
      T.use('wing', 20, 5, 33, 16);
      T.use('lunchtable', 22, 8);
      out.seats = s.buildings.filter((b) => b === 'bench').length;
      out.table = s.buildings.filter((b) => b === 'cafetable').length;
      T.use('remove', 5, 5, 8, 8); T.use('remove', 20, 5, 33, 16); T.use('remove', 20, 5, 33, 16);
      out.back = s.money.construction === start;
      while (s.ownWings().length > 0 && s.floors.some((f) => f)) { const all = s.boxTiles(0, 0, 79, 59); s.useTool(s.toolChanges('remove', all)); }
      s.forgetEmptyWings();
      // Restrooms: boys' and girls', or two single-stall ones.
      T.build();
      const check = () => restroomCheck(s);
      out.both = check().ok;
      const girls = s.roomsFor('girls')[0];
      s.setRoomUse(girls, 'single'); s.placeChanges(s.furnishChanges(girls, 'single'), {});
      out.oneSingle = check();
      const boys = s.roomsFor('boys')[0];
      s.setRoomUse(boys, 'single'); s.placeChanges(s.furnishChanges(boys, 'single'), {});
      out.twoSingles = check().ok;
      return out;
    });
    check(r.floor > 16 * 1500 && r.floor < 16 * 1700, 'a floor on grass costs the building and the floor: ' + r.floor);
    check(r.cover === 'carpet' && r.changed > 16 * 1500, 'the floor changes');
    check(!r.path && !r.small, 'refused on the path, and without space');
    check(r.seats === 12 && r.table === 6, 'a table for twelve: ' + r.seats);
    check(r.back, 'undoing gives everything back');
    check(r.both && !r.oneSingle.ok && r.twoSingles, 'restrooms: ' + JSON.stringify(r));
  },
  'planning: prices and undo': async (page, check) => {
    const r = await page.run(() => {
      const out = {};
      const s = T.s;
      out.start = s.money.construction;
      T.use('wing', 30, 20, 41, 29);
      out.wing = s.money.construction;
      T.use('wall', 35, 21, 35, 28);
      out.wall = s.money.construction;
      T.use('remove', 35, 21, 35, 28);
      out.undone = s.money.construction;
      T.use('remove', 30, 20, 41, 29);
      T.use('remove', 30, 20, 41, 29);
      out.empty = s.money.construction;
      out.tooBig = s.useTool(s.toolChanges('wing', s.boxTiles(0, 0, 45, 30)));
      out.onPath = s.useTool(s.toolChanges('wing', s.boxTiles(36, 44, 44, 52)));
      out.deskOnGrass = s.useTool(s.toolChanges('desk', s.boxTiles(5, 5, 5, 5)));
      out.minute = s.minute;
      s.step(2000);
      out.clockStill = s.minute === out.minute;
      out.open = s.openSchool();
      return out;
    });
    check(r.wing === r.start - 180000, 'a 12 x 10 wing should cost 180,000: ' + r.wing);
    check(r.wall === r.wing - 8 * 150, 'inside walls: ' + r.wall);
    check(r.undone === r.wing && r.empty === r.start, 'undoing gives everything back');
    check(!r.tooBig && !r.onPath && !r.deskOnGrass && !r.open, 'things that should be refused: ' + JSON.stringify(r));
    check(r.clockStill, 'the clock stands still');
  },
  'planning: a first school fits the fund and opens': async (page, check) => {
    const r = await page.run(() => {
      T.build();
      return { start: START_MONEY, left: T.s.money.construction, list: T.s.openingChecklist(), rooms: Object.values(T.s.rooms).filter((r) => r.use).map((r) => [r.use, r.works, r.seats.length, r.missing]) };
    });
    const share = 1 - r.left / r.start;
    check(share > 0.7 && share < 0.9, 'the first school should cost 70-90% of the fund: ' + Math.round(share * 100) + '%');
    check(r.list.every((c) => c.ok), 'checklist: ' + JSON.stringify(r.list));
    check(r.rooms.every((x) => x[1]), 'rooms: ' + JSON.stringify(r.rooms));
    await page.run(() => T.look(39, 38, 0.75));
    await page.picture('planning');
    const opened = await page.run(() => T.s.openSchool());
    check(opened, 'opens');
  },
  'planning: with the mouse': async (page, check) => {
    await page.run(() => { T.look(42, 31, 1); T.s.hintsSeen = HINTS.map((h) => h.key); });   // (no hint over the map)
    await page.wait(100);   // (the Construction tab is open from the start)
    const press = async (label) => {
      const at = await page.run((l) => T.clickables('bottom').find((b) => b.label.toLowerCase() === l), label.toLowerCase());
      if (!at) throw new Error('No button ' + label);
      await page.click(at.x, at.y);
      await page.wait(120);
    };
    // Floor, walls around it, a door, and a use.
    const tile = async (x, y) => page.run((x, y) => { const c = T.s.cameras.main; return [(x * 32 + 16 - c.worldView.x) * T.s.viewZoom(), (y * 32 + 16 - c.worldView.y) * T.s.viewZoom()]; }, x, y);
    const drag = async (x0, y0, x1, y1) => { await page.drag(...await tile(x0, y0), ...await tile(x1, y1)); await page.wait(200); };
    const click = async (x, y) => { await page.click(...await tile(x, y)); await page.wait(200); };
    await press('Floors and Paths');
    await press('Vinyl floor');
    await drag(34, 24, 43, 31);
    check(await page.run('T.s.floors.filter((f) => f).length') === 80, 'a floor was drawn: ' + await page.run('T.s.floors.filter((f) => f).length'));
    await press('Walls, Windows, Doors');
    await press('Wall');
    await drag(34, 24, 43, 24); await drag(34, 31, 43, 31); await drag(34, 24, 34, 31); await drag(43, 24, 43, 31);
    await press('Door');
    await click(40, 31);   // (clear of the hint on the left)
    const closed = await page.run('Object.values(T.s.rooms).map((r) => T.s.roomName(r) + r.tiles.length).join()');
    check(closed === 'Hallway48', 'closed in: a hallway: ' + closed + await page.run(() => T.s.boxTiles(33, 23, 44, 32).map((i, n) => (n % 12 ? '' : ' / ') + ((T.s.buildings[i] || '.')[0])).join('')));
    const money = await page.run('T.s.money.construction');
    await press('Classroom Furniture');
    await page.picture('build-tabs');
    await page.run(() => T.ui.openPanel('zones'));
    await page.wait(120);
    await press('Make it: Classroom');
    await click(40, 28);
    await press('Auto Furnish');
    await click(40, 28);
    check(await page.run('Object.values(T.s.rooms).map((r) => r.use + r.works).join()') === 'classroomtrue', 'a classroom that works');
    await press('Undo'); await press('Undo');
    check(await page.run('Object.values(T.s.rooms).map((r) => r.use).join()') === '' && await page.run('T.s.money.construction') === money, 'undone');
    await page.key('y', 'KeyY', 89, 2);
    check(await page.run('Object.values(T.s.rooms).map((r) => r.use).join()') === 'classroom', 'Ctrl+Y does it again');
    check(await page.run('T.s.tool') === 'furnish', 'the tool is still picked');
    await page.click(400, 100, 'right');   // (the room panel opened by itself)
    check(await page.run('T.s.tool') === null, 'right-click puts the tool away');
    await click(40, 28);
    check(await page.run('T.ui.panels.side && T.ui.panels.side.name') === 'room', 'a click opens the room');
    await page.picture('room-panel');
    await page.key('Escape', 'Escape', 27);   // (the build panel, the room panel, then the menu)
    await page.key('Escape', 'Escape', 27);
    await page.key('Escape', 'Escape', 27);
    check(await page.run('T.ui.menuOpen'), 'Esc opens the menu');
  },
};
