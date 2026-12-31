// The whole interface: every button is clicked with the real mouse, in every
// window, tab and panel. Each must do something, without errors, and no texts
// may overlap or be cut off.

// What to open: [name, slot ('' = a window), how to open it].
const start = {
  planning: () => { T.build(); T.s.hintsSeen = HINTS.map((h) => h.key); },
  school: () => {
    T.open();
    T.s.hintsSeen = HINTS.map((h) => h.key);
    T.until(() => T.s.year === 2 && T.s.day === 8 && T.s.minute > 600 || T.s.phase === 'summer');
    if (T.s.phase === 'summer') { T.s.finishSummer(); while (T.s.asking()) T.answer(); T.until(() => T.s.day === 8 && T.s.minute > 600); }
    T.s.setSpeed(0);
    T.s.money.construction = 400000;
    // No plans and no crews, for a clean start.
    window.clean = () => {
      T.s.projects.slice().forEach((p) => T.s.stopProject(p));
      if (T.s.draft) T.s.dropDraft();
      T.s.cancelOrders();
      T.s.money.construction = 400000;
    };
    T.s.problems.slice().forEach((p) => T.s.closeProblem(p));
  },
};
const plus = (tab, more = {}) => ['plus: ' + tab + Object.keys(more).join(' '), '', (tab, more) => {
  const a = Object.assign({ tab: tab }, more);
  if (a.person === 'student') a.person = T.s.students[3].id;
  if (a.person === 'staff') a.person = T.s.staff[1].id;
  if (a.lesson) a.lesson = T.s.lessons[3].id;
  T.ui.openWindow('plus', a);
}, tab, more];
const BUILD_GROUPS = ['walls', 'floors', 'fences', 'classroom', 'seating', 'office', 'kitchen', 'utility', 'storage'];
const ZONE_GROUPS = ['teaching', 'offices', 'shared', 'care'];
const AREAS = {
  planning: [
    ['checklist', 'side', () => T.ui.openPanel('checklist')],
    ['room', 'side', () => T.ui.openPanel('room', { tile: T.s.tileIndex(27, 31) })],
    ['room choosing', 'side', () => T.ui.openPanel('room', { tile: T.s.tileIndex(27, 31), choosing: true })],
    plus('staff'),
    ['wings empty', 'bottom', () => { T.s.startZones(); T.ui.openPanel('zones', { tab: 'wings' }); }],
    ['wings', 'bottom', () => { T.s.startZones(); T.s.setZone(T.s.addZone(), { grade: 9 }); T.s.addZone(); T.s.paintZone([T.s.tileIndex(27, 31)], 1); T.s.zoneId = 1; T.ui.openPanel('zones', { tab: 'wings' }); }],
    ['dev tools', '', () => T.ui.openWindow('dev')],
  ],
  // (A page for every group; then every room's page, for its texts.)
  building: BUILD_GROUPS.map((g) => ['build ' + g, 'bottom', (g) => T.ui.openPanel('build', { group: g }), g])
    .concat(ZONE_GROUPS.map((g) => ['zoning ' + g, 'bottom', (g) => T.ui.openPanel('zones', { tab: g }), g])),
  students: [plus('home'), plus('students'), plus('students', { person: 'student' })],
  schedule: [plus('schedule'), plus('schedule', { lesson: true }), plus('students', { person: 'student', slot: 3 }), plus('scores')],
  people: [plus('staff', { list: 'team' }), ['vacant', '', () => { T.s.staff.filter((p) => ['cook', 'custodian'].includes(p.role) || p === T.s.staff.find((o) => o.role === 'teacher')).forEach((p) => T.s.leaveStaff(p)); T.ui.openWindow('plus', { tab: 'staff' }); }],
    ['vacant applicants', '', () => T.ui.openWindow('plus', { tab: 'staff', list: 'applicants', need: { role: 'cook', label: 'Cook' } })], plus('staff', { list: 'applicants' }), plus('staff', { person: 'staff' }), plus('staff', { person: 'staff', sure: true }),
    ...['students', 'staff', 'town'].map((g) => ['approval ' + g, '', (g) => T.ui.openWindow('approval', { group: g }), g])],
  money: [
    ...['now', 'next', 'votes'].map((t) => ['budget ' + t, '', (t) => T.ui.openWindow('budget', { tab: t }), t]),
    ['email', '', () => { T.s.emails = []; ['homework', 'supplies', 'spirit'].forEach((k) => T.s.sendEmail(k)); T.s.answerEmail(T.s.emails[2], 0); T.ui.openWindow('email'); }],
    ['building', '', () => { T.s.ownWings().forEach((w) => { w.systems.roof = 30; }); T.ui.openWindow('building'); }],
  ],
  projects: [
    ['project empty', 'side', () => { clean(); T.ui.openPanel('project'); }],
    ['project draft', 'side', () => { clean(); T.use('wall', 27, 29, 27, 33); T.ui.openPanel('project'); }],
    ['project draft gaps', 'side', () => { clean(); T.use('remove', 31, 29, 31, 34); T.ui.openPanel('project'); }],
    ['project movers', 'side', () => { clean(); T.use('sofa', 45, 37); T.ui.openPanel('project'); }],
    ['project running', 'side', () => { clean(); T.use('wing', 26, 14, 34, 22); T.s.startProject(); T.ui.openPanel('project'); }],
    ['room', 'side', () => T.ui.openPanel('room', { tile: T.s.tileIndex(35, 31) })],
  ],
  tools: [
    ['build', 'bottom', () => { clean(); T.ui.openPanel('build'); }],
    ['build classroom', 'bottom', () => { clean(); T.ui.openPanel('build', { group: 'classroom' }); }],
    ['zoning', 'bottom', () => { clean(); T.ui.openPanel('zones'); }],
    ['wings', 'bottom', () => { T.s.startZones(); T.s.addZone(); T.ui.openPanel('zones', { tab: 'wings' }); }],
    ['dev tools', '', () => T.ui.openWindow('dev')],
  ],
};

// Buttons that may do nothing: the picked tab again, or grey ones.
const quiet = (b) => ['locked', 'picked'].includes(b.state);

const crawl = (area) => async (page, check) => {
  await page.run(['planning', 'building'].includes(area) ? start.planning : start.school);
  let clicked = 0;
  const seen = new Set();
  const tabs = new Set();   // (PlusSchool's tabs are on all its pages: once is enough)
  for (const [name, slot, open, ...args] of AREAS[area]) {
    const show = async () => {
      await page.run(() => { T.ui.closeWindow(true); T.ui.closePanel('side'); T.ui.closePanel('bottom'); T.s.setTool(null); T.s.questions = []; if (T.s.speed) T.s.setSpeed(0); });
      await page.run(open, ...args);
      await page.wait(60);
    };
    await show();
    await page.picture('ui-' + area + '-' + name.replace(/\W+/g, '-'));
    for (const w of await page.run('T.audit()')) check(false, name + ': ' + w);
    const count = (await page.run((slot) => T.clickables(slot).length, slot));
    check(count > 0 || name === 'checklist', name + ': no buttons');
    for (let k = 0, rows = 0; k < count; k++) {
      if (k > 0) await show();
      const b = (await page.run((slot) => T.clickables(slot), slot))[k];
      if (!b || (b.label === 'row' && ++rows > 2)) continue;   // (table rows are all the same)
      const id = b.label === '✕' ? 'x' + name : name + b.label;
      if (seen.has(id) && b.label !== 'row') continue;
      if (name.startsWith('plus') && ['Home', 'Students', 'Staff', 'Schedule', 'Test Scores'].includes(b.label)) {
        if (tabs.has(b.label)) continue;
        tabs.add(b.label);
      }
      seen.add(id);
      const before = await page.run('T.sign()');
      const errors = page.errors.length;
      await page.click(b.x, b.y);
      await page.wait(40);
      clicked++;
      check(page.errors.length === errors, name + ': "' + b.label + '" gives an error');
      if (!quiet(b)) {
        check(await page.run('T.sign()') !== before, name + ': "' + b.label + '" does nothing');
      }
      for (const w of await page.run('T.audit()')) check(false, name + ' > "' + b.label + '": ' + w);
    }
  }
  page.report(clicked + ' buttons clicked');
};
for (const area of Object.keys(AREAS)) {
  module.exports['interface: every button, ' + area] = crawl(area);
}
