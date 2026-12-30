// The Overlays menu and the names of the rooms.
module.exports['overlays: the menu, every colouring and the room names'] = async (page, check) => {
  await page.run(() => { T.open(); T.s.rollProblems = () => {}; T.minutes(140); T.s.speed = 0; T.s.questions = []; T.s.hintsSeen = HINTS.map((h) => h.key); T.s.setZone(T.s.addZone(), { grade: 9 }); T.s.paintZone([T.s.tileIndex(27, 31)], 1); T.look(39, 38, 1); });
  await page.wait(200);
  const press = async (label) => {
    const at = await page.run((label) => { const o = T.things().filter((o) => o.thing.input && (o.thing.text || '').toLowerCase().startsWith(label)).pop(); return o && [o.box.centerX, o.box.centerY]; }, label.toLowerCase());
    if (!at) throw new Error('No button ' + label);
    await page.click(...at);
    await page.wait(150);
  };
  await press('Overlays');
  await page.picture('overlay-menu');
  const names = () => page.run(() => {
    const shown = Object.values(T.s.roomLabels).filter((l) => l.visible).map((l) => { const b = l.getBounds(); return [b.x, b.y, b.right, b.bottom, l.text]; });
    let over = 0;
    shown.forEach((a, n) => shown.slice(n + 1).forEach((b) => { if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) over++; }));
    return { shown: shown.length, all: Object.values(T.s.roomLabels).length, over };
  });
  for (const zoom of [0.5, 0.7, 1, 2]) {
    await page.run((z) => T.look(39, 38, z), zoom);
    await page.wait(100);
    const n = await names();
    check(n.over === 0 && n.shown >= (zoom >= 1 ? n.all : 5), 'names at zoom ' + zoom + ': ' + JSON.stringify(n));
  }
  await page.run(() => T.look(39, 38, 1));
  await press('Room names');
  check((await names()).shown === 0, 'the names are gone');
  await press('Room names');
  for (const [key, label] of await page.run(() => Object.entries(OVERLAYS).map(([k, o]) => [k, o.label]))) {
    await press(label);
    check(await page.run('T.s.mapOverlay') === key, 'picked ' + label);
    await page.picture('overlay-' + key);
    for (const w of await page.run('T.audit()')) check(false, key + ': ' + w);
  }
  await page.key('o', 'KeyO', 79);
  check(!(await page.run('T.ui.overlayMenuOpen')), 'O closes the menu');
  await page.key('o', 'KeyO', 79);
  await press(await page.run('OVERLAYS[T.s.mapOverlay].label'));
  check(await page.run('T.s.mapOverlay') === null, 'the same one again: off');
  await page.key('Escape', 'Escape', 27);
  check(!(await page.run('T.ui.overlayMenuOpen')) && !(await page.run('T.ui.menuOpen')), 'Esc closes it');
};
