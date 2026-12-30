// calendar.js - part of the school game (index.html lists every file).
//  The school year: what happens every morning and evening, on which day of the
//  year, at the end of the year and in summer. (Methods of the school scene.)

// The methods to run each school morning and evening, in order. Each file
// adds its own.
const MORNING = ['assignMorning', 'studentsMorning'];
const EVENING = [];
// At the end of a school year (before the seniors leave), at the start of the
// summer (the new students are known), and at the start of a year.
const YEAR_END = [];
const SUMMER_START = [];
const YEAR_START = [];
// What happens on one day of the year: { day, evening: true (or in the
// morning), text (for the calendar the player sees), run(school) }.
const YEAR_DAYS = [];

const ENROLMENT = {
  eighthGraders: 13,       // the town's children who start high school in year 1...
  growth: [0.09, 0.19],    // ...more of them every year, by this share
  most: 44,                // the town doesn't get bigger than this
  transfers: 0.05,         // students who move here each summer, as a share of the school
};

Object.assign(SchoolScene.prototype, {

  startCalendar() {
    this.townKids = ENROLMENT.eighthGraders;
    this.forecast = null;    // the new students expected next year: { freshmen, transfers }
    this.history = [];       // one entry per finished year (see report-cards.js)
    this.mealsToday = 0;
    this.taken = {};         // seat (a tile number) -> who sits there
    this.attendance = null;
  },

  // The first students, already known while planning (so teachers can be
  // hired for them).
  enrolFirstStudents() {
    for (let n = 0; n < START_STUDENTS; n++) {
      const s = this.makeStudent(9 + n % 4);
      s.since = 1;
    }
  },

  // Opening day.
  schoolOpened() {
    if (this.students.length === 0) {
      this.enrolFirstStudents();
    }
    this.runAll(YEAR_START);
    this.scheduleReady();
    this.startDay();
    this.addNews(this.schoolName + ' opens with ' + this.students.length + ' students.', 'good');
  },

  // The first day of a year: whatever the player didn't plan, the game does.
  scheduleReady() {
    if (this.assignOld || this.fullSchedules() < this.students.length || this.lessons.some((l) => !l.teacher || !this.roomFits(this.rooms[l.room], l.subject))) {
      this.autoSchedule();
      const problems = this.missingClasses().map(missingText);
      if (problems.length > 0) {
        this.addNews('The schedule has gaps: ' + problems.slice(0, 2).join(', ') + (problems.length > 2 ? '...' : '') + '.', 'bad');
      }
    }
  },
  // Every morning: classes that changed yesterday have their students back.
  assignMorning() {
    if (this.assignOld) {
      this.assignStudentsNow();
    }
  },

  runAll(methods) {
    for (const method of methods) {
      this[method]();
    }
  },
  runYearDay(evening) {
    for (const e of YEAR_DAYS) {
      if (e.day === this.day && !!e.evening === evening) {
        e.run(this);
      }
    }
  },

  startDay() {
    this.taken = {};
    this.mealsToday = 0;
    this.crewsMorning();
    if (this.phase === 'school') {
      this.runAll(MORNING);
      this.runYearDay(false);
      if (this.roomsCheckedAt !== this.mapVersion) {
        this.checkLessonRooms();
      }
    }
  },

  // Rooms changed: move classes, and tell the player.
  checkLessonRooms() {
    const { moved, homeless } = this.repairRooms();
    if (homeless.length > 0) {
      this.addNews(counted(homeless.length, 'class has', 'classes have') + ' no room now', 'bad');
    } else if (moved.length > 0) {
      this.addNews(counted(moved.length, 'class', 'classes') + ' moved to another room', 'plain');
    }
    return { moved: moved, homeless: homeless };
  },

  // Called when the clock runs past the end of a day (see clock.js).
  endDay() {
    if (this.phase === 'school') {
      this.runAll(EVENING);
      this.runYearDay(true);
      if (this.phase !== 'school') {
        return;   // (fired)
      }
      this.day++;
      if (this.day > YEAR.days) {
        this.endYear();
        this.autosave();
        return;
      }
    } else if (this.phase === 'summer') {
      this.day++;
      if (this.day > YEAR.summer) {
        this.startYear();
        this.autosave();
        return;
      }
    }
    this.startDay();
    this.autosave();
  },

  // How many new students to expect next year.
  makeForecast() {
    const [low, high] = ENROLMENT.growth;
    this.townKids = Math.min(ENROLMENT.most, this.townKids * (1 + low + Math.random() * (high - low)));
    const liked = 0.75 + (this.approval ? this.approval.town : 50) / 200;   // a good name brings more of them
    this.forecast = {
      freshmen: Math.round(this.townKids * liked),
      transfers: Math.round(this.students.length * ENROLMENT.transfers * Math.random() * 1.5),
    };
  },
  // Failing: the same grade again. Otherwise the next one (13: graduated).
  gradeNextYear(s) {
    const avg = this.averageOf(s);
    return avg !== null && avg < GRADES.pass ? s.grade : s.grade + 1;
  },
  // How many students there will be next year.
  studentsNextYear() {
    if (this.phase === 'summer') {
      return this.students.length;   // (they're all here already)
    }
    const staying = this.students.filter((s) => this.gradeNextYear(s) <= 12).length;
    return staying + (this.forecast ? this.forecast.freshmen + this.forecast.transfers : Math.round(this.townKids));
  },

  // The last day is over: seniors graduate, everyone who passed moves up,
  // summer begins.
  endYear() {
    this.runAll(YEAR_END);
    if (this.phase === 'over') {
      return;
    }
    this.yearResults = { up: 0, repeats: 0, graduated: 0 };
    for (const s of this.students.slice()) {
      const avg = this.averageOf(s);
      const next = this.gradeNextYear(s);
      s.past.push({
        year: this.year, grade: s.grade, average: avg,
        courses: Object.fromEntries(Object.entries(s.courses).map(([k, c]) => [k, Math.round(c.grade)])),
        days: s.days, trouble: s.trouble, repeats: next === s.grade,
      });
      if (next > 12) {
        this.graduates++;
        this.yearResults.graduated++;
        this.removeStudent(s);
        continue;
      }
      if (next === s.grade) {
        this.yearResults.repeats++;
        this.addRecord(s, 'Repeats the ' + GRADE_NAMES[s.grade].one.toLowerCase() + ' year');
        this.remember(s, 'Has to repeat the year', -6, 8);
      } else {
        this.yearResults.up++;
      }
      s.grade = next;
      s.courses = {};
      s.days = { present: 0, late: 0, absent: 0 };
      s.trouble = 0;
      s.suspended = 0;
      this.takeOff(s);
    }
    this.staff.forEach((p) => this.takeOff(p));
    for (let n = 0; n < this.forecast.freshmen; n++) {
      this.makeStudent(9).since = this.year + 1;
    }
    for (let n = 0; n < this.forecast.transfers; n++) {
      this.makeStudent(9 + Math.floor(Math.random() * 4)).since = this.year + 1;
    }
    this.phase = 'summer';
    this.day = 1;
    this.minute = TIME.dayStart;
    this.taken = {};
    // The master schedule stays. Everyone needs new classes.
    this.students.forEach((s) => { s.schedule = null; s.picks = null; });
    this.masterChanged();
    this.runAll(SUMMER_START);
    this.startDay();
  },

  removeStudent(s) {
    this.leaveSeat(s);
    this.dropPicture(s);
    this.students = this.students.filter((o) => o !== s);
    this.scheduleChanged();
  },

  // Summer is over.
  startYear() {
    this.year++;
    this.phase = 'school';
    this.day = 1;
    this.forecast = null;
    this.runAll(YEAR_START);
    this.scheduleReady();
    this.startDay();
    this.addNews('Year ' + this.year + ' begins with ' + this.students.length + ' students.', 'good');
  },

  // Let the summer go by at once (a button). The crews still do their work.
  finishSummer() {
    const year = this.year;
    while (this.phase === 'summer' && this.year === year && this.questions.length === 0) {
      this.step(LONGEST_STEP * 4);
    }
  },
});

NEW_GAME_STEPS.push('startCalendar');
SAVED.push('townKids', 'forecast', 'history', 'mealsToday', 'attendance', 'yearResults');
[6, 11, 16].forEach((day) => YEAR_DAYS.push({ day: day, text: 'New applicants', run: (school) => school.newApplicants(8) }));
YEAR_DAYS.push({ day: 6, text: 'Next year\'s new students are known; budget requests can be prepared', run: (school) => {
  school.makeForecast();
  school.addNews('Next year: about ' + school.forecast.freshmen + ' freshmen are coming, ' + school.studentsNextYear() + ' students in all.', 'plain');
} });
