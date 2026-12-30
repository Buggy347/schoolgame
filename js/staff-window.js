// staff-window.js - part of the school game (index.html lists every file).
//  PlusSchool's Staff tab: the team, one person's page, and hiring.

function skillWord(skill) {
  return skill >= 80 ? 'excellent' : skill >= 65 ? 'good' : skill >= 45 ? 'fine' : skill >= 30 ? 'weak' : 'poor';
}

// How well a teacher keeps a class in order, and anyone else the space around
// them (see supervision.js).
const MANAGEMENT_COLUMN = (school) => ({
  label: 'Classroom Management\nor Supervision', width: 134, value: (p) => school.managementOf(p) + ' ' + skillWord(school.managementOf(p)),
  sort: (p) => school.managementOf(p), color: (p) => barText(school.managementOf(p) + 10),
});

function staffJob(p) {
  return p.role === 'teacher' ? p.main + ', also ' + p.second : ROLES[p.role].label;
}

function drawStaffTab(page, args, school) {
  const person = args.person && school.staff.find((p) => p.id === args.person);
  if (person) {
    drawStaffPerson(page, args, school, person);
    return;
  }
  args.list = args.list || 'team';
  const needs = school.hiringNeeds();
  page.buttons(16, 48, 400, [['team', 'The team (' + school.staff.length + ')'], ['applicants', 'Applicants (' + school.applicants.length + ')']].map(([key, label]) => ({
    label: label, action: () => { args.list = key; args.need = null; }, opts: { picked: args.list === key },
  })));
  const costs = school.staff.reduce((sum, p) => sum + school.salaryOf(p), 0);
  page.plain(page.width - 16, 50, 'Salaries ' + moneyText(costs) + ' a year, of ' + moneyText(school.approved.running), 'small', { color: costs > school.approved.running * 0.92 ? '#fca790' : THEME.color.soft }).setOrigin(1, 0);

  let y = 76;
  if (args.list === 'team') {
    // The jobs nobody does yet: a yellow row for each.
    if (needs.length === 0) {
      page.plain(16, y, 'No vacant jobs: every class has a teacher, and the kitchen and cleaning are covered.', 'small', { color: '#91db69' });
      y += 22;
    } else {
      page.plain(16, y, 'Vacant jobs: ' + needs.length, 'panelTitle', { color: '#f9c22b' });
      y += 20;
      // (Two next to each other. With many, the rest waits its turn.)
      const wide = 370;
      const most = 10;
      needs.slice(0, most).forEach((need, n) => {
        const x = 16 + (n % 2) * (wide + 10);
        const top = y + Math.floor(n / 2) * 30;
        page.add(page.ui.add.rectangle(x, top, wide, 26, 0xf9c22b, 0.14).setOrigin(0, 0).setStrokeStyle(1, 0xf9c22b, 0.7));
        const name = page.text(x + 8, top + 5, need.label, 'small', { color: '#f9c22b' });
        const button = page.button(x + wide - 4, top + 3, 'See applicants', () => { args.list = 'applicants'; args.need = { role: need.role, subject: need.subject, label: need.label }; }, { origin: [1, 0] });
        fitPlain(page.plain(x + 16 + name.width, top + 5, '', 'small'), need.why, wide - name.width - button.width - 32);
      });
      y += Math.ceil(Math.min(most, needs.length) / 2) * 30 + 4;
      if (needs.length > most) {
        page.plain(16, y, '...and ' + (needs.length - most) + ' more', 'small', { color: THEME.color.dim });
        y += 18;
      }
    }
    page.table(16, y, 750, page.height - y - 10, [
      { label: 'Name', width: 124, value: (p) => p.last + ', ' + p.first, sort: (p) => p.last, color: () => '#ffffff' },
      { label: 'Job', width: 156, value: (p) => staffJob(p), sort: (p) => p.role + p.main },
      { label: 'Skill', width: 80, value: (p) => p.skill + ' ' + skillWord(p.skill), sort: (p) => p.skill, color: (p) => barText(p.skill + 10) },
      MANAGEMENT_COLUMN(school),
      { label: 'Mood', width: 50, value: (p) => Math.round(p.mood), sort: (p) => p.mood, color: (p) => barText(p.mood) },
      { label: 'Classes', width: 60, value: (p) => (p.role === 'teacher' ? school.loadOf(p.id) : '') },
      { label: 'Salary', width: 70, value: (p) => moneyText(school.salaryOf(p)), sort: (p) => p.salary },
      { label: 'Now', width: 88, value: (p) => (school.phase === 'school' ? school.doingText(p) : '') },
    ], school.staff, { key: 'team', onRow: (p) => { args.person = p.id; }, empty: 'Nobody works here yet. Press "See applicants" next to a vacant job.' });
    return;
  }
  // Hire by clicking.
  const need = args.need;
  const list = need ? school.applicants.filter((a) => school.fitsNeed(a, need)) : school.applicants;
  if (need) {
    const label = page.text(16, y + 3, 'For the vacant job: ' + need.label, 'small', { color: '#f9c22b' });
    page.button(26 + label.width, y, 'Show everyone', () => { args.need = null; });
    y += 28;
  } else {
    page.plain(16, y, 'Click someone to hire them.', 'small', { color: THEME.color.dim });
    y += 20;
  }
  page.table(16, y, 750, page.height - y - 10, [
    { label: 'Name', width: 126, value: (p) => p.last + ', ' + p.first, sort: (p) => p.last, color: () => '#ffffff' },
    { label: 'Job', width: 162, value: (p) => staffJob(p), sort: (p) => p.role + p.main },
    { label: 'Skill', width: 80, value: (p) => p.skill + ' ' + skillWord(p.skill), sort: (p) => p.skill, color: (p) => barText(p.skill + 10) },
    MANAGEMENT_COLUMN(school),
    { label: 'Personality', width: 100, value: (p) => STAFF_TRAITS[p.trait].name, sort: (p) => p.trait },
    { label: 'Salary', width: 76, value: (p) => moneyText(school.salaryOf(p)), sort: (p) => p.salary },
    { label: '', width: 60, value: () => '+ Hire', color: () => '#f9c22b' },
  ], list, { key: 'applicants', rowHeight: 21, onRow: (p) => {
    school.hire(p);
    if (need && !school.hiringNeeds().some((n) => n.role === need.role && n.subject === need.subject)) {
      args.list = 'team';   // that job is taken care of: back to the others
      args.need = null;
    }
    page.ui.showNote(school.nameOf(p) + ' starts ' + (school.phase === 'school' ? 'tomorrow morning' : 'on the first day'));
  }, empty: 'No applicants left. New ones come every quarter.' });
}

function drawStaffPerson(page, args, school, p) {
  page.button(16, 48, '‹ All staff', () => { args.person = null; args.sure = false; });
  if (p.here) {
    page.button(page.width - 16, 48, 'Find on map', () => { page.ui.closeWindow(); page.ui.goTo({ x: p.tileX, y: p.tileY }); page.ui.watch(p); }, { origin: [1, 0], stay: true });
  }
  page.add(page.ui.add.image(46, 104, school.lookTexture(p.look)).setScale(0.62));
  page.plain(84, 74, school.nameOf(p), 'title');
  page.plain(84, 104, ROLES[p.role].label + (p.main ? ' of ' + p.main + ' (also ' + p.second + ')' : '') + ' · here since year ' + p.since, 'small');
  const sub = p.off > 0 && school.subOf(p.id);
  if (p.off > 0) {
    page.plain(84, 120, (p.sick ? 'Sick today' : 'A day off today') + (sub ? ': ' + school.nameOf(sub) + ' stands in' : ', and nobody stands in'), 'small', { color: '#f9c22b' });
  }
  let y = 140;
  const line = (label, value, color) => {
    const name = page.text(16, y, label, 'small', { color: THEME.color.title });
    const text = page.words(130, y, 230, value, 'small', { color: color || '#ffffff' });
    y += Math.max(18, name.height + 4, text.height + 4);
  };
  line('Job', ROLES[p.role].text);
  line('Skill', p.skill + ', ' + skillWord(p.skill));
  const m = school.managementOf(p);
  if (p.role === 'teacher') {
    line('Classroom\nManagement', m + ', ' + skillWord(m) + ': ' + (m >= 60 ? 'less' : m >= 40 ? 'some' : 'more') + ' trouble in class', barText(m + 10));
  } else {
    line('Supervision', m + ', ' + skillWord(m) + ': students near them get into ' + (m >= 60 ? 'much less' : m >= 40 ? 'less' : 'a little less') + ' trouble', barText(m + 10));
  }
  line('Personality', STAFF_TRAITS[p.trait].name + ': ' + STAFF_TRAITS[p.trait].text);
  line('Salary', moneyText(school.salaryOf(p)) + ' a year');
  if (ROLES[p.role].room && school.roomsFor(ROLES[p.role].room).length === 0) {
    line('Problem', 'Can\'t work without a ' + ROOM_TYPES[ROLES[p.role].room].label.toLowerCase(), '#fca790');
  }
  if (p.role === 'teacher') {
    y += 8;
    {
      page.text(16, y, 'Schedule', 'small', { color: THEME.color.title });
      y += 16;
      ALL_PERIODS.forEach((period) => {
        const l = school.lessonOfTeacher(p.id, period);
        page.plain(16, y, (period + 1) + '.  ' + (l ? courseName(l) + ' (' + school.studentsIn(l).length + '), ' + (school.rooms[l.room] ? school.roomName(school.rooms[l.room]) : 'no room') : 'free'), 'small', { color: l ? THEME.color.soft : THEME.color.dim });
        y += 15;
      });
      y += 6;
    }
  }
  page.text(400, 140, 'Mood ' + Math.round(p.mood), 'panelTitle');
  page.bar(480, 145, 200, p.mood);
  page.causes(400, 164, 340, p.moodCauses, 16);
  const cost = Math.round(p.salary * HIRING.notice);
  if (args.sure) {
    page.plain(400, page.height - 62, 'Sure?' + (school.phase === 'planning' ? '' : ' It costs ' + moneyText(cost) + ', and colleagues won\'t like it.'), 'small');
    page.buttons(400, page.height - 40, 300, [
      { label: 'Yes, let go', action: () => { school.letGo(p); args.person = null; args.sure = false; } },
      { label: 'No', action: () => { args.sure = false; } },
    ]);
  } else {
    page.button(400, page.height - 40, 'Let go', () => { args.sure = true; });
  }
}
