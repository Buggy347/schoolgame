// Saving: everything comes back, and the game goes on.
const start = async (page, check) => {
  await page.until('game.scene.isActive("Start")');
  await page.picture('start');
  await page.key('x', 'KeyX', 88);
  check((await page.run('game.scene.getScene("Start").args.name')).endsWith('x'), 'typing the name');
  await page.click(400, 190);
};
start.ownStart = true;

module.exports = {
  'save: save, load, save again gives the same': async (page, check) => {
    const first = await page.run(() => {
      T.open();
      T.days(3);
      T.until(() => T.s.minute > 700);
      const text = JSON.stringify(T.s.snapshot().data);
      T.s.saveTo('schoolgame-save-1');
      T.s.toStartScreen();
      return text;
    });
    await page.until('game.scene.isActive("Start")');
    await page.run(() => { const st = game.scene.getScene('Start'); st.goOn(openSlot('schoolgame-save-1')); });
    await page.until('T.s.scene.isActive() && T.ui.ready');
    const second = await page.run(() => { T.s.noAutosave = true; return JSON.stringify(T.s.snapshot().data); });
    if (first !== second) {
      const a = JSON.parse(first), b = JSON.parse(second);
      const keys = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
      check(false, 'different after loading: ' + keys.join(', '));
    }
    check(first.length > 10000, 'there is something in it: ' + first.length);
    page.report('save size: ' + Math.round(first.length / 1024) + ' KB');
    const after = await page.run(() => { T.days(2); T.until(() => T.s.minute > PERIODS[4].start + 15);   /* (everyone sits by then) */ return { day: T.s.day, here: T.s.students.length, late: T.s.attendance.lateClasses, problems: T.s.studentTrouble() }; });
    check(after.day === 6 && after.problems.length === 0, 'it goes on: ' + JSON.stringify(after));
    await page.key('Escape', 'Escape', 27);
    await page.wait(200);
    await page.run(() => { T.s.questions = []; T.ui.closeWindow(true); T.ui.openMenu(); T.ui.fillSavePage(); T.ui.showMenuPage('save'); });
    await page.picture('menu-save');
  },
  'start screen: type a name and begin': start,
};
