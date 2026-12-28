// A new player's first minutes, with clicks only: build the example, hire,
// open, watch the first morning, answer what comes up.
module.exports['first minutes: with the mouse only'] = async (page, check) => {
  const press = async (label) => {
    const at = await page.run((label) => {
      const found = T.things().filter((o) => o.thing.type === 'Text' && o.thing.input && o.thing.text.startsWith(label)).pop();
      return found ? { x: found.box.centerX, y: found.box.centerY } : null;
    }, label);
    check(at, 'a button "' + label + '"');
    if (at) await page.click(at.x, at.y);
    await page.wait(150);
  };
  await page.wait(800);
  check(await page.run('T.ui.hint && T.ui.hint.key') === 'wing', 'the first hint shows');
  await page.picture('first-1');
  await press('Build an Example');
  check(await page.run('T.s.ownWings().length') === 1, 'the example is built');
  await page.wait(700);
  check(await page.run('T.ui.hint && T.ui.hint.key') === 'staff', 'the hint about staff: ' + await page.run('T.ui.hint && T.ui.hint.key'));
  await page.picture('first-2');
  await press('Staff (H)');
  await press('Hire Everyone Needed');
  await press('✕');
  await page.wait(700);
  await page.picture('first-3');
  await press('Open School');
  check(await page.run('T.s.phase') === 'school', 'the school is open');
  await page.wait(300);
  await page.picture('first-4');
  await press('OK');
  check(!(await page.run('T.s.asking()')), 'the first question is answered');
  await press('8×');
  await page.wait(6000);
  const r = await page.run(() => ({ minute: T.s.minute, here: T.s.students.filter((s) => s.here).length }));
  check(r.minute > 440 && r.here > 20, 'the first morning: ' + JSON.stringify(r));
  await page.picture('first-5');
};
