// board.js - part of the school game (index.html lists every file).
//  What the town wants each year, and the board that judges the principal at
//  the end of it. (Methods of the school scene.)

const BOARD = { warn: 30, enough: 40 };   // under "warn": a warning. A year later, under "enough": fired

Object.assign(SchoolScene.prototype, {

  startBoard() {
    this.demands = [];     // { kind (a key of DEMANDS), args }
    this.warnedIn = 0;     // the year of the board's warning (0 = none)
  },

  // A new year's demands.
  newDemands() {
    this.counts = {};
    const wanted = DEMAND_RULES.perYear[Math.min(this.year, DEMAND_RULES.perYear.length) - 1];
    this.demands = [];
    const options = shuffled(Object.keys(DEMANDS).flatMap((k) => new Array(DEMANDS[k].weight).fill(k)));
    for (const kind of options) {
      if (this.demands.length >= wanted) {
        break;
      }
      const args = this.demands.some((d) => d.kind === kind) ? null : DEMANDS[kind].make(this);
      if (args) {
        this.demands.push({ kind: kind, args: args });
      }
    }
  },
  tellDemands() {
    this.ask('demands');
  },

  demandState(d) {
    return DEMANDS[d.kind].check(this, d.args);
  },

  // The end of the year: were the demands met, and does the principal stay?
  boardReview() {
    const results = this.demands.map((d) => ({ text: demandText(d), met: this.demandState(d).met }));
    for (const r of results) {
      this.rememberTown((r.met ? 'Kept: ' : 'Not done: ') + r.text, r.met ? DEMAND_RULES.met : DEMAND_RULES.failed, DEMAND_RULES.days);
    }
    const overall = this.overallApproval();
    let verdict = 'fine';
    if (this.warnedIn && overall < BOARD.enough) {
      verdict = 'fired';
    } else if (this.warnedIn) {
      this.warnedIn = 0;
      verdict = 'saved';
    } else if (overall < BOARD.warn && this.year === 1) {
      verdict = 'hard';   // everyone gets a first year
    } else if (overall < BOARD.warn) {
      this.warnedIn = this.year;
      verdict = 'warned';
    }
    this.ask('review', { results: results, overall: overall, verdict: verdict, year: this.year });
    if (verdict === 'fired') {
      this.phase = 'over';
      this.addNews('The board has let you go.', 'bad');
    }
  },
});

NEW_GAME_STEPS.push('startBoard');
YEAR_START.push('newDemands', 'tellDemands');
YEAR_END.push('boardReview');

QUESTIONS.demands = {
  title: (school) => 'Year ' + school.year,
  text: (school) => (school.year === 1 ? 'Welcome, principal. This year, the town wants:' : 'A new school year. This time, the town wants:'),
  draw(page, args, y) {
    for (const d of page.school.demands) {
      const label = page.words(16, y, page.width - 32, '•  ' + demandText(d), 'panelTitle');
      y += label.height + 4;
    }
    const kept = page.words(16, y + 4, page.width - 32, 'Keep all three groups happy. You can look this up under Approval.', 'small', { color: THEME.color.dim });
    return y + kept.height + 14;
  },
  options: () => OK_OPTION,
};

const VERDICTS = {
  fine: 'The board thanks you, and wishes you a good summer.',
  hard: 'A hard first year. The board is patient, once: next year it will look more closely.',
  saved: 'The board is relieved: things got better. Its warning is taken back.',
  warned: 'The board warns you: approval is far too low. If it isn\'t at least ' + BOARD.enough + ' in a year, you will be let go.',
  fired: 'Approval is still too low. The board lets you go.',
};
QUESTIONS.review = {
  title: (school, args) => 'The board\'s review, year ' + args.year,
  text: (school, args) => 'Approval of all three groups together: ' + Math.round(args.overall) + '.\n' + VERDICTS[args.verdict],
  draw(page, args, y) {
    for (const r of args.results) {
      const label = page.words(16, y, page.width - 32, (r.met ? '✔  ' : '✘  ') + r.text, 'small', { color: r.met ? '#91db69' : '#fca790' });
      y += label.height + 3;
    }
    return y + 8;
  },
  options: (school, args) => [{
    label: args.verdict === 'fired' ? 'Look back' : 'OK', safe: true,
    run: () => { if (args.verdict === 'fired') { school.ask('over'); } },
  }],
};

// The end of the game: how it went.
QUESTIONS.over = {
  title: (school) => 'Your years at ' + school.schoolName,
  text: (school) => 'You were the principal for ' + counted(school.history.length, 'year') + '. ' + school.graduates + ' students graduated.\n\n' +
    school.history.slice().reverse().slice(-8).map((h) => 'Year ' + h.year + ':  ' + h.students + ' students,  average grade ' + h.grade.toFixed(0) +
      ',  approval ' + [h.approval.students, h.approval.staff, h.approval.town].map(Math.round).join(' / ')).join('\n'),
  options: (school) => [{ label: 'To the start screen', safe: true, run: () => { if (school.toStartScreen) { school.toStartScreen(); } } }],
};

SAVED.push('demands', 'warnedIn');
