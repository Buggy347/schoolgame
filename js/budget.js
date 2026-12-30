// budget.js - part of the school game (index.html lists every file).
//  What running the school costs, what the player decides about it, and the
//  yearly request to the town. The vote itself: votes.js. (Methods of the
//  school scene.)

// Approved together with the new school. running: the Operating Budget. It pays for the
// staff of a first school, with a nurse and a secretary.
const FIRST_BUDGET = { running: 555000, construction: 100000 };
const UNSPENT = { free: 350000, perPoint: 40000 };   // construction money the town doesn't mind; then each point of anger
const TAXES = { construction: 200000, perStudent: 15000 };   // what the town finds normal
const COSTS = {
  power: 26,             // heating, light and water for one floor tile, a year
  food: 280,             // lunch for one student, a year
  payBack: 0.05,         // the most debt to pay back in a year, as a share of the budget
  raise: 0.025,          // everyone's yearly raise
  reserve: { base: 9000, tile: 6, wornTile: 14 },   // a year's emergencies and repairs, for each floor tile (more once it's worn)
  supplies: { none: 0, basic: 350, good: 650, rich: 1100 },   // class supplies for one student, a year
};
const SUPPLIES = {
  none: { label: 'None', effect: -5 },
  basic: { label: 'Basic', effect: 0 },
  good: { label: 'Good', effect: 2 },
  rich: { label: 'Rich', effect: 3.5 },
};
const PAY_LEVELS = [-10, -5, 0, 5, 10, 15];   // percent above or below the usual pay

Object.assign(SchoolScene.prototype, {

  startBudget() {
    this.approved = Object.assign({}, FIRST_BUDGET);   // the amounts last approved by the town
    this.policy = { salary: 0, supplies: 'basic', autoRepair: true, subs: true };
    this.request = { running: null, construction: null };   // null: not touched, see requestNow
    this.votesDone = 0;       // the year of the last vote
    this.lastAsked = 0;
    this.extraJobs = [];      // jobs the player wants to add next year (keys of ROLES)
    this.yearBudget = 0;      // the operating money this year began with
    this.voteResults = [];    // the newest first: { year, kind, asked, got, yes, passed }
  },

  // Opening day: the first year's money.
  firstBudget() {
    if (this.year === 1) {
      this.money.running = this.yearBudget = this.approved.running;
      this.money.construction += this.approved.construction;
    }
  },

  // What has been spent from the Operating Budget this year.
  spentThisYear() {
    return Math.max(0, this.yearBudget - this.money.running);
  },

  suppliesEffect() {
    return this.money.running < 0 ? SUPPLIES.none.effect : SUPPLIES[this.policy.supplies].effect;
  },

  salaryOf(p) {
    return p.salary * (1 + this.policy.salary / 100);
  },

  // What running the school costs in a year: [{ text, amount }].
  runningCosts(students = this.students.length) {
    const costs = [];
    for (const [role, r] of Object.entries(ROLES)) {
      const people = this.staff.filter((p) => p.role === role);
      if (people.length > 0) {
        costs.push({ text: people.length + ' × ' + r.label.toLowerCase(), amount: people.reduce((sum, p) => sum + this.salaryOf(p), 0) });
      }
    }
    let tiles = 0;
    for (let i = 0; i < this.floors.length; i++) {
      tiles += this.floors[i] ? 1 : 0;
    }
    costs.push({ text: 'Power, heat and water', amount: tiles * COSTS.power });
    costs.push({ text: 'Lunches', amount: students * COSTS.food });
    costs.push({ text: 'Class supplies (' + SUPPLIES[this.policy.supplies].label.toLowerCase() + ')', amount: students * COSTS.supplies[this.policy.supplies] });
    return costs.filter((c) => c.amount > 0);
  },

  // Every school day, a twentieth of it is paid.
  payDay() {
    this.spend('running', sumCauses(this.runningCosts()) / YEAR.days);
    if (this.money.running < 0 && !this.toldBroke) {
      this.toldBroke = true;
      this.addNews('The Operating Budget is used up. Staff are paid late. The town is angry.', 'bad');
    }
    this.toldBroke = this.money.running < 0;
  },

  // In how many parts all grades are split: now, or next year. (25 freshmen:
  // two parts, each with its own seven classes. See scheduleTeams.)
  classesNeeded(next) {
    const later = next && this.phase !== 'summer';   // (in summer they've moved up already)
    const sizes = GRADE_LEVELS.map((grade) => this.students.filter((s) => (later ? this.gradeNextYear(s) : s.grade) === grade).length);
    if (later) {
      const coming = this.forecast || { freshmen: Math.round(this.townKids), transfers: 0 };
      sizes[0] += coming.freshmen;
      sizes.forEach((n, i) => { sizes[i] += coming.transfers / 4; });
    }
    return sizes.reduce((sum, n) => sum + Math.ceil(Math.round(n) / this.classSize), 0);
  },
  // How many teachers next year needs.
  teachersNeeded() {
    return Math.ceil(this.classesNeeded(true) * CLASSES_EACH / SCHEDULE_RULES.goodLoad);
  },

  // What next year will cost at the least: [{ text, amount }].
  nextYearCosts() {
    const students = this.studentsNextYear();
    const costs = this.runningCosts(students);
    const salaries = this.staff.reduce((sum, p) => sum + this.salaryOf(p), 0);
    costs.push({ text: 'Raises for the staff', amount: salaries * COSTS.raise });
    const teachers = this.staff.filter((p) => p.role === 'teacher').length;
    const more = Math.max(0, this.teachersNeeded() - teachers);
    if (more > 0) {
      costs.push({ text: counted(more, 'more teacher'), amount: more * ROLES.teacher.salary });
    }
    for (const [role, each] of [['cook', LUNCH_RULES.perCook], ['custodian', 60]]) {
      const lacking = Math.ceil(students / each) - this.staff.filter((p) => p.role === role).length;
      if (lacking > 0) {
        costs.push({ text: counted(lacking, 'more ' + role), amount: lacking * ROLES[role].salary });
      }
    }
    for (const role of this.extraJobs) {
      costs.push({ text: 'One more ' + ROLES[role].label.toLowerCase(), amount: ROLES[role].salary });
    }
    costs.push({ text: 'More for repairs and emergencies', amount: this.yearlyReserve() });
    const debt = -this.runningAtYearEnd();
    if (debt > 0) {
      // (A big one is paid back over some years.)
      costs.push({ text: 'More to pay back debt (' + shortMoney(debt) + ')', amount: Math.min(debt, Math.max(15000, this.approved.running * COSTS.payBack)) });
    }
    return costs;
  },

  // Money for what nobody can plan: breakdowns, plumbers, substitutes.
  yearlyReserve() {
    const r = COSTS.reserve;
    const subs = this.policy.subs === false ? 0 : this.staff.filter((p) => SUBS.roles.includes(p.role)).length * STAFF_SICK * YEAR.days * SUBS.pay;
    return Math.round((subs + this.ownWings().reduce((sum, w) => sum + this.wingTiles(w.id).length * (Math.min(...Object.values(w.systems)) < 60 ? r.wornTile : r.tile), r.base)) / 1000) * 1000;
  },
  // What's left (or lacking) when this school year is over.
  runningAtYearEnd() {
    const days = this.phase === 'school' ? YEAR.days - this.day + 1 : YEAR.days;
    return this.money.running - sumCauses(this.runningCosts()) / YEAR.days * days;
  },

  // ----- THE REQUEST -----

  // What will be asked: the player's number, or a sensible one.
  requestNow(kind) {
    if (this.request[kind] !== null) {
      return this.request[kind];
    }
    if (kind === 'construction') {
      return this.approved.construction;
    }
    return Math.ceil(sumCauses(this.nextYearCosts()) * 1.02 / 5000) * 5000;
  },

  changeRequest(kind, amount) {
    this.request[kind] = Math.max(0, Math.round(amount / 5000) * 5000);
  },

  // Everything the voters look at.
  voteInfo(kind) {
    const needs = [];
    const next = this.studentsNextYear();
    const growth = (next / Math.max(1, this.students.length) - 1) * 100;
    if (kind === 'running') {
      if (growth > 0) {
        needs.push({ text: 'More students next year (' + next + ')', amount: growth * VOTE.growth });
      }
      if (this.money.running < 0) {
        needs.push({ text: 'Bills the school can\'t pay', amount: this.brokeAmount('vote'), onTop: true });
      }
      const before = this.voteResults.find((v) => v.kind === 'running' && v.year === this.year - 1);
      if (before && !before.passed) {
        needs.push({ text: 'Last year\'s "no" left the school short', amount: VOTE.again, onTop: true });
      }
    } else {
      const lacking = this.classroomsLacking(true);
      if (lacking > 0) {
        needs.push({ text: counted(lacking, 'classroom') + ' too few next year', amount: 3 + lacking * 2 });
      }
      const worn = this.wornSystems ? this.wornSystems().length : 0;
      if (worn > 0) {
        needs.push({ text: 'Worn-out parts of the building', amount: Math.min(5, worn * 1.5) });
      }
      const wanted = this.demands.find((d) => d.kind === 'room' && !this.demandState(d).met);
      if (wanted) {
        needs.push({ text: 'The town wants ' + ROOM_DEMANDS[wanted.args.use], amount: 4 });
      }
    }
    return {
      town: this.approval.town, total: this.approved.running + this.approved.construction, needs: needs,
      unspent: this.money.construction, lowTaxes: this.demands.some((d) => d.kind === 'taxes'),
    };
  },
  requestCauses(kind) {
    return voteCauses(kind, this.requestNow(kind), this.approved[kind], this.voteInfo(kind));
  },

  // Teaching rooms the school lacks: now, or next year.
  classroomsLacking(next) {
    const groups = this.classesNeeded(next);
    const rooms = Object.values(this.rooms).filter((r) => r.works && ROOM_TYPES[r.use].teaching).length;
    return Math.max(0, groups - rooms);
  },

  // ----- THE VOTE (day 17) -----

  townVote() {
    this.voted = {};
    this.votedFor = this.studentsNextYear();
    this.lastAsked = 0;
    for (const kind of ['running', 'construction']) {
      const asked = this.requestNow(kind);
      const causes = this.requestCauses(kind);
      const vote = holdVote(causes);
      const last = this.approved[kind];
      this.voted[kind] = vote.passed ? asked : last;
      this.lastAsked += asked;
      this.voteResults.unshift({ year: this.year, kind: kind, asked: asked, got: this.voted[kind], last: last, yes: vote.yes, passed: vote.passed, causes: causes });
      if (!vote.passed) {
        this.rememberTown('A lost vote on the ' + (kind === 'running' ? 'operating' : 'construction') + ' budget', -3, 8);
      } else if (asked < last * 0.97) {
        this.rememberTown('Lower school taxes', 4, YEAR.days);
      } else if (asked > last * 1.15 && kind === 'running') {
        this.rememberTown('Higher school taxes', -3, 12);
      }
    }
    this.voteResults.length = Math.min(this.voteResults.length, 40);
    this.votesDone = this.year;
    this.request = { running: null, construction: null };
    this.ask('vote');
  },

  // Summer: the old year's running money goes back, the new amounts come in.
  newBudgetYear() {
    const left = this.money.running;
    if (left > 0) {
      this.addNews(moneyText(left) + ' left in the Operating Budget went back to the town.', 'plain');
      this.rememberTown('Money given back', Math.min(3, left / 40000), 10);
    }
    this.extraJobs = [];
    this.approved = Object.assign({}, this.voted || this.approved);
    this.voted = null;
    this.money.running = this.yearBudget = this.approved.running + Math.min(0, left);   // debts stay
    this.money.construction += this.approved.construction;
    for (const p of this.staff) {
      p.salary = Math.round(p.salary * (1 + COSTS.raise) / 100) * 100;
    }
  },
});

NEW_GAME_STEPS.push('startBudget');
YEAR_START.unshift('firstBudget');
EVENING.push('payDay');
SUMMER_START.push('newBudgetYear');
YEAR_DAYS.push(
  { day: 11, text: 'Last day but one to change the budget requests', run: (school) => {
    if (school.request.running === null) {
      school.addNews('Budget requests are due tomorrow evening. Until you change them, the game asks for what\'s needed.', 'plain');
    }
  } },
  { day: 12, evening: true, text: 'Budget requests are final', run: (school) => {
    school.request = { running: school.requestNow('running'), construction: school.requestNow('construction') };
    school.requestFinal = school.year;
  } },
  { day: 17, evening: true, text: 'The town votes', run: (school) => school.townVote() },
);

QUESTIONS.vote = {
  title: () => 'The town has voted',
  text: () => 'The money comes in this summer. If a vote is lost, you get the amount that was approved last.',
  draw(page, args, y) {
    const school = page.school;
    const half = (page.width - 44) / 2;
    ['running', 'construction'].forEach((kind, n) => {
      const r = school.voteResults.find((v) => v.kind === kind);
      const x = 16 + n * (half + 12);
      page.text(x, y, kind === 'running' ? 'Operating Budget' : 'New Construction Budget', 'panelTitle');
      page.plain(x, y + 19, (r.passed ? 'Passed' : 'Lost') + ' with ' + r.yes + '% yes', 'body', { color: r.passed ? '#91db69' : '#fca790' });
      page.bar(x, y + 40, half, r.yes, r.passed ? 0x1ebc73 : 0xe83b3b);
      page.plain(x, y + 54, 'Asked ' + moneyText(r.asked) + '\nYou get ' + moneyText(r.got), 'small');
      page.causes(x, y + 92, half, r.causes, 7);
    });
    return y + 92 + 8 * 15 + 6;
  },
  options: (school) => {
    const needed = sumCauses(school.nextYearCosts());
    const short = needed - school.voted.running;
    return [{ label: 'OK', safe: true, text: short > 0 ? 'Next year needs about ' + moneyText(needed) + ': ' + moneyText(short) + ' more than you get. Cut costs in summer (Budget, Staff).' : undefined, run: () => {} }];
  },
};

SAVED.push('yearBudget', 'extraJobs', 'approved', 'policy', 'request', 'votesDone', 'lastAsked', 'voteResults', 'voted', 'votedFor', 'requestFinal', 'toldBroke');
