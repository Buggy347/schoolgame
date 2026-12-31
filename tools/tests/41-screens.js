// Every question, hint and summer screen, at each of the three UI sizes: no
// text may overlap or be cut off. Then the menu, the start screen and the keys.

const screens = (size) => {
  const run = async (page, check) => {
    const r = await page.run(() => {
      const wrong = [];
      const seen = [];
      const s = T.s;
      const look = (name) => T.audit().forEach((w) => wrong.push(name + ': ' + w));
      const see = (name) => {
        if (seen.includes(name)) return;
        seen.push(name);
        T.ui.openWindow('question');
        look(name);
        T.ui.closeWindow(true);
      };
      // Every question that comes up is looked at before it's answered.
      T.choose = (q) => {
        see(q.kind + (q.kind === 'problem' ? ' ' + s.problems.find((p) => p.id === q.args.id).kind : q.kind === 'review' ? ' ' + q.args.verdict : ''));
        return null;
      };
      const start = () => { T.ui.updateAlerts(); T.ui.updateBottomBar(); T.ui.updateTopBar(); };
      T.ui.updateWindows(); start(); look('planning');
      // The hints, one by one.
      for (const hint of HINTS) {
        T.ui.showHint(hint); T.ui.hintNext = 0; T.ui.updateHints(); if (T.ui.hint) look('hint ' + hint.key);
        if (T.ui.hint) T.ui.closeHint();
        s.hintsSeen = HINTS.map((h) => h.key);
      }
      T.build();
      T.use('locker', 28, 36, 30, 36);
      if (!s.openSchool()) throw new Error('Not open');
      T.until(() => s.day === 2 && s.minute > 500);
      for (const kind of Object.keys(PROBLEMS)) {
        for (let k = 0; k < 200 && !s.problems.some((p) => p.kind === kind); k++) { s.startProblem(kind); if (k % 20 === 19) T.minutes(10); }
        const p = s.problems.find((o) => o.kind === kind);
        if (!p) { if (kind !== 'noise') wrong.push('Never started: ' + kind); continue; }
        if (PROBLEMS[kind].options) { s.questions.unshift({ kind: 'problem', args: { id: p.id } }); see('problem ' + kind); s.questions.shift(); }
        s.closeProblem(p);
      }
      for (let k = 0; k < 14; k++) s.startProblem(Object.keys(PROBLEMS)[k % 8]);
      s.addNews('A long piece of news, that needs more than one line on the left of the screen, to see if it still fits there.', 'bad');
      start(); look('many alerts');
      s.setAuto(true);
      T.until(() => s.phase === 'summer');
      while (s.asking()) T.answer();
      start(); look('summer');
      for (const verdict of Object.keys(VERDICTS)) {
        s.questions = [{ kind: 'review', args: { verdict: verdict, overall: 29.4, year: 3, results: s.demands.map((d) => ({ met: false, text: demandText(d) + '. ' + s.demandState(d).text })) } }];
        see('review ' + verdict);
      }
      while (s.history.length < 9) s.history.push(s.history[0]);
      s.questions = [{ kind: 'over', args: {} }]; see('over');
      s.questions = [];
      for (const kind of Object.keys(SURPRISES)) {
        s.surprises = [{ id: 999, kind: kind, i: 5000, known: false, done: false }];
        s.questions = [{ kind: 'surprise', args: { project: 0, id: 999 } }]; see('surprise ' + kind);
      }
      s.surprises = [];
      s.questions = [];
      return { wrong, seen };
    });
    page.report(r.seen.length + ' questions seen: ' + r.seen.join(', '));
    for (const w of new Set(r.wrong)) check(false, w);
    for (const kind of ['demands', 'report', 'scores', 'vote', 'summer', 'review', 'over', 'surprise', 'problem']) {
      check(r.seen.some((x) => x.startsWith(kind)), 'never seen: ' + kind);
    }
    await page.wait(200);
    await page.picture('screen-' + size + '-summer');
    // The big windows and the menu at this size.
    for (const [name, open] of [['plus', () => T.ui.openWindow('plus', { tab: 'schedule' })], ['budget', () => T.ui.openWindow('budget', { tab: 'next' })],
      ['menu', () => { T.ui.closeWindow(true); T.ui.openMenu(); }], ['controls', () => T.ui.showMenuPage('controls')], ['settings', () => T.ui.showMenuPage('settings')],
      ['save', () => { T.ui.fillSavePage(); T.ui.showMenuPage('save'); }]]) {
      await page.run(open);
      await page.wait(150);
      for (const w of await page.run('T.audit()')) check(false, name + ': ' + w);
      await page.picture('screen-' + size + '-' + name);
    }
  };
  run.options = { uiSize: size };
  return run;
};
for (const size of ['normal', 'small', 'smaller']) {
  module.exports['screens: questions, hints and summer, ' + size] = screens(size);
}

// The keys, for real.
module.exports['screens: the keys'] = async (page, check) => {
  const key = (k, code, n) => page.key(k, code || 'Key' + k.toUpperCase(), n || k.toUpperCase().charCodeAt(0));
  const esc = () => key('Escape', 'Escape', 27);
  const state = () => page.run(() => ({ window: T.ui.window && T.ui.window.name, side: T.ui.panels.side && T.ui.panels.side.name, bottom: T.ui.panels.bottom && T.ui.panels.bottom.name,
    menu: T.ui.menuOpen, speed: T.s.speed, auto: T.s.auto, phase: T.s.phase }));
  // Is this window open (null: none)? A busy computer gets a second to draw it.
  const shows = async (name) => {
    for (let n = 0; n < 10 && ((await state()).window || null) !== name; n++) {
      await page.wait(100);
    }
    return ((await state()).window || null) === name;
  };
  await key('p');
  check((await state()).window === 'plus' && await page.run('T.ui.window.args.tab') === 'staff', 'PlusSchool opens at the staff while planning');
  await key('p');
  await key('`', 'Backquote', 192);
  check((await state()).window === 'dev', 'the dev tools open while planning');
  await key('`', 'Backquote', 192);
  await page.wait(100);
  check((await state()).bottom === 'build', 'the build panel is open from the start');
  await key('b');
  check(!(await state()).bottom, 'B closes it');
  await key('b');
  check((await state()).bottom === 'build', 'B opens the build panel');
  await esc();
  check(!(await state()).bottom, 'Esc closes it');
  await page.run(() => { T.s.rollProblems = () => {}; T.open(); T.s.hintsSeen = HINTS.map((h) => h.key); T.s.questions = []; T.ui.closeWindow(true); T.ui.closePanel('side'); });
  await page.wait(100);
  for (const [k, name, code, n] of [['p', 'plus'], ['h', 'plus'], ['m', 'budget'], ['v', 'approval'], ['e', 'email'], ['g', 'building'], ['`', 'dev', 'Backquote', 192]]) {
    await key(k, code, n);
    check(await shows(name), k + ' opens ' + name);
    await key(k, code, n);
    check(await shows(null), k + ' closes it again');
    await key(k, code, n);
    check(await shows(name), k + ' opens ' + name + ' once more');
    await esc();
    check(await shows(null), 'Esc closes ' + name);
  }
  for (const [k, name, code, n] of [['j', 'project']]) {
    await key(k, code, n);
    check((await state()).side === name, k + ' opens ' + name);
    await key(k, code, n);
    check((await state()).side !== name, k + ' closes ' + name);
  }
  await key('b');
  check((await state()).bottom === 'build' && (await state()).side === 'project', 'B opens building and plans together');
  await key('b');
  check(!(await state()).bottom && !(await state()).side, 'B closes both');
  await key('z');
  check((await state()).bottom === 'zones', 'Z opens the wings');
  await key('z');
  check(!(await state()).bottom, 'Z closes them');
  const auto = (await state()).auto;
  await key('r');
  check((await state()).auto !== auto, 'R: autorespond');
  const speeds = [];
  for (const n of ['1', '2', '3', '4']) {
    await key(n, 'Digit' + n, 48 + +n);
    speeds.push((await state()).speed);
  }
  check(new Set(speeds).size === 4, '1 to 4: four speeds: ' + speeds);
  await key(' ', 'Space', 32);
  check((await state()).speed === 0, 'Space pauses');
  await key(' ', 'Space', 32);
  check((await state()).speed > 0, 'Space goes on');
  await esc();
  check((await state()).menu, 'Esc opens the menu');
  await key('p');
  check(!(await state()).window, 'no windows in the menu');
  await esc();
  check(!(await state()).menu, 'Esc closes the menu');
  await page.run(() => { T.s.setAuto(true); T.until(() => T.s.phase === 'summer'); while (T.s.asking()) T.answer(); T.ui.closeWindow(true); });
  await page.wait(100);
  await key('n');
  await page.wait(100);
  const after = await page.run(() => ({ phase: T.s.phase, asking: T.s.asking(), year: T.s.year }));
  check(after.phase === 'school' || after.asking, 'N starts the school year: ' + JSON.stringify(after));
};

// The start screen, with the mouse and the keyboard.
const startScreen = async (page, check) => {
  const press = async (label) => {
    const at = await page.run((label) => {
      const s = game.scene.getScene('Start');
      const visit = (t) => (t.list ? t.list.flatMap(visit) : [t]);
      const b = s.children.list.flatMap(visit).find((t) => t.type === 'Text' && t.text.startsWith(label) && t.input);
      if (!b) return null;
      const r = b.getBounds();
      return { x: r.centerX, y: r.centerY };
    }, label);
    check(at, 'a button ' + label);
    if (at) await page.click(at.x, at.y);
    await page.wait(100);
  };
  const name = await page.run('game.scene.getScene("Start").args.name');
  await page.key('x', 'KeyX', 88);
  check(await page.run('game.scene.getScene("Start").args.name') === name + 'x', 'typing a name');
  await page.key('Backspace', 'Backspace', 8);
  await page.picture('start');
  await press('Settings');
  await page.picture('start-settings');
  check(await page.run('game.scene.getScene("Start").page') === 'settings', 'the settings open');
  await press('Back');
  await press('Continue');
  check(await page.run('game.scene.isActive("Start")'), 'nothing to continue yet');
  await press('New School');
  await page.until('game.scene.isActive("School") && game.scene.getScene("UI").ready');
  check(await page.run('game.scene.getScene("School").schoolName') === name, 'the school gets its name');
  // Save, quit, and go on.
  await page.run(() => { T.build(); T.s.openSchool(); T.s.questions = []; autosaveNow(T.ui); T.s.toStartScreen(); });
  await page.until('game.scene.isActive("Start")');
  await page.wait(150);
  await press('Load');
  await page.picture('start-load');
  await press('Back');
  await press('Continue');
  await page.until('game.scene.isActive("School") && game.scene.getScene("UI").ready');
  check(await page.run('T.s.phase') === 'school', 'it goes on where it was');
};
startScreen.ownStart = true;
module.exports['screens: the start screen'] = startScreen;
