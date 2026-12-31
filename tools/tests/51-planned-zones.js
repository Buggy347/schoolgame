// Zones for rooms that aren't built yet: they say what's missing, and become
// the room by themselves once it's closed in.

module.exports = {
  'zones: plan a room on the grass, then build it': async (page, check) => {
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      const zones = () => Object.values(s.sketches);
      const lacks = () => zones().map((z) => z.use + ': ' + s.sketchLacks(z).join(','));
      const money = s.money.construction;
      s.setTool('room-lab');
      s.drag = { x: 20, y: 20 };
      const end = s.tileUnderPointer;
      s.tileUnderPointer = () => ({ x: 27, y: 25 });   // (as if the mouse was let go there)
      s.updateBuilding();
      s.tileUnderPointer = end;
      s.setTool(null);
      out.panel = [T.ui.panels.side && T.ui.panels.side.name, T.clickables('side').map((b) => b.label).filter((l) => /^need/.test(l)).join()];
      s.drawOverlay();
      out.label = Object.values(s.roomLabels).map((l) => l.text).join('|');
      out.check = s.openingChecklist().length;
      out.free = s.money.construction === money;
      T.use('room-classroom', 28, 20, 35, 25);   // right next to it
      out.grass = lacks();
      s.undo(); out.undone = zones().length; s.redo(); out.redone = zones().length;
      const saved = s.snapshot();
      s.restore(saved);
      out.saved = zones().length;
      out.checkText = s.openingChecklist().map((c) => c.text).find((t) => /^Classrooms/.test(t));
      T.use('room-office', 30, 22); out.changed = lacks()[1]; s.undo();
      // Walls around both, and a floor: still one space.
      T.use('vinyl', 19, 19, 36, 26);
      out.floor = lacks();
      T.use('wall', 19, 19, 36, 19); T.use('wall', 19, 26, 36, 26); T.use('wall', 19, 20, 19, 25); T.use('wall', 36, 20, 36, 25);
      out.shell = lacks();
      out.shellUse = s.roomAt(22, 22).use;
      T.use('wall', 28, 20, 28, 25);
      out.left = zones().length;
      out.rooms = [s.roomAt(22, 22).use, s.roomAt(32, 22).use, s.roomAt(22, 22).water, s.roomAt(22, 22).missing[0]];
      s.undo();
      out.back = [zones().length, s.roomAt(22, 22).use];
      s.redo();
      // Opened up: a zone again.
      T.use('removewalls', 36, 22);
      out.opened = lacks();
      T.use('wall', 36, 22);
      out.closed = [zones().length, s.roomAt(32, 22).use];
      // Part of a big hallway.
      T.use('vinyl', 40, 10, 60, 24);
      T.use('wall', 40, 10, 60, 10); T.use('wall', 40, 24, 60, 24); T.use('wall', 40, 11, 40, 23); T.use('wall', 60, 11, 60, 23);
      T.use('room-classroom', 41, 11, 48, 16);
      out.part = [s.roomAt(55, 20).use, ...lacks()];
      T.use('room-hall', 44, 13);
      out.gone = zones().length;
      T.use('room-classroom', 41, 11, 48, 16);
      T.use('wall', 41, 17, 49, 17); T.use('wall', 49, 11, 49, 16); T.use('door', 45, 17);
      out.inHall = [s.roomAt(44, 13).use, s.roomAt(55, 20).use, zones().length];
      out.tiny = s.toolChanges('room-classroom', s.boxTiles(5, 5, 5, 5)).why;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.panel[0] === 'room' && /need floor,need walls,need door/.test(r.panel[1]), 'the panel lists what is missing: ' + r.panel);
    check(/needs floor, walls, door/i.test(r.label), 'so does the map: ' + r.label);
    check(r.free && r.grass.join('|') === 'lab: a floor,walls,a door|classroom: a floor,walls,a door', 'free, on grass: ' + r.grass);
    check(r.undone === 1 && r.redone === 2 && r.saved === 2, 'undo, redo, save');
    check(/your zone needs a floor/.test(r.checkText), 'the first-day list: ' + r.checkText);
    check(/^office/.test(r.changed), 'a click changes its use: ' + r.changed);
    check(r.floor.join('|') === 'lab: walls,a door|classroom: walls,a door' && r.shell.join('|') === r.floor.join('|') && !r.shellUse, 'floor and shell: ' + r.shell);
    check(r.left === 0 && r.rooms.join() === 'lab,classroom,true,a door', 'they become rooms, with water: ' + r.rooms);
    check(r.back[0] === 2 && !r.back[1], 'and back with undo: ' + r.back);
    check(r.opened.join() === 'classroom: walls,a door' && r.closed.join() === '0,classroom', 'opened up and closed again: ' + r.opened + ' ' + r.closed);
    check(!r.part[0] && r.part.length === 2 && r.gone === 0 && r.inHall.join() === 'classroom,,0', 'a part of a hallway: ' + r.part + ' / ' + r.inHall);
    check(/Drag a box/.test(r.tiny), 'a click on grass explains: ' + r.tiny);
  },

  'zones: plan a room after opening day, and a crew builds it': async (page, check) => {
    await page.run(`T.open(); T.s.rollProblems = () => {}; T.s.setAuto(true); while (T.s.asking()) T.answer(); T.s.hintsSeen = HINTS.map((h) => h.key);`);
    const r = await page.run(() => {
      const s = T.s;
      const out = {};
      const free = (x, y) => s.boxTiles(x, y, x + 9, y + 8).every((i) => !s.floors[i] && !s.buildings[i] && !s.isSchoolPath(s.tileX(i), s.tileY(i)));
      let at = null;
      for (let y = 1; y < MAP_HEIGHT - 10 && !at; y++) for (let x = 1; x < MAP_WIDTH - 11 && !at; x++) if (free(x, y)) at = [x, y];
      const [x, y] = at;
      s.money.construction = 900000;
      T.use('room-lab', x + 1, y + 1, x + 8, y + 7);
      out.zone = [Object.values(s.sketches).length, !!s.draft];
      T.use('vinyl', x, y, x + 9, y + 8);
      T.use('wall', x, y, x + 9, y); T.use('wall', x, y + 8, x + 9, y + 8); T.use('wall', x, y + 1, x, y + 7); T.use('wall', x + 9, y + 1, x + 9, y + 7);
      const room = () => s.plannedRoomAt(s.tileIndex(x + 4, y + 4));
      out.planned = [room().use, room().water];
      s.undo();
      out.undone = [room() && room().use, Object.values(s.sketches).length];
      s.redo();
      T.use('door', x + 4, y + 8);
      out.still = Object.values(s.sketches).length;
      s.drawOverlay();
      out.label = Object.values(s.roomLabels).map((l) => l.text).filter((t) => /planned/i.test(t)).join();
      s.addTempWalls();
      s.startProject();
      s.drawOverlay();
      out.building = s.sketchLacks(Object.values(s.sketches)[0]).length;
      T.until(() => s.projects.length === 0, 30);
      out.built = [s.roomAt(x + 4, y + 4).use, s.roomAt(x + 4, y + 4).water, Object.values(s.sketches).length];
      // A plan that was started without a use: a zone that waited for it gets the room in the end.
      const spot = s.tileIndex(x + 4, y + 4);
      s.boxTiles(x, y, x + 9, y + 8).forEach((i) => { s.useAt[i] = null; });
      s.findRooms();
      s.makeSketch('library', s.boxTiles(x + 1, y + 1, x + 8, y + 7));
      s.needDraft().phases[0].changes = { [s.tileIndex(x + 1, y + 1)]: { cover: 'carpet' } };
      s.draftChanged();
      s.startProject();
      T.until(() => s.projects.length === 0, 30);
      out.after = s.seen(spot, 'use');
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.after === 'library', 'a zone that waited for a crew: ' + r.after);
    check(r.zone.join() === '1,false', 'only a zone, no plan: ' + r.zone);
    check(r.planned.join() === 'lab,true', 'the plan takes its use: ' + r.planned);
    check(!r.undone[0] && r.undone[1] === 1 && r.still === 1 && /Lab \(planned\)/i.test(r.label), 'undo, and the name: ' + r.undone + ' ' + r.label);
    check(r.building === 0, 'being built: it needs nothing more');
    check(r.built.join() === 'lab,true,0', 'built: ' + r.built);
  },

  'zones: with the mouse': async (page, check) => {
    await page.run(() => { T.look(44, 27, 1); T.s.hintsSeen = HINTS.map((h) => h.key); T.ui.openPanel('zones'); });
    await page.wait(200);
    const press = async (part, label) => {
      const at = await page.run((p, l) => T.clickables(p).find((b) => b.label.toLowerCase() === l), part, label.toLowerCase());
      if (!at) throw new Error('No button ' + label);
      await page.click(at.x, at.y);
      await page.wait(150);
    };
    const tile = async (x, y) => page.run((x, y) => { const c = T.s.cameras.main; return [(x * 32 + 16 - c.worldView.x) * T.s.viewZoom(), (y * 32 + 16 - c.worldView.y) * T.s.viewZoom()]; }, x, y);
    const drag = async (x0, y0, x1, y1) => { await page.drag(...await tile(x0, y0), ...await tile(x1, y1)); await page.wait(200); };
    const zones = () => page.run('Object.values(T.s.sketches).map((z) => z.use + z.tiles.length).join()');
    await press('bottom', 'Make it: Classroom');
    await drag(36, 21, 40, 26);
    check(await zones() === 'classroom30', 'a zone on the grass: ' + await zones());
    await press('bottom', 'Make it: Science Lab');
    await drag(42, 21, 46, 26);
    check(await zones() === 'classroom30,lab30', 'and one next to it: ' + await zones());
    check(await page.run('T.ui.panels.side && T.ui.panels.side.name') === 'room', 'its panel opens');
    await page.picture('zones-grass');
    const overlaps = await page.run(() => { const boxes = Object.values(T.s.roomLabels).filter((l) => l.visible); return [boxes.length, T.audit ? T.audit().join('; ') : '']; });
    check(overlaps[0] === 2, 'both names show: ' + overlaps[0]);
    check(!overlaps[1], 'the panels: ' + overlaps[1]);
    // The list leads to the tools.
    await press('side', 'need walls');
    check(await page.run('T.s.tool') === 'wall', 'the walls: ' + await page.run('T.s.tool'));
    await drag(35, 20, 47, 20); await drag(35, 27, 47, 27); await drag(35, 20, 35, 27); await drag(47, 20, 47, 27); await drag(41, 20, 41, 27);
    await page.run(() => T.ui.openPanel('checklist'));
    await page.wait(150);
    await page.picture('zones-walls');
    await page.run(() => T.ui.openPanel('build', { group: 'floors' }));
    await page.wait(150);
    await press('bottom', 'Vinyl floor');
    await drag(35, 20, 47, 27);
    await page.run('T.s.setTool(null)');
    const rooms = await page.run('Object.values(T.s.rooms).map((r) => r.use).sort().join()');
    check(rooms === 'classroom,lab' && await zones() === '', 'floor and walls: they are rooms now: ' + rooms + ' ' + await zones());
    await page.click(...await tile(45, 23));
    await page.wait(150);
    await page.picture('zones-rooms');
    await page.key('z', 'KeyZ', 90, 2);
    await page.wait(150);
    check(await zones() === 'classroom30,lab30', 'Ctrl+Z: zones again: ' + await zones());
  },
};
