// A school with 150 students: does it stay fast, and does the save fit?
const big = async (page, check) => {
  const setup = await page.run(() => {
    const s = T.s;
    s.canAfford = () => true;
    T.build();
    for (let k = 0; k < 4; k++) T.module();
    for (let k = 0; k < 6; k++) T.use('portable', 14 + (k % 2) * 10, 1 + Math.floor(k / 2) * 9);
    if (!s.openSchool()) throw new Error('Not open');
    delete s.canAfford;
    s.money.running = 3000000;
    while (s.students.length < 150) s.makeStudent(9 + s.students.length % 4).since = s.year;
    s.phase = 'summer';   // (so everything is planned again)
    s.classSize = 16;   // (the rooms have 17 seats)
    s.newApplicants(30);
    s.hireSuggested(40);
    s.phase = 'school';
    s.students.forEach((x) => { x.arrived = ALL_PERIODS.map(() => null); });
    s.setAuto(true);
    // One whole day as fast as it goes, then the second day's first lunch, when the most people walk.
    const started = performance.now();
    T.until(() => s.day === 2);
    const day = performance.now() - started;
    T.until(() => s.minute >= 617);
    T.look(39, 34, 0.5);
    s.setSpeed(4);
    return { students: s.students.length, staff: s.staff.length, classrooms: s.roomsFor('classroom').length,
      sitting: s.students.filter((x) => x.seat || x.sitting).length, dayMs: Math.round(day), save: Math.round(JSON.stringify(s.snapshot()).length / 1024) };
  });
  const frames = await page.run(() => new Promise((done) => {
    const times = [];
    let walking = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      times.push(now - last);
      last = now;
      if (T.s.asking()) T.answer();
      walking = Math.max(walking, T.s.students.filter((x) => x.path && x.path.length || x.walking || x.moving).length);
      if (times.length < 400) requestAnimationFrame(tick);
      else {
        times.sort((a, b) => a - b);
        done({ walking, until: T.s.minute, average: times.reduce((a, b) => a + b, 0) / times.length, slow: times[Math.floor(times.length * 0.95)], worst: times[times.length - 1] });
      }
    };
    requestAnimationFrame(tick);
  }));
  // How long the game's own work takes in a frame, without the drawing.
  const work = await page.run(() => { const s = T.s; const t = performance.now(); for (let k = 0; k < 300; k++) { s.step(66); if (s.asking()) T.answer(); } return (performance.now() - t) / 300; });
  page.report(JSON.stringify(setup) + ' ' + JSON.stringify(frames) + ' fps ' + (1000 / frames.average).toFixed(0) + ' slow frames ' + frames.slow.toFixed(1) + ' ms, worst ' + frames.worst.toFixed(1) + ' ms, own work ' + work.toFixed(2) + ' ms');
  await page.picture('big-school');
  check(setup.students >= 140, setup.students + ' students');
  check(1000 / frames.average >= 50, 'at least 50 frames a second');
  check(setup.save < 1000, 'a save under 1 MB (five fit in the browser): ' + setup.save + ' KB');
};
big.alone = true;
module.exports = { 'big school: 150 students at 4×': big };
