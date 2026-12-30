// A new player's first minutes, with clicks only: the example school from the
// dev tools, hire for the vacant jobs, open, watch the first morning, answer what comes up.
module.exports['first minutes: with the mouse only'] = async (page, check) => {
  const press = async (label) => {
    const at = await page.run((label) => {
      const found = T.things().filter((o) => o.thing.input && (o.thing.text || o.thing.name || '').toLowerCase().startsWith(label.toLowerCase())).pop();
      return found ? { x: found.box.centerX, y: found.box.centerY } : null;
    }, label);
    check(at, 'a button "' + label + '"');
    if (at) await page.click(at.x, at.y);
    await page.wait(150);
  };
  await page.wait(800);
  check(await page.run('T.ui.hint && T.ui.hint.key') === 'wing', 'the first hint shows');
  await page.picture('first-1');
  await page.key('`', 'Backquote', 192);
  await page.wait(100);
  await page.picture('first-dev');
  await press('Build an Example');
  await page.key('`', 'Backquote', 192);
  check(await page.run('T.s.ownWings().length') === 1, 'the example is built');
  await page.until("T.ui.hint && T.ui.hint.key === 'staff'", 5000).catch(() => {});
  check(await page.run('T.ui.hint && T.ui.hint.key') === 'staff', 'the hint about staff: ' + await page.run('T.ui.hint && T.ui.hint.key'));
  await page.picture('first-2');
  await press('PlusSchool');
  await page.picture('first-vacant');
  // For every vacant job: see who could do it, and hire the first one.
  for (let n = 0; n < 20 && await page.run('T.s.hiringNeeds().length') > 0; n++) {
    if (!(await page.run('!!T.ui.window.args.need'))) await press('See Applicants');
    const row = await page.run(() => T.clickables().find((b) => b.label === 'row'));
    check(row, 'an applicant for the vacant job');
    if (!row) break;
    await page.click(row.x, row.y);
    await page.wait(100);
  }
  check(await page.run('T.s.hiringNeeds().length') === 0, 'every job is taken');
  check(await page.run('T.ui.window.args.list') === 'team', 'back to the team');
  // The year's classes: a master schedule, then the students.
  await press('Schedule');
  await press('Suggest a');
  await page.picture('first-master');
  await press('Assign Students');
  check(await page.run('T.s.fullSchedules()') === 40, 'everyone has a full day');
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
