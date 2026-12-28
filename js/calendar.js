// calendar.js - part of the school game (index.html lists every file).
//  The school year: what happens every morning and evening, on which day of the
//  year, at the end of the year and in summer. (Methods of the school scene.)

// The methods to run each school morning and evening, in order. Each file
// adds its own. (SUMMER_...: the same on summer days.)
const MORNING = ['studentsMorning'];
const EVENING = [];
const SUMMER_EVENING = [];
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
    this.autoSchedule();
    this.startDay();
    this.addNews(this.schoolName + ' opens with ' + this.students.length + ' students.', 'good');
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
      this.runAll(SUMMER_EVENING);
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
  // How many students there will be next year.
  studentsNextYear() {
    const staying = this.students.filter((s) => s.grade < 12).length;
    return staying + (this.forecast ? this.forecast.freshmen + this.forecast.transfers : Math.round(this.townKids));
  },

  // The last day is over: seniors graduate, everyone moves up, summer begins.
  endYear() {
    this.runAll(YEAR_END);
    if (this.phase === 'over') {
      return;
    }
    for (const s of this.students.slice()) {
      const avg = this.averageOf(s);
      s.past.push({
        year: this.year, grade: s.grade, average: avg,
        courses: Object.fromEntries(Object.entries(s.courses).map(([k, c]) => [k, Math.round(c.grade)])),
        days: s.days, trouble: s.trouble,
      });
      if (s.grade === 12) {
        this.graduates += avg !== null && avg >= GRADES.pass ? 1 : 0;
        this.removeStudent(s);
        continue;
      }
      s.grade++;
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
    this.groups.forEach((g) => { if (!g.keepElectives) g.electives = []; });
    this.autoSchedule();
    this.runAll(SUMMER_START);
    this.startDay();
  },

  removeStudent(s) {
    this.leaveSeat(s);
    this.dropPicture(s);
    this.students = this.students.filter((o) => o !== s);
  },

  // Summer is over.
  startYear() {
    this.year++;
    this.phase = 'school';
    this.day = 1;
    this.forecast = null;
    this.runAll(YEAR_START);
    this.autoSchedule();   // (with the rooms and teachers there are now)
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
SAVED.push('townKids', 'forecast', 'history', 'mealsToday', 'attendance');
[6, 11, 16].forEach((day) => YEAR_DAYS.push({ day: day, text: 'New applicants', run: (school) => school.newApplicants(8) }));
YEAR_DAYS.push({ day: 6, text: 'Next year\'s new students are known; budget requests can be prepared', run: (school) => {
  school.makeForecast();
  school.addNews('Next year: about ' + school.forecast.freshmen + ' freshmen are coming, ' + school.studentsNextYear() + ' students in all.', 'plain');
} });
