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
    const roles = Object.keys(ROLES).filter((r) => r !== 'teacher');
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
    applicant.lastDay = this.phase === 'school' ? this.day : 0;   // (not today any more: from tomorrow)
    applicant.starts = true;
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
    this.scheduleOld = true;   // (who's lacking now? see hiringNeeds)
    // Only what's missing is filled in: nobody else moves.
    const teachers = this.staff.filter((t) => t.role === 'teacher');
    for (const l of this.lessons) {
      if (l.teacher && !teachers.some((t) => t.id === l.teacher)) {
        l.teacher = null;
      }
      if (!l.teacher) {
        const free = teachers.filter((t) => (t.main === l.subject || t.second === l.subject) && !this.lessonOfTeacher(t.id, l.period) &&
          this.loadOf(t.id) < SCHEDULE_RULES.mostLoad)
          .sort((a, b) => (a.main === l.subject ? 0 : 1) - (b.main === l.subject ? 0 : 1) || this.loadOf(a.id) - this.loadOf(b.id));
        if (free.length > 0) {
          l.teacher = free[0].id;
        }
      }
    }
  },

  loadOf(teacherId) {
    return this.lessons.filter((l) => l.teacher === teacherId).length;
  },

  // The classes there have to be, with who could teach them: during the year
  // that's the master schedule. Before it, the best one the game can think of.
  expectedLessons() {
    if (this.phase === 'school' && this.lessons.length > 0) {
      return this.lessons;
    }
    const rooms = Object.values(this.rooms).filter((r) => r.works && ROOM_TYPES[r.use].teaching).map((r) => r.id + r.use).join();
    if (this.scheduleOld || !this.outlook || this.outlook.rooms !== rooms) {
      this.scheduleOld = false;
      this.outlook = { rooms: rooms, lessons: this.makeMaster().lessons };
    }
    return this.outlook.lessons;
  },

  // The jobs nobody does: [{ role, subject, label, why }], the most needed
  // first. There's always at least one applicant who could do it.
  hiringNeeds() {
    const needs = [];
    if (this.students.length === 0 && this.phase === 'planning') {
      this.enrolFirstStudents();
    }
    const missing = {};
    this.expectedLessons().filter((l) => !l.teacher).forEach((l) => { missing[l.subject] = (missing[l.subject] || 0) + 1; });
    Object.entries(missing).sort((a, b) => b[1] - a[1]).forEach(([subject, n]) => {
      needs.push({ role: 'teacher', subject: subject, label: subject + ' teacher', why: counted(n, 'class', 'classes') + ' without a teacher' });
    });
    const students = this.students.length;
    const count = (role) => this.staff.filter((p) => p.role === role).length;
    if (count('cook') * LUNCH_RULES.perCook < students) {
      needs.push({ role: 'cook', label: ROLES.cook.label, why: 'One for every ' + LUNCH_RULES.perCook + ' students' });
    }
    if (count('custodian') * 60 < students) {
      needs.push({ role: 'custodian', label: ROLES.custodian.label, why: 'One for every 60 students' });
    }
    // An office that waits for someone: possible, not needed.
    for (const [role, def] of Object.entries(ROLES)) {
      if (def.room && count(role) === 0 && this.roomsFor(def.room).length > 0) {
        needs.push({ role: role, label: def.label, why: role === 'librarian' ? 'The library is ready' : 'Their office is ready', optional: true });
      }
    }
    for (const need of needs) {
      if (!this.applicants.some((a) => this.fitsNeed(a, need))) {
        this.applicants.push(this.makeApplicant(need.role, need.subject));
      }
    }
    return needs;
  },
  fitsNeed(person, need) {
    return person.role === need.role && (!need.subject || person.main === need.subject || person.second === need.subject);
  },

  // Hire what's lacking, from the best applicants, and plan the year. optional: also for the
  // offices that wait for someone (nurse, secretary...). (For the dev tools and the tests.)
  hireSuggested(most = 30, optional = false) {
    let hired = 0;
    for (; hired < most; hired++) {
      const need = this.hiringNeeds().find((n) => optional || !n.optional);
      if (!need) {
        break;
      }
      const fits = this.applicants.filter((a) => a.role === need.role && (!need.subject || a.main === need.subject))
        .sort((a, b) => b.skill - a.skill);
      this.hire(fits[0] || this.makeApplicant(need.role, need.subject));
    }
    if (this.phase !== 'school') {
      this.autoSchedule();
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
    return { text: teachers === 0 ? 'Teachers (PlusSchool shows the vacant jobs)' : 'A teacher for every class' + (lacking.length ? ' (lacking: ' + lacking.join(', ') + ')' : ''),
      ok: teachers > 0 && lacking.length === 0, open: (ui) => ui.openWindow('plus', { tab: 'staff' }) };
  },
  (school) => {
    const full = school.fullSchedules();
    const all = Math.max(START_STUDENTS, school.students.length);
    return { text: 'Students with a full schedule: ' + full + ' of ' + all + (full < all ? ' (PlusSchool, Schedule: ' + (school.lessons.length === 0 ? 'auto populate a master schedule' : 'assign students') + ')' : ''), ok: full >= all, open: (ui) => ui.openWindow('plus', { tab: 'schedule' }) };
  },
  (school) => ({ text: 'A cook for the cafeteria', ok: school.staff.some((p) => p.role === 'cook'), open: (ui) => ui.openWindow('plus', { tab: 'staff' }) }),
);

SAVED.push('applicants', 'scheduleOld');
