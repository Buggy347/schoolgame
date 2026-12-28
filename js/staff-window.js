// staff-window.js - part of the school game (index.html lists every file).
//  PlusSchool's Staff tab: the team, one person's page, and hiring.

function skillWord(skill) {
  return skill >= 80 ? 'excellent' : skill >= 65 ? 'good' : skill >= 45 ? 'fine' : skill >= 30 ? 'weak' : 'poor';
}

function staffJob(p) {
  return p.role === 'teacher' ? p.main + ', also ' + p.second : ROLES[p.role].label;
}

function drawStaffTab(page, args, school) {
  const person = args.person && school.staff.find((p) => p.id === args.person);
  if (person) {
    drawStaffPerson(page, args, school, person);
    return;
  }
  args.list = args.list || (school.staff.length === 0 ? 'applicants' : 'team');
  page.buttons(16, 48, 400, [['team', 'The team (' + school.staff.length + ')'], ['applicants', 'Applicants (' + school.applicants.length + ')']].map(([key, label]) => ({
    label: label, action: () => { args.list = key; }, opts: { picked: args.list === key },
  })));
  const costs = school.staff.reduce((sum, p) => sum + school.salaryOf(p), 0);
  page.plain(page.width - 16, 50, 'Salaries ' + moneyText(costs) + ' a year, of ' + moneyText(school.approved.running), 'small', { color: costs > school.approved.running * 0.92 ? '#fca790' : THEME.color.soft }).setOrigin(1, 0);

  // What's lacking.
  const needs = school.hiringNeeds();
  let y = 76;
  if (needs.length > 0) {
    page.plain(16, y, 'Needed: ' + needs.slice(0, 3).map((n) => n.why).join('; ') + (needs.length > 3 ? '...' : ''), 'small', { color: '#f9c22b' });
    page.button(16, y + 18, 'Hire everyone needed', () => {
      const n = school.hireSuggested();
      page.ui.showNote(n ? counted(n, 'person', 'people') + ' hired' : 'Nobody needed');
    }, { paint: 'picked' });
    y += 44;
  } else {
    page.plain(16, y, 'Every class has a teacher, and the kitchen and cleaning are covered.', 'small', { color: '#91db69' });
    y += 22;
  }

  if (args.list === 'team') {
    page.table(16, y, 750, page.height - y - 10, [
      { label: 'Name', width: 150, value: (p) => p.last + ', ' + p.first, sort: (p) => p.last, color: () => '#ffffff' },
      { label: 'Job', width: 200, value: (p) => staffJob(p), sort: (p) => p.role + p.main },
      { label: 'Skill', width: 80, value: (p) => p.skill + ' ' + skillWord(p.skill), sort: (p) => p.skill, color: (p) => barText(p.skill + 10) },
      { label: 'Mood', width: 54, value: (p) => Math.round(p.mood), sort: (p) => p.mood, color: (p) => barText(p.mood) },
      { label: 'Classes', width: 64, value: (p) => (p.role === 'teacher' ? school.loadOf(p.id, 0) + ' / ' + school.loadOf(p.id, 1) : '') },
      { label: 'Salary', width: 80, value: (p) => moneyText(school.salaryOf(p)), sort: (p) => p.salary },
      { label: 'Now', width: 110, value: (p) => (school.phase === 'school' ? school.doingText(p) : '') },
    ], school.staff, { key: 'team', onRow: (p) => { args.person = p.id; }, empty: 'Nobody works here yet: see Applicants.' });
    return;
  }
  // Hire by clicking.
  const list = page.school.applicants;
  page.table(16, y, 750, page.height - y - 10, [
    { label: 'Name', width: 140, value: (p) => p.last + ', ' + p.first, sort: (p) => p.last, color: () => '#ffffff' },
    { label: 'Job', width: 190, value: (p) => staffJob(p), sort: (p) => p.role + p.main },
    { label: 'Skill', width: 80, value: (p) => p.skill + ' ' + skillWord(p.skill), sort: (p) => p.skill, color: (p) => barText(p.skill + 10) },
    { label: 'Personality', width: 100, value: (p) => STAFF_TRAITS[p.trait].name, sort: (p) => p.trait },
    { label: 'Salary', width: 76, value: (p) => moneyText(school.salaryOf(p)), sort: (p) => p.salary },
    { label: '', width: 60, value: () => '+ Hire', color: () => '#f9c22b' },
  ], list, { key: 'applicants', rowHeight: 21, onRow: (p) => {
    school.hire(p);
    page.ui.showNote(school.nameOf(p) + ' starts ' + (school.phase === 'school' ? 'today' : 'on the first day'));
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
  let y = 140;
  const line = (label, value, color) => {
    page.text(16, y, label, 'small', { color: THEME.color.title });
    const text = page.words(130, y, 230, value, 'small', { color: color || '#ffffff' });
    y += Math.max(18, text.height + 4);
  };
  line('Job', ROLES[p.role].text);
  line('Skill', p.skill + ', ' + skillWord(p.skill));
  line('Personality', STAFF_TRAITS[p.trait].name + ': ' + STAFF_TRAITS[p.trait].text);
  line('Salary', moneyText(school.salaryOf(p)) + ' a year');
  if (ROLES[p.role].room && school.roomsFor(ROLES[p.role].room).length === 0) {
    line('Problem', 'Can\'t work without a ' + ROOM_TYPES[ROLES[p.role].room].label.toLowerCase(), '#fca790');
  }
  if (p.role === 'teacher') {
    y += 8;
    for (const half of [0, 1]) {
      page.text(16, y, half === 0 ? 'First half of the year' : 'Second half', 'small', { color: THEME.color.title });
      y += 16;
      [0, 1, 2, 3].forEach((period) => {
        const l = school.lessonOfTeacher(p.id, period, half);
        page.plain(16, y, (period + 1) + '.  ' + (l ? l.subject + ' ' + l.group + ', ' + (school.rooms[l.room] ? school.roomName(school.rooms[l.room]) : 'no room') : 'free, to prepare'), 'small', { color: l ? THEME.color.soft : THEME.color.dim });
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
