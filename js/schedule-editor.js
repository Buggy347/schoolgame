// schedule-editor.js - part of the school game (index.html lists every file).
//  PlusSchool's Schedule tab: the master schedule (a row for each teacher, a
//  column for each period), changing it by hand, and assigning the students.
//  What the player places is locked: a suggestion keeps it. And one student's
//  own classes, on their page.

Object.assign(SchoolScene.prototype, {

  // Who or what is in the way of a class in this period? '' when nothing is.
  scheduleClash(lesson, period, teacher, room) {
    const busy = this.lessons.find((o) => o !== lesson && o.period === period && ((teacher && o.teacher === teacher) || (room && o.room === room)));
    return !busy ? '' : teacher && busy.teacher === teacher ? this.nameOf(this.personById(teacher)) + ' teaches ' + courseName(busy) + ' then'
      : courseName(busy) + ' is in ' + this.roomName(this.rooms[room]) + ' then';
  },
  // The best room that's free for a subject in a period, or null.
  freeRoomFor(subject, period, not) {
    return Object.values(this.rooms).filter((r) => this.roomFits(r, subject) && !this.scheduleClash(not, period, null, r.id))
      .sort((a, b) => SUBJECTS[subject].rooms.indexOf(a.use) - SUBJECTS[subject].rooms.indexOf(b.use) || b.seats.length - a.seats.length)[0] || null;
  },

  // A new class in the master schedule. Returns it, or a text that says why not.
  addLesson(grade, subject, period, teacherId) {
    const teacher = teacherId ? this.personById(teacherId) : null;
    if (teacher && teacher.main !== subject && teacher.second !== subject) {
      return this.nameOf(teacher) + ' can\'t teach ' + subject;
    }
    if (teacher && this.loadOf(teacher.id) >= SCHEDULE_RULES.mostLoad) {
      return this.nameOf(teacher) + ' teaches ' + SCHEDULE_RULES.mostLoad + ' classes already, the most a teacher can';
    }
    const clash = this.scheduleClash(null, period, teacherId, null);
    if (clash) {
      return clash;
    }
    const room = this.freeRoomFor(subject, period, null);
    const lesson = { id: this.nextLessonId++, grade: grade, subject: subject, period: period, teacher: teacherId || null, room: room ? room.id : null, team: null, locked: true, movedFrom: null };
    this.lessons.push(lesson);
    this.masterChanged();
    return lesson;
  },
  removeLesson(lesson) {
    this.dropFromStudents(lesson);
    this.lessons = this.lessons.filter((l) => l !== lesson);
    this.masterChanged();
  },
  dropFromStudents(lesson) {
    this.studentsIn(lesson).forEach((s) => { s.schedule = s.schedule.map((id) => (id === lesson.id ? null : id)); });
    this.scheduleChanged();
  },
  masterChanged() {
    this.assignOld = true;
    this.scheduleOld = true;
    this.scheduleChanged();
  },

  // Change one class. change: { teacher: id }, { room: id } or { period: n }.
  // Returns '' when it's done, or why not.
  editLesson(lesson, change) {
    if ('teacher' in change) {
      const teacher = this.personById(change.teacher);
      if (teacher.main !== lesson.subject && teacher.second !== lesson.subject) {
        return this.nameOf(teacher) + ' can\'t teach ' + lesson.subject;
      }
      const why = this.scheduleClash(lesson, lesson.period, teacher.id, null) ||
        (lesson.teacher !== teacher.id && this.loadOf(teacher.id) >= SCHEDULE_RULES.mostLoad ? this.nameOf(teacher) + ' teaches ' + SCHEDULE_RULES.mostLoad + ' classes already' : '');
      if (why) {
        return why;
      }
      lesson.teacher = teacher.id;
      this.scheduleOld = true;
    }
    if ('room' in change) {
      const room = this.rooms[change.room];
      if (!this.roomFits(room, lesson.subject)) {
        return lesson.subject + ' can\'t be taught in ' + this.roomName(room);
      }
      const why = this.scheduleClash(lesson, lesson.period, null, room.id);
      if (why) {
        return why;
      }
      lesson.room = room.id;
      lesson.movedFrom = null;
    }
    if ('period' in change && change.period !== lesson.period) {
      const why = this.scheduleClash(lesson, change.period, lesson.teacher, null);
      if (why) {
        return why;
      }
      // (Its room may be taken then: another one, if there is one.)
      if (this.scheduleClash(lesson, change.period, null, lesson.room)) {
        const room = this.freeRoomFor(lesson.subject, change.period, lesson);
        if (!room) {
          return 'No room is free in period ' + (change.period + 1);
        }
        lesson.room = room.id;
        lesson.movedFrom = null;
      }
      this.dropFromStudents(lesson);
      lesson.period = change.period;
      this.masterChanged();
    }
    lesson.locked = true;
    return '';
  },

  // The "Assign students" button. During the year only those who miss a class
  // get a new schedule: the others keep theirs.
  assignStudentsNow() {
    const lacking = new Set(this.missingClasses().flatMap((m) => m.students));
    const missing = this.assignAll(this.phase === 'school' ? [...lacking] : null);
    this.assignOld = false;
    return missing;
  },

  // ----- ONE STUDENT -----

  // Give a student another class (a lesson), 'lunch' or nothing (null) in a
  // period. The rest of their day is arranged around it. Returns '' or why not.
  changeSchedule(s, period, choice) {
    const picks = s.picks || { lessons: [], lunch: null };
    const before = { schedule: s.schedule, picks: s.picks };
    let lessons = picks.lessons.filter((id) => { const l = this.lessons.find((o) => o.id === id); return l && l.period !== period && (!choice || l.subject !== choice.subject); });
    let lunch = picks.lunch === period ? null : picks.lunch;
    if (choice === 'lunch') {
      if (!LUNCH_PERIODS.includes(period)) {
        return 'Lunch is in period ' + LUNCH_PERIODS.map((p) => p + 1).join(', ').replace(/, (\d)$/, ' or $1');
      }
      lunch = period;
    } else if (choice) {
      if (choice.grade !== s.grade) {
        return courseName(choice) + ' isn\'t for ' + GRADE_NAMES[s.grade].many.toLowerCase();
      }
      if (this.studentsIn(choice).filter((o) => o !== s).length >= this.classSize) {
        return courseName(choice) + ' in period ' + (period + 1) + ' is full';
      }
      lessons = lessons.concat(choice.id);
    }
    s.picks = { lessons: lessons, lunch: lunch };
    this.assignAll([s]);
    // (Nothing left for lunch: then it can't be done.)
    if (this.lunchOf(s) < 0) {
      Object.assign(s, before);
      this.scheduleChanged();
      return 'Then there\'s no time left for lunch';
    }
    if (this.phase === 'school' && s.here) {
      this.goToSlot(s);
    }
    return '';
  },
});

// ----- THE TAB -----

const MASTER = { names: 122, row: 31, guide: 76, top: 178, bottom: 398 };

function drawScheduleTab(page, args, school) {
  const running = school.phase === 'school';
  const canResize = !running || school.day === 1;
  const none = school.lessons.length === 0;
  const forget = () => { args.lesson = args.spot = null; args.problem = ''; args.clearing = false; };
  page.buttons(16, 48, 500, args.clearing && !none ? [
    { label: 'Yes, clear the whole schedule', action: () => { school.clearMaster(); forget(); }, opts: { paint: 'picked' } },
    { label: 'No, keep it', action: () => { args.clearing = false; } },
  ] : [
    { label: 'Auto Populate New Master Schedule', action: () => { school.autoSchedule(); forget(); }, opts: { paint: none ? 'picked' : 'normal' } },
    { label: 'Assign students', action: () => { school.assignStudentsNow(); forget(); }, opts: { locked: none, paint: school.assignOld ? 'picked' : 'normal' } },
    { label: 'Clear schedule', action: () => { args.clearing = true; }, opts: { locked: none, paint: 'danger' } },
  ]);
  const sizes = SCHEDULE_RULES.classSizes;
  page.plain(page.width - 24 - sizes.length * 32, 50, 'At most in a class:', 'small').setOrigin(1, 0);
  page.buttons(page.width - 18 - sizes.length * 32, 48, sizes.length * 34, sizes.map((n) => ({
    label: String(n), action: () => { school.classSize = n; school.masterChanged(); }, opts: { picked: school.classSize === n, locked: !canResize, pad: { x: 5, y: 1 } },
  })));

  drawScheduleGuide(page, args, school, running);

  // The grid: a row for each teacher, and rows for classes nobody teaches.
  const wide = Math.floor((page.width - MASTER.names - 26) / PERIODS.length);
  const rows = school.staff.filter((p) => p.role === 'teacher').sort((a, b) => (a.main < b.main ? -1 : a.main > b.main ? 1 : a.id - b.id))
    .map((t) => ({ teacher: t, at: ALL_PERIODS.map((p) => school.lessonOfTeacher(t.id, p)) }));
  const nobody = ALL_PERIODS.map((p) => school.lessons.filter((l) => !l.teacher && l.period === p));
  for (let n = 0; n < Math.max(...nobody.map((list) => list.length)); n++) {
    rows.push({ teacher: null, at: nobody.map((list) => list[n] || null) });
  }
  const shown = Math.floor((MASTER.bottom - MASTER.top) / MASTER.row);
  args.firstRow = clamp(args.firstRow || 0, 0, Math.max(0, rows.length - shown));
  if (rows.length > shown) {
    page.onWheel = (d) => { args.firstRow = clamp(args.firstRow + d, 0, rows.length - shown); page.ui.pageOld = true; };
    page.plain(16, MASTER.top - 18, 'Mouse wheel: more', 'small', { color: THEME.color.dim });
  }
  ALL_PERIODS.forEach((p) => page.plain(16 + MASTER.names + p * wide, MASTER.top - 18, (p + 1) + '.  ' + clockText(PERIODS[p].start).replace(/ .m$/, ''), 'small', { color: THEME.color.title }));
  if (rows.length === 0) {
    page.words(16, MASTER.top + 14, 600, 'Nobody teaches here yet. Hire teachers first, on the Staff tab.', 'small');
  }
  const picked = school.lessons.find((l) => l.id === args.lesson) || null;
  rows.slice(args.firstRow, args.firstRow + shown).forEach((row, n) => {
    const y = MASTER.top + n * MASTER.row;
    const t = row.teacher;
    fitPlain(page.plain(16, y, '', 'small', { color: t ? '#ffffff' : '#fca790' }), t ? t.last + ' (' + school.loadOf(t.id) + ')' : 'No teacher yet', MASTER.names - 6);
    if (t) {
      fitPlain(page.plain(16, y + 13, '', 'small', { color: THEME.color.dim }), (SUBJECTS[t.main].short || t.main) + ', ' + (SUBJECTS[t.second].short || t.second), MASTER.names - 6);
    }
    row.at.forEach((l, p) => {
      const x = 16 + MASTER.names + p * wide;
      const spot = args.spot && t && args.spot.teacher === t.id && args.spot.period === p;
      if (!l) {
        if (t) {
          const box = page.add(page.ui.add.rectangle(x, y, wide - 3, MASTER.row - 3, 0x3e3546, spot ? 1 : 0.6).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
          box.name = 'spot';
          if (spot) {
            box.setStrokeStyle(2, THEME.color.windowEdge);
          }
          box.on('pointerdown', () => { args.spot = spot ? null : { teacher: t.id, period: p }; args.lesson = null; args.problem = ''; page.ui.pageOld = true; });
          page.plain(x + wide / 2 - 2, y + 14, '+', 'small', { color: THEME.color.dim }).setOrigin(0.5);
        }
        return;
      }
      const box = page.add(page.ui.add.rectangle(x, y, wide - 3, MASTER.row - 3, SUBJECTS[l.subject].color, l === picked ? 0.7 : 0.32).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
      box.name = 'class';
      if (l === picked) {
        box.setStrokeStyle(2, THEME.color.windowEdge);
      }
      box.on('pointerdown', () => { args.lesson = l === picked ? null : l.id; args.spot = null; args.problem = ''; page.ui.pageOld = true; });
      fitPlain(page.plain(x + 4, y - 1, '', 'small', { color: '#ffffff' }), courseShort(l), wide - 9);
      const room = school.rooms[l.room];
      const good = school.roomFits(room, l.subject);
      fitPlain(page.plain(x + 4, y + 13, '', 'small', { color: good ? '#c7dcd0' : '#fca790' }),
        (room && ROOM_TYPES[room.use] ? ROOM_TYPES[room.use].short + ' ' + room.number : 'No room') + ' · ' + school.studentsIn(l).length, wide - 9);
    });
  });

  page.line(MASTER.bottom + 4);
  const top = MASTER.bottom + 10;
  if (args.problem) {
    page.plain(16, page.height - 20, args.problem, 'small', { color: '#fca790' });
  }
  if (picked) {
    drawLessonEditor(page, args, school, picked, top);
  } else if (args.spot && school.personById(args.spot.teacher)) {
    drawSpotEditor(page, args, school, top);
  } else {
    drawScheduleState(page, args, school, top);
  }
}

// At the top: how a schedule works, for someone who has never made one.
function drawScheduleGuide(page, args, school, running) {
  const steps = [
    'Every student needs ' + CLASSES_EACH + ' different classes and one lunch each day. Lunch is in period 4, 5 or 6.',
    'Every class needs a teacher who knows the subject and a room with enough seats.',
    'The easy way: press "Auto Populate New Master Schedule". It plans every class and gives each student a schedule.',
    'The hands-on way: click a + to add a class. Click a class to change it. Then press "Assign Students".',
  ];
  page.add(page.ui.add.rectangle(12, MASTER.guide - 2, page.width - 24, 80, 0x3e3546, 0.7).setOrigin(0, 0));
  steps.forEach((text, n) => {
    page.plain(20, MASTER.guide + 2 + n * 18, (n + 1) + '.', 'small', { color: THEME.color.title });
    page.plain(38, MASTER.guide + 2 + n * 18, text, 'small', { color: '#ffffff' });
  });
}

// Nothing is picked: how it's going, and what's wrong.
function drawScheduleState(page, args, school, top) {
  page.text(16, top, 'Students', 'panelTitle');
  const full = school.fullSchedules();
  const all = school.students.length;
  page.plain(16, top + 20, full + ' of ' + all + ' have a full day: ' + CLASSES_EACH + ' classes and a lunch', 'small', { color: full === all ? '#91db69' : '#f9c22b' });
  page.words(16, top + 42, 320, (school.assignOld && school.lessons.length > 0 ? 'Something changed. Press "Assign Students" to give everyone their classes.\n' : '') +
    'Fr, So, Jr and Sr mean freshman, sophomore, junior and senior. Under each class you see its room and its number of students.', 'small', { color: THEME.color.dim });
  // The issues, in a box that stands out: red, or green when there are none.
  const problems = school.scheduleProblems();
  const bad = problems.length > 0;
  const x = 352;
  const width = page.width - x - 14;
  const height = page.height - top - 10;
  page.add(page.ui.add.rectangle(x, top - 2, width, height, bad ? 0x5a2430 : 0x165a4c, 0.55).setOrigin(0, 0).setStrokeStyle(2, bad ? 0xe83b3b : 0x1ebc73));
  page.plain(x + 10, top + 2, 'Current Scheduling Issues:', 'heading', { color: '#ffffff' });
  if (!bad) {
    page.words(x + 10, top + 27, width - 20, 'None! Every class has a teacher, a room and enough seats. Every student has a full day.', 'small', { color: '#91db69' });
    return;
  }
  // (Two columns when there are many.)
  const rows = Math.floor((height - 30) / 16);
  const half = problems.length > rows ? (width - 20) / 2 : width - 20;
  problems.slice(0, rows * 2).forEach((text, n) => {
    fitPlain(page.plain(x + 10 + Math.floor(n / rows) * half, top + 27 + (n % rows) * 16, '', 'small', { color: '#ffffff' }), '• ' + text, half - 6);
  });
}

// An empty spot: which course?
function drawSpotEditor(page, args, school, top) {
  const { teacher, period } = args.spot;
  const t = school.personById(teacher);
  page.plain(16, top, school.nameOf(t) + ', period ' + (period + 1) + ': add a class', 'panelTitle');
  let y = top + 24;
  for (const subject of [t.main, t.second]) {
    page.plain(16, y + 2, subject + (subject === t.main ? '' : ' (second)'), 'small');
    page.buttons(150, y, page.width - 166, GRADE_LEVELS.map((grade) => {
      const there = school.lessons.filter((l) => l.grade === grade && l.subject === subject).length;
      return { label: GRADE_NAMES[grade].one + (there ? ' (' + there + ' now)' : ''), action: () => {
        const made = school.addLesson(grade, subject, period, teacher);
        args.problem = typeof made === 'string' ? made : '';
        if (!args.problem) {
          args.spot = null;
          args.lesson = made.id;
        }
      } };
    }));
    y += 26;
  }
  page.plain(16, y + 4, 'It gets the best room that\'s free then. You can pick another one after that.', 'small', { color: THEME.color.dim });
}

function drawLessonEditor(page, args, school, l, top) {
  const size = school.studentsIn(l).length;
  page.plain(16, top, courseName(l) + ', period ' + (l.period + 1) + ' · ' + counted(size, 'student') + ' of at most ' + school.classSize, 'panelTitle');
  page.button(page.width - 16, top, 'Remove this class', () => { school.removeLesson(l); args.lesson = null; }, { origin: [1, 0] });
  const change = (what) => { args.problem = school.editLesson(l, what); };
  let y = top + 24;
  page.text(16, y + 2, 'Period', 'small');
  y = page.buttons(90, y, 680, ALL_PERIODS.map((p) => ({ label: String(p + 1), action: () => change({ period: p }), opts: { picked: p === l.period } })));
  page.text(16, y + 3, 'Teacher', 'small');
  const teachers = school.staff.filter((t) => t.role === 'teacher' && (t.main === l.subject || t.second === l.subject));
  if (teachers.length === 0) {
    page.plain(90, y + 3, 'Nobody can teach this: hire someone (the Staff tab).', 'small', { color: '#fca790' });
    y += 24;
  } else {
    y = page.buttons(90, y + 1, 680, teachers.slice(0, 10).map((t) => ({
      label: t.last + ' (' + t.skill + (t.main === l.subject ? '' : ', second') + ')', action: () => change({ teacher: t.id }), opts: { picked: t.id === l.teacher },
    })));
  }
  page.text(16, y + 3, 'Room', 'small');
  const rooms = Object.values(school.rooms).filter((r) => school.roomFits(r, l.subject))
    .sort((a, b) => (a.id === l.room ? -1 : b.id === l.room ? 1 : school.scheduleClash(l, l.period, null, a.id).length - school.scheduleClash(l, l.period, null, b.id).length));
  page.buttons(90, y + 1, 680, rooms.slice(0, 14).map((r) => ({
    label: ROOM_TYPES[r.use].short + ' ' + r.number + ' (' + r.seats.length + ')', action: () => change({ room: r.id }), opts: { picked: r.id === l.room },
  })));
}

// ----- A STUDENT'S OWN SCHEDULE (on their page, see plusschool.js) -----

// Their eight periods. A click on one shows what they could have instead.
function drawStudentSchedule(page, args, school, s, x, y) {
  page.text(x, y, 'Schedule (click to change)', 'small', { color: THEME.color.title });
  ALL_PERIODS.forEach((p) => {
    const top = y + 15 + p * 14;
    const l = school.lessonOf(s, p);
    const lunch = s.schedule && s.schedule[p] === 'lunch';
    const own = s.picks && (l ? s.picks.lessons.includes(l.id) : lunch && s.picks.lunch === p);
    const row = page.add(page.ui.add.rectangle(x - 4, top, page.width - x - 8, 14, 0xffffff, args.slot === p ? 0.18 : 0.001).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
    row.name = 'period';
    row.on('pointerdown', () => { args.slot = args.slot === p ? null : p; args.problem = ''; page.ui.pageOld = true; });
    fitPlain(page.plain(x, top - 1, '', 'small', { color: l || lunch ? THEME.color.soft : '#fca790' }),
      (p + 1) + '.  ' + (lunch ? 'Lunch' : l ? l.subject + ', ' + (school.rooms[l.room] ? school.roomName(school.rooms[l.room]) : 'no room') : 'Nothing') + (own ? ' (your pick)' : ''), page.width - x - 12);
  });
}

function drawScheduleChoices(page, args, school, s, x, y) {
  const p = args.slot;
  page.plain(x, y, 'Period ' + (p + 1) + ', ' + clockText(PERIODS[p].start), 'panelTitle');
  y += 22;
  const now = s.schedule ? s.schedule[p] : null;
  const choose = (choice) => () => { args.problem = school.changeSchedule(s, p, choice); };
  const list = school.lessons.filter((l) => l.grade === s.grade && l.period === p).slice(0, 9).map((l) => ({
    label: l.subject + ' (' + school.studentsIn(l).length + '/' + school.classSize + ')', action: choose(l), opts: { picked: now === l.id },
  }));
  if (LUNCH_PERIODS.includes(p)) {
    list.push({ label: 'Lunch', action: choose('lunch'), opts: { picked: now === 'lunch' } });
  }
  y = page.buttons(x, y, page.width - x - 12, list) + 4;
  if (list.length === 0) {
    y += page.words(x, y, page.width - x - 14, 'There are no classes for ' + GRADE_NAMES[s.grade].many.toLowerCase() + ' in this period.', 'small').height + 6;
  }
  const lacks = school.missingClasses().filter((m) => m.students.includes(s)).map((m) => m.subject);
  if (lacks.length > 0) {
    y += page.words(x, y, page.width - x - 14, 'This day has no place for: ' + lacks.join(', ') + '.', 'small', { color: '#f9c22b' }).height + 6;
  }
  if (args.problem) {
    y += page.words(x, y, page.width - x - 14, args.problem, 'small', { color: '#fca790' }).height + 6;
  }
  if (s.picks) {
    y = page.buttons(x, y, page.width - x - 12, [{ label: 'Forget my picks', action: () => { s.picks = null; school.assignAll([s]); } }]) + 4;
  }
  page.words(x, y, page.width - x - 14, 'The rest of the day is arranged around what you pick. Your picks stay when you assign students again.', 'small', { color: THEME.color.dim });
}
