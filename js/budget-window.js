// budget-window.js - part of the school game (index.html lists every file).
//  The Budget window: this year's money, next year's request, old votes, and
//  the school calendar.

WINDOWS.budget = {
  width: 700,
  height: 500,
  title: 'Budget',
  draw(page, args, school) {
    args.tab = args.tab || (school.day >= 6 && school.day <= 12 && school.phase === 'school' ? 'next' : 'now');
    page.buttons(130, 12, 520, [['now', 'This year'], ['next', 'Next year\'s request'], ['votes', 'Past votes'], ['days', 'Calendar']].map(([key, label]) => ({
      label: label, action: () => { args.tab = key; }, opts: { picked: args.tab === key },
    })));
    page.line(44);
    BUDGET_TABS[args.tab](page, school);
  },
};

const BUDGET_TABS = {
  // Three boxes: the two accounts, and what the player chooses to spend.
  now(page, school) {
    const operating = page.box(8, 50, 334);
    page.text(16, 54, 'Operating Budget', 'panelTitle');
    page.plain(16, 72, moneyText(school.money.running) + ' left of ' + moneyText(school.yearBudget), 'heading', { color: school.money.running < 0 ? '#fca790' : '#ffffff' });
    const costs = school.runningCosts();
    const total = sumCauses(costs);
    const after = school.runningAtYearEnd();
    page.words(16, 94, 310, 'After ' + (school.phase === 'summer' ? 'next' : 'this') + ' year: about ' + moneyText(after) + (after < 0 ? '. That\'s not enough: cut costs.' : ' left, which goes back to the town.'),
      'small', { color: after < 0 ? '#fca790' : '#91db69' });
    page.text(16, 132, 'What a year costs', 'small', { color: THEME.color.title });
    let y = 150;
    for (const c of costs.concat([{ text: 'Together', amount: total }])) {
      page.plain(16, y, c.text, 'small');
      page.plain(320, y, moneyText(c.amount), 'small').setOrigin(1, 0);
      y += 16;
    }
    y += 8;
    page.plain(16, y, 'Current Year Expenditures: ' + moneyText(school.spentThisYear()), 'small', { color: school.money.running < 0 ? '#fca790' : '#ffffff' });
    page.plain(16, y + 16, 'Approved by the town: ' + moneyText(school.approved.running), 'small', { color: THEME.color.dim });
    operating.end(y + 40);

    const x = 364;
    const construction = page.box(x - 8, 50, 336);
    page.text(x, 54, 'New Construction Budget', 'panelTitle');
    page.plain(x, 72, moneyText(school.money.construction), 'heading');
    const stays = page.words(x, 94, 318, 'It stays from year to year, but over ' + moneyText(UNSPENT.free) + ' unspent annoys the town. Approved last: ' + moneyText(school.approved.construction) + '.', 'small', { color: THEME.color.dim });
    const top = 94 + stays.height + 8;
    construction.end(top);
    const choices = page.box(x - 8, top + 12, 336);
    page.text(x, top + 16, 'Spending Choices', 'panelTitle');
    page.plain(x, top + 34, 'All of this is paid from the Operating Budget.', 'small', { color: THEME.color.dim });
    page.text(x, top + 58, 'Pay, compared to other schools', 'small', { color: THEME.color.title });
    y = page.buttons(x, top + 76, 318, PAY_LEVELS.map((level) => ({
      label: (level > 0 ? '+' : level < 0 ? '−' : '') + Math.abs(level) + '%', action: () => { school.policy.salary = level; }, opts: { picked: school.policy.salary === level },
    })));
    page.plain(x, y, 'Staff mood ' + signed(school.policy.salary * 0.9), 'small', { color: THEME.color.dim });
    page.text(x, y + 26, 'Class supplies', 'small', { color: THEME.color.title });
    y = page.buttons(x, y + 44, 318, Object.entries(SUPPLIES).map(([key, s]) => ({
      label: s.label + ' ' + moneyText(COSTS.supplies[key]), action: () => { school.policy.supplies = key; }, opts: { picked: school.policy.supplies === key },
    })));
    page.plain(x, y, 'For each student, a year. Grades ' + (signed(SUPPLIES[school.policy.supplies].effect) || '0'), 'small', { color: THEME.color.dim });
    page.text(x, y + 26, 'Substitutes, when a teacher or cook is away', 'small', { color: THEME.color.title });
    y = page.buttons(x, y + 44, 310, [[true, 'Call one'], [false, 'Do without']].map(([on, label]) => ({
      label: label, action: () => { school.policy.subs = on; }, opts: { picked: (school.policy.subs !== false) === on },
    })));
    y += page.words(x, y, 318, moneyText(SUBS.pay) + ' a day for each. Without one, the class sits alone, or there\'s no lunch.', 'small', { color: THEME.color.dim }).height;
    choices.end(y + 8);
  },

  next(page, school) {
    const final = school.requestFinal === school.year && school.phase === 'school';
    const known = school.forecast !== null;
    const students = school.studentsNextYear();
    page.words(16, 52, 660, school.votesDone === school.year && school.year > 0 && !school.voted ? 'The next vote is on day 17 of the coming year.'
      : school.voted ? 'The town has voted. This summer you get ' + moneyText(school.voted.running) + ' for the Operating Budget and ' + moneyText(school.voted.construction) + ' for New Construction.'
        : final ? 'The requests are final. The town votes on the evening of day 17.'
          : 'You can change these until the evening of day 12. Next year: ' + (known ? '' : 'probably ') + 'about ' + students + ' students.', 'small');
    if (school.voted || school.phase !== 'school') {
      return;
    }
    ['running', 'construction'].forEach((kind, n) => {
      const x = 16 + n * 345;
      const width = 320;
      const now = school.requestNow(kind);
      page.text(x, 84, kind === 'running' ? 'Operating Budget' : 'New Construction Budget', 'panelTitle');
      page.plain(x, 102, moneyText(now), 'title');
      page.plain(x + 170, 112, 'last: ' + moneyText(school.approved[kind]), 'small', { color: THEME.color.dim });
      const step = (amount, label) => ({ label: label, action: () => school.changeRequest(kind, now + amount), opts: { locked: final } });
      let y = page.buttons(x, 138, width, [step(-100000, '−100k'), step(-20000, '−20k'), step(-5000, '−5k'), step(5000, '+5k'), step(20000, '+20k'), step(100000, '+100k')]);
      y = page.buttons(x, y, width, [
        { label: 'Same as last', action: () => { school.request[kind] = school.approved[kind]; }, opts: { locked: final } },
        kind === 'running' ? { label: 'What\'s needed', action: () => { school.request.running = null; }, opts: { locked: final } }
          : { label: 'Nothing', action: () => { school.request.construction = 0; }, opts: { locked: final } },
      ]);
      const causes = school.requestCauses(kind);
      const poll = votePoll(causes);
      page.plain(x, y + 6, 'The poll: ' + poll.low + '-' + poll.high + '% yes', 'heading', { color: poll.low >= 50 ? '#91db69' : poll.high < 50 ? '#fca790' : '#f9c22b' });
      y = page.causes(x, y + 30, width, causes);
      if (kind === 'running') {
        page.text(x, y + 8, 'What next year costs', 'small', { color: THEME.color.title });
        const costs = school.nextYearCosts();
        page.plain(x + width, y + 8, moneyText(sumCauses(costs)), 'small', { color: now < sumCauses(costs) ? '#fca790' : '#91db69' }).setOrigin(1, 0);
        const extra = costs.filter((c) => /more|More|Raises/.test(c.text));
        y += 24;
        for (const c of extra) {
          page.plain(x, y, 'of that: ' + c.text, 'small', { color: THEME.color.dim });
          page.plain(x + width, y, moneyText(c.amount), 'small', { color: THEME.color.dim }).setOrigin(1, 0);
          y += 15;
        }
        page.text(x, y + 4, 'Add a job next year', 'small', { color: THEME.color.title });
        page.buttons(x, y + 21, width, ['maintenance', 'counselor', 'nurse', 'assistant', 'custodian'].map((role) => ({
          label: ROLES[role].label.split(' ')[0], action: () => {
            school.extraJobs = school.extraJobs.includes(role) ? school.extraJobs.filter((r) => r !== role) : school.extraJobs.concat(role);
          }, opts: { picked: school.extraJobs.includes(role), locked: final },
        })));
      } else {
        const lacking = school.classroomsLacking(true);
        page.words(x, y + 8, width, lacking > 0 ? 'You will need about ' + counted(lacking, 'more classroom') + ' next year.' : 'There are enough classrooms for next year.', 'small', { color: THEME.color.dim });
      }
    });
  },

  votes(page, school) {
    page.table(16, 54, 668, 420, [
      { label: 'Year', width: 60, value: (r) => r.year, sort: (r) => r.year },
      { label: 'For', width: 130, value: (r) => (r.kind === 'running' ? 'Operating' : 'New Construction') },
      { label: 'Asked', width: 120, value: (r) => moneyText(r.asked) },
      { label: 'Yes', width: 80, value: (r) => r.yes + '%' },
      { label: 'Result', width: 100, value: (r) => (r.passed ? 'Passed' : 'Lost'), color: (r) => (r.passed ? '#91db69' : '#fca790') },
      { label: 'You got', width: 120, value: (r) => moneyText(r.got) },
    ], school.voteResults, { key: 'votes', empty: 'The first vote is on day 17.' });
  },

  days(page, school) {
    const list = YEAR_DAYS.slice().sort((a, b) => a.day - b.day || (a.evening ? 1 : 0) - (b.evening ? 1 : 0));
    let y = 56;
    for (const e of list) {
      const past = school.phase !== 'school' || school.day > e.day;
      const today = school.phase === 'school' && school.day === e.day;
      page.plain(16, y, 'Day ' + e.day + (e.evening ? ', evening' : ''), 'small', { color: today ? '#f9c22b' : past ? '#7f708a' : '#ffffff' });
      page.plain(130, y, e.text, 'small', { color: today ? '#f9c22b' : past ? '#7f708a' : '#c7dcd0' });
      y += 19;
    }
    page.plain(16, y, 'After day ' + YEAR.days, 'small');
    page.plain(130, y, 'Graduation, the board\'s review, then ' + YEAR.summer + ' days of summer', 'small', { color: THEME.color.soft });
  },
};

BOTTOM_BUTTONS.push({ label: 'Budget', key: 'M', icon: 'budget', order: 6, action: (ui) => ui.toggleWindow('budget'), show: (ui) => ui.school.phase !== 'planning' });
