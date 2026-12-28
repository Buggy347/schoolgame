// Planning: building within the fund, undoing for free, opening.
module.exports = {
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
    check(r.wing === 1200000 - 180000, 'a 12 x 10 wing should cost 180,000: ' + r.wing);
    check(r.wall === r.wing - 8 * 150, 'inside walls: ' + r.wall);
    check(r.undone === r.wing && r.empty === r.start, 'undoing gives everything back');
    check(!r.tooBig && !r.onPath && !r.deskOnGrass && !r.open, 'things that should be refused: ' + JSON.stringify(r));
    check(r.clockStill, 'the clock stands still');
  },
  'planning: a first school fits the fund and opens': async (page, check) => {
    const r = await page.run(() => {
      T.build();
      return { left: T.s.money.construction, list: T.s.openingChecklist(), rooms: Object.values(T.s.rooms).filter((r) => r.use).map((r) => [r.use, r.works, r.seats.length, r.missing]) };
    });
    const share = 1 - r.left / 1200000;
    check(share > 0.7 && share < 0.9, 'the first school should cost 70-90% of the fund: ' + Math.round(share * 100) + '%');
    check(r.list.every((c) => c.ok), 'checklist: ' + JSON.stringify(r.list));
    check(r.rooms.every((x) => x[1]), 'rooms: ' + JSON.stringify(r.rooms));
    await page.run(() => T.look(39, 38, 0.75));
    await page.picture('planning');
    const opened = await page.run(() => T.s.openSchool());
    check(opened, 'opens');
  },
  'planning: with the mouse': async (page, check) => {
    await page.run(() => T.look(39, 30, 1));
    await page.wait(100);
    await page.key('b', 'KeyB', 66);
    const at = await page.run(() => { const b = T.ui.panels.bottom.container.list.find((o) => o.text && o.text.startsWith('New Wing')); return { x: T.ui.panels.bottom.x + b.x + 10, y: T.ui.panels.bottom.y + b.y + 8 }; });
    await page.click(at.x, at.y);
    check(await page.run('T.s.tool') === 'wing', 'the wing tool is picked');
    await page.drag(250, 150, 450, 330);
    await page.wait(200);
    check(await page.run('Object.values(T.s.rooms).filter((r) => !r.foreign).length') === 1, 'a wing was drawn');
    await page.click(500, 150, 'right');
    check(await page.run('T.s.tool') === null, 'right-click puts the tool away');
    await page.click(350, 240);
    await page.wait(150);
    check(await page.run('T.ui.panels.side && T.ui.panels.side.name') === 'room', 'a click opens the room');
    await page.picture('room-panel');
    await page.key('Escape', 'Escape', 27);   // (the build panel, the room panel, then the menu)
    await page.key('Escape', 'Escape', 27);
    await page.key('Escape', 'Escape', 27);
    check(await page.run('T.ui.menuOpen'), 'Esc opens the menu');
  },
};
