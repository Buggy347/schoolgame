// grades.js - part of the school game (index.html lists every file).
//  Learning: what every class does to each student's grade. The target is a
//  list of causes (see causes.js), so the game can always say why. (Methods of
//  the school scene.)

const GRADES = {
  start: 70,          // where every student starts
  step: 0.15,         // each class moves the grade this much of the way to its target
  skill: 8,           // the best teacher: +8, the worst: -8
  second: -2,         // a teacher's second subject
  mood: 6,            // the happiest student: +6
  crowdFrom: 20,      // classes over this size cost...
  crowding: -0.6,     // ...this much for each student more
  library: 2,
  missed: 45,         // the target of a class they missed
  pass: 60,
};

Object.assign(SchoolScene.prototype, {

  // Why a student learns what they learn in a class. here: { late } or null
  // when they weren't there.
  lessonCauses(student, lesson, room, teacher, size, here) {
    const causes = [{ text: 'Starting point', amount: GRADES.start }];
    const add = (text, amount) => {
      const n = Math.round(amount * 10) / 10;
      if (n) {
        causes.push({ text: text, amount: n });
      }
    };
    add('Talent for ' + lesson.subject, student.talents[lesson.subject]);
    causes.push(...this.traitCauses(student, 'grade', lesson.subject));
    add('Mood', (student.mood - 50) / 50 * GRADES.mood);
    if (teacher) {
      add('Teacher (' + this.nameOf(teacher) + ')', (teacher.skill - 50) / 45 * GRADES.skill + (STAFF_TRAITS[teacher.trait].grade || 0));
      add('Teacher\'s mood', (teacher.mood - 55) / 45 * 3);
      add('Teacher\'s second subject', teacher.main !== lesson.subject ? GRADES.second : 0);
    } else {
      add('No teacher', -18);
    }
    if (room) {
      add('Room quality', this.roomQuality(room));
      const subject = SUBJECTS[lesson.subject];
      add(subject.noRoom || '', room.use !== subject.rooms[0] ? subject.without || 0 : 0);
      add('No seat', here && here.noSeat ? -8 : 0);
      add('Construction noise', this.noiseIn ? this.noiseIn(room) : 0);
    } else {
      add('No room', -15);
    }
    add('Big class (' + size + ')', size > GRADES.crowdFrom ? (size - GRADES.crowdFrom) * GRADES.crowding : 0);
    add('Library', this.roomsFor('library').length > 0 ? GRADES.library : 0);
    add('Class supplies', this.suppliesEffect ? this.suppliesEffect() : 0);
    add('Hungry', lesson.period > this.lunchOf(lesson.group) && student.ate === false ? -3 : 0);
    add('Late', here && here.late ? -4 : 0);
    return causes;
  },

  // A class is over: everyone learns (or doesn't).
  endPeriod(period) {
    if (this.phase !== 'school') {
      return;
    }
    for (const group of this.groups) {
      const lesson = this.lessonFor(group.name, period);
      if (!lesson) {
        continue;
      }
      const room = this.roomFits(this.rooms[lesson.room], lesson.subject) ? this.rooms[lesson.room] : null;
      const teacher = this.teacherInClass(lesson, room);
      const students = this.groupStudents(group.name);
      for (const s of students) {
        const at = s.here && room ? s.arrived[period] : null;
        const noRoom = s.here && !room;
        const here = at !== null || noRoom ? { late: at !== null && at > PERIODS[period].start + ARRIVE.grace, noSeat: s.problem === 'noSeat' } : null;
        this.learn(s, lesson, room, teacher, students.length, here);
      }
      if (room) {
        this.addDirt(room, students.length * 0.35);
      }
    }
    // Walking about makes the hallways dirty.
    for (const room of Object.values(this.rooms)) {
      if (!room.use && room.tiles.length > 12) {
        this.addDirt(room, this.students.length * 0.12);
      }
    }
  },

  // The teacher, if they made it to the room.
  teacherInClass(lesson, room) {
    const teacher = lesson.teacher ? this.personById(lesson.teacher) : null;
    if (!teacher || !teacher.here || !room) {
      return null;
    }
    return this.roomIdAt[this.tileIndex(teacher.tileX, teacher.tileY)] === room.id ? teacher : null;
  },

  learn(s, lesson, room, teacher, size, here) {
    const course = s.courses[lesson.subject] = s.courses[lesson.subject] ||
      { grade: null, target: 0, causes: [], lessons: 0, late: 0, missed: 0 };
    if (here) {
      course.causes = this.lessonCauses(s, lesson, room, teacher, size, here);
      course.late += here.late ? 1 : 0;
    } else {
      course.causes = [{ text: 'Missed the last class', amount: GRADES.missed }];
      course.missed++;
    }
    course.target = clamp(sumCauses(course.causes), 0, 100);
    course.grade = course.grade === null ? (here ? course.target : GRADES.start - 5) : course.grade + (course.target - course.grade) * GRADES.step;
    course.lessons++;
  },

  // After school: how each student's day went, for their record.
  countAttendance() {
    if (this.phase !== 'school') {
      return;
    }
    const today = { present: 0, late: 0, absent: 0, lateClasses: 0, classes: 0 };
    for (const s of this.students) {
      if (s.absent || s.arrived.every((a) => a === null)) {
        s.days.absent++;
        today.absent++;
        continue;
      }
      const late = s.arrived.filter((at, p) => at !== null && at > PERIODS[p].start + ARRIVE.grace).length;
      s.days.present++;
      s.days.late += late > 0 ? 1 : 0;
      s.lateToday = late;
      today.present++;
      today.late += late > 0 ? 1 : 0;
      today.lateClasses += late;
      today.classes += s.arrived.filter((at) => at !== null).length;
    }
    this.attendance = today;
  },
});

PERIODS.forEach((p, n) => DAY_EVENTS.push([p.end, (school) => school.endPeriod(n)]));
DAY_EVENTS.push([TIME.leave + 1, (school) => school.countAttendance()]);
