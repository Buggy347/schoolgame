// report-cards.js - part of the school game (index.html lists every file).
//  Report cards every quarter, the state tests, and the history of the
//  school. (Methods of the school scene.)

const TESTS = { day: 14, results: 16, luck: 5 };   // luck: how far one student's score can be from their grade

Object.assign(SchoolScene.prototype, {

  startReports() {
    this.scores = [];   // state tests, the newest first: { year, average, English, Math... }
    this.trend = [];    // one entry per quarter: { label, grade, students, staff, town, count }
    this.testDay = null;
  },

  // The evening a quarter ends.
  reportCards() {
    const averages = this.students.map((s) => this.averageOf(s)).filter((a) => a !== null);
    for (const s of this.students) {
      const avg = this.averageOf(s);
      if (avg >= 88) {
        this.remember(s, 'A great report card', 4, 5);
      } else if (avg !== null && avg < GRADES.pass) {
        this.remember(s, 'A bad report card', -4, 5);
        this.addRecord(s, 'Failing: an average of ' + Math.round(avg));
      }
    }
    const entry = {
      label: 'Y' + this.year + ' Q' + this.quarter(), grade: average(averages, 70), failing: averages.filter((a) => a < GRADES.pass).length,
      students: this.approval.students, staff: this.approval.staff, town: this.approval.town, count: this.students.length,
    };
    this.trend.push(entry);
    this.ask('report', { index: this.trend.length - 1 });
  },

  // Test day: every student takes a test in each core subject.
  takeTests() {
    const result = { year: this.year };
    for (const subject of CORE_SUBJECTS) {
      const list = [];
      for (const s of this.students) {
        if (s.absent) {
          continue;
        }
        const course = s.courses[subject];
        // (A course they only just started counts, like everything they know.)
        const grade = course && course.grade !== null ? course.grade : 66 + s.talents[subject];
        list.push(clamp(bell(grade, TESTS.luck), 0, 100));
      }
      result[subject] = average(list, 65);
    }
    result.average = average(CORE_SUBJECTS.map((s) => result[s]));
    this.testDay = result;
    this.addNews('Today: the state tests.', 'plain');
  },

  testResults() {
    if (!this.testDay) {
      return;
    }
    this.scores.unshift(this.testDay);
    this.testDay = null;
    this.ask('scores');
  },

  // The end of the year, for the history books.
  recordYear() {
    const seniors = this.students.filter((s) => s.grade === 12);
    const passed = seniors.filter((s) => (this.averageOf(s) || 0) >= GRADES.pass).length;
    const days = this.students.reduce((sum, s) => sum + s.days.present + s.days.absent, 0);
    this.history.unshift({
      year: this.year,
      students: this.students.length,
      grade: average(this.students.map((s) => this.averageOf(s)).filter((a) => a !== null), 70),
      scores: this.scores[0] && this.scores[0].year === this.year ? this.scores[0].average : null,
      graduation: seniors.length > 0 ? passed / seniors.length : null,
      graduated: passed,
      attendance: days > 0 ? this.students.reduce((sum, s) => sum + s.days.present, 0) / days : 1,
      approval: Object.assign({}, this.approval),
      approved: Object.assign({}, this.approved),
      counts: Object.assign({}, this.counts),
      demands: this.demands.map((d) => ({ text: demandText(d), met: this.demandState(d).met })),
    });
  },
});

NEW_GAME_STEPS.push('startReports');
YEAR_END.push('recordYear');
[5, 10, 15, 20].forEach((day) => YEAR_DAYS.push({ day: day, evening: true, text: 'Report cards', run: (school) => school.reportCards() }));
YEAR_DAYS.push(
  { day: TESTS.day, text: 'State tests', run: (school) => school.takeTests() },
  { day: TESTS.results, text: 'The test results', run: (school) => school.testResults() },
);

const OK_OPTION = [{ label: 'OK', safe: true, run: () => {} }];

QUESTIONS.report = {
  title: (school, args) => 'Report cards, quarter ' + school.trend[args.index].label.slice(-1),
  text(school, args) {
    const now = school.trend[args.index];
    const before = school.trend[args.index - 1];
    const change = before ? ' (' + signed(now.grade - before.grade) + ')' : '';
    return 'The average grade is ' + now.grade.toFixed(1) + ', a ' + letterOf(now.grade) + change + '.\n' +
      (now.failing ? counted(now.failing, 'student is', 'students are') + ' failing. ' + (now.failing === 1 ? 'With an average under ' : 'Anyone with an average under ') + GRADES.pass + ' at the end of the year has to repeat it. PlusSchool shows who, and why.' : 'Nobody is failing.');
  },
  draw(page, args, y) {
    const now = page.school.trend[args.index];
    for (const [key, label] of [['students', 'Students'], ['staff', 'Staff'], ['town', 'The town']]) {
      page.plain(16, y, label, 'small');
      page.bar(90, y + 3, 150, now[key]);
      page.plain(250, y, String(Math.round(now[key])), 'small', { color: barText(now[key]) });
      y += 18;
    }
    return y + 6;
  },
  options: () => OK_OPTION,
};

QUESTIONS.scores = {
  title: () => 'State test results',
  text(school) {
    const [now, before] = school.scores;
    return 'The average is ' + now.average.toFixed(1) + (before ? ', ' + signed(now.average - before.average) + ' compared to last year.' : '. The state average is about 70.');
  },
  draw(page, args, y) {
    const [now, before] = page.school.scores;
    for (const subject of CORE_SUBJECTS) {
      page.plain(16, y, subject, 'small');
      page.bar(120, y + 3, 150, now[subject], SUBJECTS[subject].color);
      page.plain(280, y, now[subject].toFixed(1) + (before ? '  (' + signed(now[subject] - before[subject]) + ')' : ''), 'small');
      y += 18;
    }
    return y + 6;
  },
  options: () => OK_OPTION,
};

SAVED.push('scores', 'trend', 'testDay');
