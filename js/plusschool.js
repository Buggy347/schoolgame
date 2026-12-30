// plusschool.js - part of the school game (index.html lists every file).
//  PlusSchool: the school's office software, simulated. Everything in it is
//  read from the school itself. Its tabs are in PLUS_TABS.

const PLUS = { blue: 0x4d65b4, pale: '#8fd3ff' };

WINDOWS.plus = {
  width: 780,
  height: 560,
  title: '',
  ownClose: true,   // (its ✕ is in the blue bar)
  draw(page, args, school) {
    args.tab = args.tab || (school.phase === 'planning' ? 'staff' : 'home');   // (before opening day it's about hiring)
    page.add(page.ui.add.rectangle(1, 1, page.width - 2, 38, PLUS.blue).setOrigin(0, 0));
    page.plain(12, 7, '✚ PlusSchool', 'heading');
    page.button(page.width - 6, 8, '✕', () => page.ui.closeWindow(), { origin: [1, 0], stay: true });
    page.buttons(140, 9, page.width - 180, Object.entries(PLUS_TABS).map(([key, t]) => ({
      label: t.label, action: () => { args.tab = key; args.person = null; args.course = null; }, opts: { picked: args.tab === key },
    })));
    PLUS_TABS[args.tab].draw(page, args, school);
  },
};

const PLUS_TABS = {
  home: {
    label: 'Home',
    draw(page, args, school) {
      page.plain(16, 50, school.schoolName, 'title');
      page.plain(16, 82, school.dateText() + ' · ' + counted(school.students.length, 'student') + ' · ' + school.staff.length + ' staff · ' + counted(school.lessons.length, 'class', 'classes') + ' a day', 'small');
      const averages = school.students.map((s) => school.averageOf(s)).filter((a) => a !== null);
      const a = school.attendance;
      const tiles = [
        ['Average grade', averages.length ? average(averages).toFixed(1) + ' ' + letterOf(average(averages)) : '–'],
        ['Failing', averages.length ? String(averages.filter((g) => g < GRADES.pass).length) : '–'],
        ['Last attendance', a ? Math.round(a.present / Math.max(1, a.present + a.absent) * 100) + '%' : '–'],
        ['Late last time', a ? String(a.late) : '–'],
        ['Graduates so far', String(school.graduates)],
      ];
      tiles.forEach(([label, value], n) => {
        const x = 16 + n * 150;
        page.add(page.ui.add.rectangle(x, 106, 142, 50, 0x3e3546).setOrigin(0, 0));
        page.text(x + 8, 110, label, 'small');
        page.plain(x + 8, 126, value, 'heading', { color: PLUS.pale });
      });
      page.text(16, 170, 'By quarter', 'panelTitle');
      const trend = school.trend.slice(-16);
      if (trend.length > 0) {
        page.chart(40, 194, 330, 120, [
          { label: 'Grades', color: 0xffffff, values: trend.map((t) => t.grade) },
          { label: 'Students', color: 0x4d9be6, values: trend.map((t) => t.students) },
          { label: 'Staff', color: 0xf79617, values: trend.map((t) => t.staff) },
          { label: 'Town', color: 0x1ebc73, values: trend.map((t) => t.town) },
        ]);
      } else {
        page.plain(16, 192, 'The first report cards come on day 5.', 'small', { color: THEME.color.dim });
      }
      const problems = school.scheduleProblems();
      page.text(16, 350, 'Schedule', 'panelTitle');
      page.words(16, 370, 360, problems.length ? problems.join('\n') : 'Every class has a teacher, a room and enough seats, and every student has a full day.', 'small', { color: problems.length ? '#fca790' : '#91db69' });
      page.text(400, 170, 'News', 'panelTitle');
      page.table(400, 188, 364, 360, [
        { label: '', width: 74, value: (n) => n.date, color: () => THEME.color.dim },
        { label: '', width: 290, value: (n) => n.text, color: (n) => ({ good: '#91db69', bad: '#fca790', plain: '#c7dcd0' }[n.tone]) },
      ], school.news, { key: 'news' });
    },
  },

  students: {
    label: 'Students',
    draw(page, args, school) {
      const person = args.person && school.students.find((s) => s.id === args.person);
      if (person) {
        drawStudent(page, args, school, person);
        return;
      }
      args.filter = args.filter || 'all';
      page.input(16, 48, 170, 'search', 'Search a name');
      page.buttons(196, 48, 570, Object.entries(STUDENT_FILTERS).map(([key, f]) => ({
        label: f.label, action: () => { args.filter = key; (args.tables || {}).students = null; }, opts: { picked: args.filter === key },
      })));
      const search = (args.search || '').toLowerCase();
      const rows = school.students.filter((s) => STUDENT_FILTERS[args.filter].test(s, school) && (!search || school.nameOf(s).toLowerCase().includes(search)));
      page.table(16, 78, 750, 474, [
        { label: 'Name', width: 170, value: (s) => s.last + ', ' + s.first, sort: (s) => s.last + s.first, color: () => '#ffffff' },
        { label: 'Year', width: 80, value: (s) => GRADE_NAMES[s.grade].one, sort: (s) => s.grade },
        { label: 'Average', width: 70, value: (s) => gradeText(school.averageOf(s)), sort: (s) => school.averageOf(s) || 0, color: (s) => gradeColor(school.averageOf(s)) },
        { label: 'Mood', width: 60, value: (s) => Math.round(s.mood), sort: (s) => s.mood, color: (s) => barText(s.mood) },
        { label: 'Late', width: 50, value: (s) => s.days.late, sort: (s) => s.days.late },
        { label: 'Absent', width: 60, value: (s) => s.days.absent, sort: (s) => s.days.absent },
        { label: 'Trouble', width: 60, value: (s) => s.trouble, sort: (s) => s.trouble },
        { label: 'Now', width: 200, value: (s) => school.doingText(s) },
      ], rows, { key: 'students', onRow: (s) => { args.person = s.id; args.course = null; args.slot = null; }, empty: 'Nobody found.' });
    },
  },

  staff: {
    label: 'Staff',
    draw: (page, args, school) => drawStaffTab(page, args, school),   // see staff-window.js
  },

  schedule: {
    label: 'Schedule',
    draw: (page, args, school) => drawScheduleTab(page, args, school),   // see schedule-editor.js
  },

  scores: {
    label: 'Test scores',
    draw(page, args, school) {
      page.text(16, 50, 'State tests', 'panelTitle');
      if (school.scores.length === 0) {
        page.plain(110, 54, 'The first state tests are on day ' + TESTS.day + '. The results come on day ' + TESTS.results + '.', 'small');
      }
      const years = school.scores.slice().reverse();
      page.chart(44, 76, 420, 170, CORE_SUBJECTS.map((s) => ({ label: s === 'Social Studies' ? 'Social St.' : s, color: SUBJECTS[s].color, values: years.map((y) => y[s]) })), 50, 100);
      const goals = school.demands.filter((d) => d.kind === 'scores' || d.kind === 'subject');
      page.text(500, 50, 'The town\'s goals for this year', 'panelTitle');
      let y = 72;
      goals.forEach((d) => { y += page.words(500, y, 260, demandText(d) + '. ' + school.demandState(d).text, 'small').height + 6; });
      if (goals.length === 0) {
        page.plain(500, y, 'None about tests this year.', 'small', { color: THEME.color.dim });
      }
      page.text(16, 284, 'Results of past school years', 'panelTitle');
      page.plain(16, 303, 'One row for each year you finished. Compare them to see if your school gets better.', 'small', { color: THEME.color.dim });
      page.table(16, 324, 750, 226, [
        { label: 'Year', width: 50, value: (h) => h.year },
        { label: 'Students', width: 74, value: (h) => h.students },
        { label: 'Grades', width: 70, value: (h) => h.grade.toFixed(1) },
        { label: 'Tests', width: 60, value: (h) => (h.scores === null ? '–' : h.scores.toFixed(1)) },
        { label: 'Graduated', width: 90, value: (h) => (h.graduation === null ? '–' : Math.round(h.graduation * 100) + '%') },
        { label: 'Attendance', width: 90, value: (h) => (h.attendance * 100).toFixed(1) + '%' },
        { label: 'Students / staff / town', width: 160, value: (h) => [h.approval.students, h.approval.staff, h.approval.town].map(Math.round).join(' / ') },
        { label: 'Demands', width: 90, value: (h) => h.demands.filter((d) => d.met).length + ' of ' + h.demands.length },
      ], school.history, { key: 'history', empty: 'The first year isn\'t over yet.' });
    },
  },
};

const STUDENT_FILTERS = {
  all: { label: 'All', test: () => true },
  g9: { label: 'Freshmen', test: (s) => s.grade === 9 },
  g10: { label: 'Sophomores', test: (s) => s.grade === 10 },
  g11: { label: 'Juniors', test: (s) => s.grade === 11 },
  g12: { label: 'Seniors', test: (s) => s.grade === 12 },
  failing: { label: 'Failing', test: (s, school) => school.averageOf(s) !== null && school.averageOf(s) < GRADES.pass },
  top: { label: 'Top', test: (s, school) => school.averageOf(s) >= 85 },
  unhappy: { label: 'Unhappy', test: (s) => s.mood < 45 },
  late: { label: 'Often late', test: (s) => s.days.late >= 3 },
  trouble: { label: 'In trouble', test: (s) => s.trouble > 0 },
};

function gradeText(grade) {
  return grade === null || grade === undefined ? '–' : Math.round(grade) + ' ' + letterOf(grade);
}

// One student's page.
function drawStudent(page, args, school, s) {
  page.button(16, 48, '‹ All students', () => { args.person = null; });
  if (s.here) {
    page.button(page.width - 16, 48, 'Find on map', () => { page.ui.closeWindow(); page.ui.goTo({ x: s.tileX, y: s.tileY }); page.ui.watch(s); }, { origin: [1, 0], stay: true });
  }
  page.add(page.ui.add.image(46, 104, school.lookTexture(s.look)).setScale(0.62));
  page.plain(84, 74, school.nameOf(s), 'title');
  page.plain(84, 104, GRADE_NAMES[s.grade].one + ' · here since year ' + s.since + (school.moveOf(s) ? (school.moveOf(s).sure ? ' · moves away ' : ' · may move away ') + school.inDays(school.moveOf(s).day - school.day) : '') + ' · ' + school.doingText(s), 'small');
  // Who they are.
  let y = 134;
  for (const [list, table, label] of [[s.traits, TRAITS, 'Personality'], [s.backgrounds, BACKGROUNDS, 'Background']]) {
    page.text(16, y, label, 'small', { color: THEME.color.title });
    y += 16;
    if (list.length === 0) {
      page.plain(16, y, 'Nothing special', 'small', { color: THEME.color.dim });
      y += 16;
    }
    for (const key of list) {
      page.plain(16, y, table[key].name, 'small', { color: '#ffffff' });
      const text = page.words(16, y + 14, 220, table[key].text, 'small', { color: THEME.color.dim });
      y += 18 + text.height;
    }
  }
  page.text(16, y + 2, 'Mood ' + Math.round(s.mood), 'small', { color: THEME.color.title });
  page.bar(80, y + 6, 156, s.mood);
  page.causes(16, y + 20, 220, s.moodCauses, Math.max(3, Math.floor((page.height - y - 50) / 15)));

  // The grades of this year.
  const x = 262;
  page.text(x, 134, 'Grades this year', 'panelTitle');
  page.plain(x + 180, 134, 'average ' + gradeText(school.averageOf(s)), 'small', { color: gradeColor(school.averageOf(s)) });
  y = 154;
  const courses = Object.entries(s.courses);
  if (!s.courses[args.course]) {
    args.course = courses.length > 0 ? courses[0][0] : null;
  }
  for (const [subject, c] of courses) {
    const row = page.add(page.ui.add.rectangle(x - 4, y - 1, 270, 18, 0xffffff, args.course === subject ? 0.18 : 0.001).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
    row.on('pointerdown', () => { args.course = subject; page.ui.pageOld = true; });
    page.plain(x, y, subject, 'small', { color: '#ffffff' });
    page.bar(x + 104, y + 4, 90, c.grade, SUBJECTS[subject].color, 9);
    page.plain(x + 202, y, gradeText(c.grade), 'small', { color: gradeColor(c.grade) });
    page.plain(x + 246, y, c.target > c.grade + 1 ? '▲' : c.target < c.grade - 1 ? '▼' : '=', 'small', { color: c.target > c.grade + 1 ? '#91db69' : c.target < c.grade - 1 ? '#fca790' : THEME.color.dim });
    y += 19;
  }
  if (courses.length === 0) {
    page.plain(x, y, 'No classes yet this year.', 'small', { color: THEME.color.dim });
  }
  // Earlier years.
  y = Math.max(y + 8, 316);
  page.text(x, y, 'Earlier years', 'small', { color: THEME.color.title });
  for (const p of s.past.slice(-3)) {
    y += 16;
    page.plain(x, y, 'Year ' + p.year + ', grade ' + p.grade + ': ' + gradeText(p.average) + ', ' + counted(p.days.absent, 'day') + ' absent' + (p.repeats ? ', repeated' : ''), 'small');
  }
  if (s.past.length === 0) {
    y += 16;
    page.plain(x, y, 'None at this school', 'small', { color: THEME.color.dim });
  }
  y += 24;
  page.text(x, y, 'Attendance this year', 'small', { color: THEME.color.title });
  page.plain(x, y + 16, counted(s.days.present, 'day') + ' here, ' + s.days.late + ' with a late class, ' + s.days.absent + ' absent', 'small');
  y += 40;
  page.text(x, y, 'Record', 'small', { color: THEME.color.title });
  s.record.slice(0, Math.floor((page.height - y - 24) / 15)).forEach((r, n) => fitPlain(page.plain(x, y + 16 + n * 15, '', 'small'), r.day + ': ' + r.text, 262));
  if (s.record.length === 0) {
    page.plain(x, y + 16, 'Clean', 'small', { color: '#91db69' });
  }

  // Why the picked grade is what it is.
  const right = 546;
  const c = s.courses[args.course];
  if (args.slot !== null && args.slot !== undefined) {
    drawScheduleChoices(page, args, school, s, right, 134);   // see schedule-editor.js
  } else if (c) {
    page.text(right, 134, 'Why: ' + args.course, 'panelTitle');
    page.plain(right, 154, 'The grade is ' + c.grade.toFixed(1) + ' and moves toward ' + Math.round(c.target) + ':', 'small');
    const under = page.causes(right, 172, 214, c.causes, 14);
    page.plain(right + 214, under + 2, '= ' + Math.round(c.target), 'small', { color: '#ffffff' }).setOrigin(1, 0);
    page.plain(right, under + 22, c.lessons + ' classes, late ' + c.late + ', missed ' + c.missed, 'small', { color: THEME.color.dim });
  }
  drawStudentSchedule(page, args, school, s, right, page.height - 134);
}

// ----- TYPING -----

// A box to type in: what's typed goes into args[key].
Page.prototype.input = function (x, y, width, key, hint, max = 24) {
  const ui = this.ui;
  const on = ui.typing && ui.typing.args === this.args && ui.typing.key === key;
  const box = this.add(ui.add.rectangle(x, y, width, 22, 0x313638).setOrigin(0, 0).setStrokeStyle(1, on ? THEME.color.windowEdge : 0x625565).setInteractive({ useHandCursor: true }));
  box.on('pointerdown', () => { ui.typing = { args: this.args, key: key, max: max }; ui.pageOld = true; });
  const value = this.args[key] || '';
  this.plain(x + 7, y + 3, value ? value + (on ? '|' : '') : on ? '|' : hint, 'small', { color: value ? '#ffffff' : THEME.color.dim });
  return box;
};

// One key press while typing. Returns true when it was used.
function typeKey(typing, event) {
  const value = typing.args[typing.key] || '';
  if (event.key === 'Backspace') {
    typing.args[typing.key] = value.slice(0, -1);
  } else if (event.key.length === 1 && /[\p{L}\p{N} '\-.]/u.test(event.key) && value.length < typing.max) {
    typing.args[typing.key] = value + event.key;
  } else {
    return false;
  }
  return true;
}

Object.assign(UIScene.prototype, {

  setupTyping() {
    this.typing = null;   // the box being typed in: { args, key, max }
    this.input.keyboard.on('keydown', (event) => {
      if (this.typing && (event.key === 'Enter' || event.key === 'Escape')) {
        this.typing = null;
        this.pageOld = true;
      } else if (this.typing && typeKey(this.typing, event)) {
        this.pageOld = true;
      }
    });
  },

  // Follow someone with the camera for a while (until the player moves it).
  watch(person) {
    this.school.watching = person;
  },
});

Object.assign(SchoolScene.prototype, {

  // A click on someone opens their page. True if someone was there.
  personAt(at) {
    let best = null;
    let bestDistance = 14;
    for (const p of this.peopleHere()) {
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      if (d < bestDistance && !p.isPrincipal && p.who !== 'crew') {
        best = p;
        bestDistance = d;
      }
    }
    return best;
  },
  clickPerson(at) {
    const best = this.personAt(at);
    if (best && best.visitor) {
      const p = this.problems.find((o) => o.id === best.problem);
      if (p) {
        this.respondTo(p, true);
      } else if (best.leaving && best.state === 'wait' && best.escort !== 'principal') {
        this.principal.going = null;
        this.startEscort(best, this.principal);
        this.note('The principal walks the visitor back to the entrance');
      }
    } else if (best) {
      this.scene.get('UI').openWindow('plus', { tab: best.role ? 'staff' : 'students', person: best.subFor || best.id });
    }
    return !!best;
  },
});

BOTTOM_BUTTONS.push(
  // One tab for the whole program, in its own blue. (H goes straight to the staff.)
  { label: 'PlusSchool', key: 'P', icon: 'plus', order: 3, color: PLUS.blue, action: (ui) => ui.toggleWindow('plus'),
    badge: (ui) => { const n = ui.school.phase === 'over' ? 0 : ui.school.hiringNeeds().length; return n ? n + ' vacant' : ''; } },
  { label: 'PlusSchool: Staff', key: 'H', keyOnly: true, action: (ui) => ui.toggleWindow('plus', { tab: 'staff' }) },
);
