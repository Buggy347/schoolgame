// Other window sizes: the game fills the window with real pixels (so nothing
// is blurry), no text overlaps, and a resize while playing changes nothing.

const SIZES = [
  ['1920x1080', 1920, 1080, 1], ['1366x768', 1366, 768, 1], ['ultrawide', 2560, 1080, 1],
  ['tall', 900, 1100, 1], ['zoomed', 1536, 864, 1.25], ['tiny', 700, 500, 1],
];

// Does the picture have exactly the window's pixels?
const sharp = async (page, check, name) => {
  const r = await page.run(() => {
    const box = game.canvas.getBoundingClientRect();
    return { have: [game.canvas.width, game.canvas.height], want: [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio],
      box: [box.left, box.top, box.width, box.height], window: [innerWidth, innerHeight], view: [VIEW_WIDTH, VIEW_HEIGHT] };
  });
  const near = (a, b) => Math.abs(a - b) <= 1.5;
  check(near(r.have[0], r.want[0]) && near(r.have[1], r.want[1]), name + ': the picture has ' + r.have + ' pixels, the window ' + r.want);
  check(near(r.box[0], 0) && near(r.box[1], 0) && near(r.box[2], r.window[0]) && near(r.box[3], r.window[1]), name + ': the picture lies at ' + r.box + ' in ' + r.window);
  return r.view;
};

for (const [name, width, height, ratio] of SIZES) {
  const run = async (page, check) => {
    page.report('view ' + (await sharp(page, check, name)).map(Math.round).join(' x '));
    await page.run(() => { T.open(); T.s.rollProblems = () => {}; T.minutes(130); T.s.speed = 0; T.s.questions = []; T.s.hintsSeen = HINTS.map((h) => h.key); T.s.addZone(); });
    const steps = [
      ['map', () => { T.ui.closeWindow(true); T.ui.closePanel('side'); T.ui.closePanel('bottom'); }],
      ['overlays', () => T.ui.showOverlayMenu(true)],
      ['overlay noise', () => { T.s.pickOverlay('noise'); T.ui.showOverlayMenu(false); }],
      ['construction', () => T.ui.toggleConstruction()],
      ['wings', () => { T.ui.closePanel('side'); T.ui.openPanel('zones', { tab: 'wings' }); }],
      ['zoning', () => T.ui.openPanel('zones', { tab: 'teaching' })],
      ['staff', () => { T.ui.closePanel('bottom'); T.ui.openWindow('plus', { tab: 'staff' }); }],
      ['schedule', () => T.ui.openWindow('plus', { tab: 'schedule' })],
      ['budget', () => T.ui.openWindow('budget', {})],
      ['approval', () => T.ui.openWindow('approval', {})],
      ['building', () => T.ui.openWindow('building', {})],
      ['dev', () => T.ui.openWindow('dev', {})],
      ['menu', () => { T.ui.closeWindow(true); T.ui.openMenu(); }],
    ];
    for (const [step, open] of steps) {
      await page.run(open);
      await page.wait(150);
      for (const w of await page.run('T.audit()')) check(false, step + ': ' + w);
      await page.picture('size-' + name + '-' + step);
    }
    // The Construction tab with its panels, before opening day and after: nothing lies over anything.
    for (const planning of [false, true]) {
      await page.run((planning) => { T.ui.closeMenu(); if (planning) T.s.phase = 'planning'; T.ui.closePanel('side'); T.ui.openPanel('build'); if (!planning) T.ui.openPanel('project'); }, planning);
      for (const group of ['walls', 'floors', 'classroom', 'utility']) {
        await page.run((group) => { T.ui.panels.bottom.args.group = group; T.ui.pageOld = true; }, group);
        await page.wait(120);
        const where = (planning ? 'planning ' : 'build ') + group;
        for (const w of await page.run('T.audit()')) check(false, where + ': ' + w);
        const over = await page.run(() => { const { side, bottom } = T.ui.panels; return side && side.x < bottom.x + bottom.width ? Math.round(side.y + side.height - bottom.y) : 0; });
        check(over <= 0, where + ': the panel at the side covers the tools by ' + over);
        if (group === 'classroom') await page.picture('size-' + name + '-' + where.replace(' ', '-'));
      }
    }
  };
  run.options = { width, height, ratio };
  module.exports['sizes: ' + name] = run;
}

// Change the window while playing, with things open.
module.exports['sizes: a resize while playing'] = async (page, check) => {
  await page.run(() => { T.open(); T.s.rollProblems = () => {}; T.minutes(130); T.s.speed = 0; T.s.questions = []; T.s.hintsSeen = HINTS.map((h) => h.key); T.look(40, 38); T.ui.toggleConstruction(); T.s.setTool('wall'); });
  await page.wait(300);
  const state = () => page.run(() => ({ school: JSON.stringify(T.s.snapshot().data), tool: T.s.tool, side: T.ui.panels.side && T.ui.panels.side.name, bottom: T.ui.panels.bottom && T.ui.panels.bottom.name,
    window: T.ui.window && T.ui.window.name, tab: T.ui.window && T.ui.window.args.tab, at: [T.s.cameras.main.midPoint.x, T.s.cameras.main.midPoint.y].map(Math.round) }));
  const before = await state();
  for (const [w, h, ratio] of [[1700, 900, 1], [900, 700, 1], [1536, 864, 1.25], [1200, 864, 1]]) {
    await page.resize(w, h, ratio);
    await sharp(page, check, w + ' x ' + h);
    const now = await state();
    for (const key of ['school', 'tool', 'side', 'bottom']) check(now[key] === before[key], w + ' x ' + h + ': another ' + key + (key === 'school' ? '' : ': ' + now[key]));
    for (const p of await page.run('T.audit()')) check(false, w + ' x ' + h + ': ' + p);
  }
  const back = await state();
  check(Math.hypot(back.at[0] - before.at[0], back.at[1] - before.at[1]) < 40, 'the camera moved: ' + before.at + ' to ' + back.at);
  await page.run(() => { T.s.setTool(null); T.ui.openWindow('plus', { tab: 'schedule' }); });
  await page.resize(1500, 800, 1);
  const after = await state();
  check(after.window === 'plus' && after.tab === 'schedule', 'the same window stays open: ' + after.window + ' ' + after.tab);
  // A click still lands where it's seen.
  const hit = await page.run(() => { const b = T.clickables().find((o) => o.label === 'Test Scores'); return b; });
  check(hit, 'a tab to click');
  if (hit) await page.click(hit.x, hit.y);
  check((await state()).tab !== 'schedule', 'clicks land right after a resize');
  await page.picture('size-after-resize');
};
