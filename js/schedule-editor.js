// schedule-editor.js - part of the school game (index.html lists every file).
//  PlusSchool's Schedule tab: every class's day, and changing it by hand.
//  What the player changes is locked: planning automatically keeps it.

Object.assign(SchoolScene.prototype, {

  // Change one lesson. change: { teacher: id }, { room: id } or { period: n }
  // (swaps with what the class has then). Returns '' when it's done, or why not.
  editLesson(lesson, change) {
    const others = this.lessons.filter((l) => l !== lesson && l.half === lesson.half);
    if ('teacher' in change) {
      const teacher = this.personById(change.teacher);
      if (teacher.main !== lesson.subject && teacher.second !== lesson.subject) {
        return this.nameOf(teacher) + ' can\'t teach ' + lesson.subject;
      }
      const clash = others.find((l) => l.period === lesson.period && l.teacher === teacher.id);
      if (clash) {
        return this.nameOf(teacher) + ' teaches ' + clash.group + ' then';
      }
      lesson.teacher = teacher.id;
    }
    if ('room' in change) {
      const room = this.rooms[change.room];
      if (!this.roomFits(room, lesson.subject)) {
        return lesson.subject + ' can\'t be taught in ' + this.roomName(room);
      }
      const clash = others.find((l) => l.period === lesson.period && l.room === room.id);
      if (clash) {
        return clash.group + ' is in ' + this.roomName(room) + ' then';
      }
      lesson.room = room.id;
      lesson.movedFrom = null;
    }
    if ('period' in change) {
      const other = others.find((l) => l.group === lesson.group && l.period === change.period);
      if (!other && !LUNCH_PERIODS.includes(lesson.period)) {
        return 'Lunch has to be in period 2, 3 or 4';   // (it takes this lesson's place)
      }
      const clashFor = (l, period, not) => {
        const busy = others.concat(lesson).find((o) => o !== l && o !== not && o.period === period && ((l.teacher && o.teacher === l.teacher) || (l.room && o.room === l.room)));
        return busy ? (busy.teacher === l.teacher && l.teacher ? this.nameOf(this.personById(l.teacher)) : this.roomName(this.rooms[l.room])) + ' is taken by ' + busy.group + ' in period ' + (period + 1) : '';
      };
      const why = clashFor(lesson, change.period, other) || (other ? clashFor(other, lesson.period, lesson) : '');
      if (why) {
        return why;
      }
      if (other) {
        other.period = lesson.period;
        other.locked = true;
      }
      lesson.period = change.period;
    }
    lesson.locked = true;
    return '';
  },

  // Another elective for a class: the new one takes the old one's place.
  changeElective(group, index, subject) {
    const old = group.electives[index];
    if (group.electives.includes(subject)) {
      return group.name + ' has ' + subject + ' already';
    }
    group.electives[index] = subject;
    group.keepElectives = true;
    for (const l of this.lessons.filter((o) => o.group === group.name && o.subject === old)) {
      l.subject = subject;
      l.teacher = null;
      l.room = null;
      l.locked = false;
    }
    this.autoSchedule();
    return '';
  },
});

function drawScheduleTab(page, args, school) {
  if (school.lessons.length === 0 || school.scheduleOld) {
    school.hiringNeeds();   // (plans it when needed)
  }
  args.half = args.half === undefined ? (school.phase === 'school' ? school.half() : 0) : args.half;
  page.buttons(16, 48, 260, [0, 1].map((h) => ({
    label: h === 0 ? 'Semester 1 (days 1-10)' : 'Semester 2 (11-20)', action: () => { args.half = h; args.lesson = null; }, opts: { picked: args.half === h },
  })));
  page.buttons(300, 48, 470, [
    { label: 'Plan it again', action: () => { school.autoSchedule([args.half]); args.lesson = null; } },
    { label: 'Unlock all', action: () => { school.lessons.forEach((l) => { l.locked = false; }); school.groups.forEach((g) => { g.keepElectives = false; }); } },
  ]);
  page.plain(480, 50, 'At most in a class:', 'small');
  const canResize = school.phase !== 'school' || school.day === 1;
  page.buttons(582, 48, 190, SCHEDULE_RULES.classSizes.map((n) => ({
    label: String(n), action: () => { school.classSize = n; school.lessons.forEach((l) => { l.locked = false; }); school.autoSchedule(); }, opts: { picked: school.classSize === n, locked: !canResize, pad: { x: 5, y: 2 } },
  })));

  // The grid: a row for each class, a column for each period. The free one is lunch.
  const wide = Math.floor((page.width - 74 - 12) / PERIODS.length);
  const picked = school.lessons.find((l) => l.id === args.lesson) || null;
  const bottom = picked ? 340 : page.height - 10;
  const rowHeight = Math.min(48, Math.floor((bottom - 96) / Math.max(1, school.groups.length)));
  const shown = Math.max(1, Math.floor((bottom - 96) / Math.max(33, rowHeight)));
  const height = Math.max(33, rowHeight);
  args.firstGroup = clamp(args.firstGroup || 0, 0, Math.max(0, school.groups.length - shown));
  if (school.groups.length > shown) {
    page.onWheel = (d) => { args.firstGroup = clamp(args.firstGroup + d, 0, school.groups.length - shown); page.ui.pageOld = true; };
  }
  ALL_PERIODS.forEach((p) => page.plain(74 + p * wide, 76, 'Period ' + (p + 1) + ', ' + clockText(PERIODS[p].start), 'small', { color: THEME.color.title }));
  school.groups.slice(args.firstGroup, args.firstGroup + shown).forEach((g, n) => {
    const y = 94 + n * height;
    page.plain(16, y + 2, g.name, 'panelTitle');
    page.plain(16, y + 17, school.groupStudents(g.name).length + ' st.', 'small', { color: THEME.color.dim });
    ALL_PERIODS.forEach((p) => {
      const l = school.lessonFor(g.name, p, args.half);
      const x = 74 + p * wide;
      if (!l) {
        page.add(page.ui.add.rectangle(x, y, wide - 4, height - 3, 0x3e3546).setOrigin(0, 0));
        page.plain(x + 5, y + 1, 'Lunch', 'small', { color: THEME.color.dim });
        return;
      }
      const box = page.add(page.ui.add.rectangle(x, y, wide - 4, height - 3, SUBJECTS[l.subject].color, l === picked ? 0.6 : 0.28).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
      box.on('pointerdown', () => { args.lesson = l === picked ? null : l.id; args.problem = ''; page.ui.pageOld = true; });
      fitPlain(page.plain(x + 5, y + 1, '', 'small', { color: '#ffffff' }), l.subject + (l.locked ? ' (locked)' : ''), wide - 14);
      const teacher = school.personById(l.teacher);
      const room = school.rooms[l.room];
      const good = teacher && school.roomFits(room, l.subject);
      fitPlain(page.plain(x + 5, y + 15, '', 'small', { color: good ? '#c7dcd0' : '#fca790' }),
        (teacher ? teacher.last : 'No teacher') + ' · ' + (room ? ROOM_TYPES[room.use] ? ROOM_TYPES[room.use].short + ' ' + room.number : 'no room' : 'no room') + (l.movedFrom ? ' (moved)' : ''), wide - 14);
    });
  });
  if (picked) {
    drawLessonEditor(page, args, school, picked);
  }
}

function drawLessonEditor(page, args, school, l) {
  page.line(346);
  page.plain(16, 352, l.subject + ', ' + l.group + ', period ' + (l.period + 1), 'panelTitle');
  const change = (what) => { args.problem = school.editLesson(l, what); };
  if (args.problem) {
    page.plain(page.width - 16, 352, args.problem, 'small', { color: '#fca790' }).setOrigin(1, 0);
  }
  page.text(16, 374, 'Swap with period', 'small');
  page.buttons(120, 372, 300, ALL_PERIODS.map((p) => ({ label: String(p + 1) + (p === school.lunchOf(l.group, l.half) ? ' (Lunch)' : ''), action: () => change({ period: p }), opts: { picked: p === l.period, locked: p === l.period } })));
  page.text(16, 400, 'Teacher', 'small');
  const teachers = school.staff.filter((t) => t.role === 'teacher' && (t.main === l.subject || t.second === l.subject));
  let y = page.buttons(120, 398, 640, teachers.map((t) => ({
    label: t.last + ' (' + t.skill + (t.main === l.subject ? '' : ', second subject') + ')', action: () => change({ teacher: t.id }), opts: { picked: t.id === l.teacher },
  })));
  if (teachers.length === 0) {
    page.plain(120, 400, 'Nobody can teach this: hire someone (the Staff page).', 'small', { color: '#fca790' });
    y = 420;
  }
  page.text(16, y + 4, 'Room', 'small');
  const rooms = Object.values(school.rooms).filter((r) => school.roomFits(r, l.subject));
  y = page.buttons(120, y + 2, 640, rooms.map((r) => ({
    label: ROOM_TYPES[r.use].short + ' ' + r.number + ' (' + r.seats.length + ')', action: () => change({ room: r.id }), opts: { picked: r.id === l.room },
  })));
  const group = school.groups.find((g) => g.name === l.group);
  const index = group ? group.electives.indexOf(l.subject) : -1;
  if (index >= 0 && y < page.height - 24) {
    page.text(16, y + 4, 'Elective', 'small');
    page.buttons(120, y + 2, 640, school.offeredElectives().map((e) => ({
      label: e, action: () => { args.problem = school.changeElective(group, index, e); args.lesson = null; }, opts: { picked: e === l.subject, locked: e === l.subject },
    })));
  }
}
