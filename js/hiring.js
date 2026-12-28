// hiring.js - part of the school game (index.html lists every file).
//  Applicants, hiring and letting go. (Methods of the school scene.)

const HIRING = { applicants: 14, notice: 0.1 };   // notice: letting someone go costs this share of a year's pay

Object.assign(SchoolScene.prototype, {

  startHiring() {
    this.applicants = [];
    this.newApplicants(HIRING.applicants);
  },

  // A fresh list: a teacher for every main subject, then others.
  newApplicants(count) {
    const roles = ['custodian', 'cook', 'maintenance', 'counselor', 'nurse', 'assistant'];
    this.applicants = Object.keys(SUBJECTS).filter((s) => !SUBJECTS[s].elective || count >= HIRING.applicants)
      .slice(0, count).map((s) => this.makeApplicant('teacher', s));
    roles.forEach((r) => this.applicants.push(this.makeApplicant(r)));
    for (let n = 0; n < Math.floor(count / 3); n++) {
      this.applicants.push(this.makeApplicant('teacher'));
    }
  },

  summerApplicants() {
    this.newApplicants(HIRING.applicants);
  },

  hire(applicant) {
    this.applicants = this.applicants.filter((a) => a !== applicant);
    applicant.since = this.year;
    applicant.arriveAt = this.minute + 5;
    applicant.leaveAt = TIME.leave + 10 + Math.random() * 25;
    applicant.lastDay = this.minute > PERIODS[2].start ? this.day : 0;   // too late today: from tomorrow
    this.staff.push(applicant);
    this.staffChanged();
  },

  letGo(person) {
    this.leaveStaff(person);
    if (this.phase !== 'planning') {
      this.spend('running', Math.round(person.salary * HIRING.notice));
      this.staff.forEach((p) => this.remember(p, 'A colleague was let go', -4, 6));
    }
  },

  leaveStaff(person) {
    this.leaveSeat(person);
    this.dropPicture(person);
    this.staff = this.staff.filter((p) => p !== person);
    this.staffChanged();
  },

  // The team changed: teachers need classes, and classes need teachers.
  staffChanged() {
    if (this.phase === 'planning' || this.phase === 'summer') {
      this.scheduleOld = true;   // planned again when it's needed
      return;
    }
    // During the year only what's missing is filled in: nobody else moves.
    const teachers = this.staff.filter((t) => t.role === 'teacher');
    for (const l of this.lessons) {
      if (l.teacher && !teachers.some((t) => t.id === l.teacher)) {
        l.teacher = null;
      }
      if (!l.teacher) {
        const free = teachers.filter((t) => (t.main === l.subject || t.second === l.subject) && !this.lessonOfTeacher(t.id, l.period, l.half))
          .sort((a, b) => (a.main === l.subject ? 0 : 1) - (b.main === l.subject ? 0 : 1) || this.loadOf(a.id, l.half) - this.loadOf(b.id, l.half));
        if (free.length > 0) {
          l.teacher = free[0].id;
        }
      }
    }
  },

  loadOf(teacherId, half = this.half()) {
    return this.lessons.filter((l) => l.teacher === teacherId && l.half === half).length;
  },

  // Who the school lacks: [{ role, subject, why }], the most needed first.
  hiringNeeds() {
    const needs = [];
    if (this.students.length === 0 && this.phase === 'planning') {
      this.enrolFirstStudents();
    }
    if (this.scheduleOld || this.lessons.length === 0) {
      this.scheduleOld = false;
      this.autoSchedule();
    }
    const missing = {};
    this.lessons.filter((l) => !l.teacher).forEach((l) => { missing[l.subject] = (missing[l.subject] || 0) + 1; });
    Object.entries(missing).sort((a, b) => b[1] - a[1]).forEach(([subject, n]) => {
      needs.push({ role: 'teacher', subject: subject, why: counted(n, 'class', 'classes') + ' of ' + subject + ' without a teacher' });
    });
    const students = this.students.length;
    const count = (role) => this.staff.filter((p) => p.role === role).length;
    if (count('cook') * LUNCH_RULES.perCook < students) {
      needs.push({ role: 'cook', why: 'One cook makes lunch for ' + LUNCH_RULES.perCook });
    }
    if (count('custodian') * 60 < students) {
      needs.push({ role: 'custodian', why: 'One custodian keeps up with about 60 students' });
    }
    return needs;
  },

  // Hire what's lacking, from the best applicants. (For opening day, and a
  // button in the Staff window.)
  hireSuggested(most = 30) {
    let hired = 0;
    for (; hired < most; hired++) {
      const need = this.hiringNeeds()[0];
      if (!need) {
        break;
      }
      const fits = this.applicants.filter((a) => a.role === need.role && (!need.subject || a.main === need.subject))
        .sort((a, b) => b.skill - a.skill);
      this.hire(fits[0] || this.makeApplicant(need.role, need.subject));
    }
    return hired;
  },
});

NEW_GAME_STEPS.push('startHiring');
SUMMER_START.push('summerApplicants');

OPENING_CHECKS.push(
  (school) => {
    const teachers = school.staff.filter((p) => p.role === 'teacher').length;
    const lacking = teachers > 0 ? school.hiringNeeds().filter((n) => n.role === 'teacher').map((n) => n.subject) : [];
    return { text: teachers === 0 ? 'Teachers (press Staff)' : 'A teacher for every class' + (lacking.length ? ' (lacking: ' + lacking.join(', ') + ')' : ''),
      ok: teachers > 0 && lacking.length === 0 };
  },
  (school) => ({ text: 'A cook for the cafeteria', ok: school.staff.some((p) => p.role === 'cook') }),
);

SAVED.push('applicants', 'scheduleOld');
