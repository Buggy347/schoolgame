// approval.js - part of the school game (index.html lists every file).
//  How happy everyone is: each student and staff member has a mood, the town
//  has an opinion. Every one of them is a list of causes (causes.js), worked
//  out every evening. (Methods of the school scene.)

const APPROVAL = {
  studentBase: 52,
  staffBase: 50,
  townBase: 48,
  drift: 0.3,         // a mood moves this much of the way each evening
  townDrift: 0.14,    // the town changes its mind more slowly
  // Running money gone: how bad it is with a small debt, and with a big one
  // (big: this share of the year's budget).
  broke: { staff: [-6, -13], town: [-3, -7], vote: VOTE.debt, big: 0.3 },
  weights: { students: 0.3, staff: 0.3, town: 0.4 },   // for the board
};

Object.assign(SchoolScene.prototype, {

  startApproval() {
    this.approval = { students: 60, staff: 60, town: 55 };
    this.townCauses = [];
    this.townMemories = [];    // { text, amount, days }: school days it still counts
    this.counts = {};          // this year: { suspensions, ignored, solved... }
  },

  // What a debt does: how angry it makes the staff or the town, or (vote) how
  // much it speaks for more money (0: there is none).
  brokeAmount(group) {
    if (this.money.running >= 0) {
      return 0;
    }
    const [small, big] = APPROVAL.broke[group];
    return small + (big - small) * Math.min(1, -this.money.running / (this.approved.running * APPROVAL.broke.big));
  },

  count(what, n = 1) {
    this.counts[what] = (this.counts[what] || 0) + n;
  },

  rememberTown(text, amount, days = YEAR.days) {
    this.addMemory(this.townMemories, text, amount, days);
  },

  // Every evening: everyone's mood, then the three numbers.
  updateApproval() {
    for (const s of this.students) {
      s.moodCauses = this.studentMoodCauses(s);
      this.driftMood(s);
    }
    for (const p of this.staff) {
      p.moodCauses = this.staffMoodCauses(p);
      this.driftMood(p);
    }
    this.townCauses = this.townOpinion();
    this.townMemories = this.fadeMemories(this.townMemories);
    const target = clamp(sumCauses(this.townCauses), 0, 100);
    this.approval.town += (target - this.approval.town) * APPROVAL.townDrift;
    this.approval.students = average(this.students.map((s) => s.mood), 60);
    this.approval.staff = average(this.staff.map((p) => p.mood), 60);
  },

  driftMood(person) {
    const target = clamp(sumCauses(person.moodCauses), 0, 100);
    person.mood += (target - person.mood) * APPROVAL.drift;
    person.memories = this.fadeMemories(person.memories);
  },
  fadeMemories(memories) {
    memories.forEach((m) => { m.days--; });
    return memories.filter((m) => m.days > 0);
  },

  studentMoodCauses(s) {
    const causes = [{ text: 'An ordinary day', amount: APPROVAL.studentBase }];
    const add = (text, amount) => {
      const n = Math.round(amount * 10) / 10;
      if (n) {
        causes.push({ text: text, amount: n });
      }
    };
    causes.push(...this.traitCauses(s, 'mood'));
    causes.push(...s.memories.map((m) => ({ text: m.text, amount: m.amount })));
    if (s.absent || s.wentHome) {
      return causes;
    }
    const lessons = this.lessonsOf(s);
    const rooms = lessons.map((l) => this.rooms[l.room]).filter((r) => r);
    add('The classrooms', average(rooms.map((r) => this.roomQuality(r) - this.crampedAmount(r))) * 1.1);
    add('Cramped rooms', this.crampedMood(rooms.concat(this.roomsFor('cafeteria')), CRAMPED.students));
    add('Fun electives', lessons.reduce((sum, l) => sum + (SUBJECTS[l.subject].fun || 0), 0) / 2);
    add('Teachers', average(lessons.map((l) => (l.teacher && this.personById(l.teacher) ? STAFF_TRAITS[this.personById(l.teacher).trait].studentMood || 0 : -2))) * 1.5);
    add(s.ate ? 'A warm lunch' : s.noLunch || 'No lunch', s.ate ? 4 : -8);
    add('No restroom to go to', s.noToilet ? -9 : 0);
    add('Lines at the restroom', s.waitedToilet ? -4 : 0);
    add('No locker of my own', this.hasLocker(s) ? 0 : LOCKERS.mood);
    s.noToilet = false;
    s.waitedToilet = false;
    const avg = this.averageOf(s);
    add('Good grades', avg !== null && avg >= 84 ? 4 : 0);
    add('Bad grades', avg !== null && avg < 64 ? -5 : 0);
    add('Empty periods', -4 * Math.min(2, CLASSES_EACH - lessons.length));
    add('Rushing to class', s.lateToday >= 2 ? -3 : 0);
    add('Nobody keeps order', Math.max(PROBLEM_RULES.disorder.most, this.disorder * PROBLEM_RULES.disorder.students));
    add('A dirty school', -Math.max(0, this.averageDirt() - 25) / 7);
    add('Construction noise', average(rooms.map((r) => (this.noiseIn ? this.noiseIn(r) : 0))));
    add('A library', this.roomsFor('library').length > 0 ? 1.5 : 0);
    add('A counselor to talk to', this.hasRole('counselor') ? 2.5 : 0);
    add('Classes without a room', lessons.length - rooms.length > 0 ? -5 : 0);
    return causes;
  },

  // The dirt students see: hallways, restrooms and the cafeteria most of all.
  averageDirt() {
    const rooms = Object.values(this.rooms).filter((r) => (!r.use || [...RESTROOMS, 'cafeteria', 'classroom'].includes(r.use)) && r.tiles.length > 5);
    return average(rooms.map((r) => r.dirt));
  },

  // The rooms someone works in, and the staff room.
  workRooms(p) {
    const own = p.role === 'teacher' ? this.lessons.filter((l) => l.teacher === p.id && this.rooms[l.room]).map((l) => this.rooms[l.room])
      : this.roomsFor({ cook: 'kitchen', custodian: 'custodian' }[p.role] || ROLES[p.role].room).slice(0, 1);
    return [...new Set(own.concat(this.roomsFor('staffroom')))];
  },

  staffMoodCauses(p) {
    const causes = [{ text: 'An ordinary day', amount: APPROVAL.staffBase }];
    const add = (text, amount) => {
      const n = Math.round(amount * 10) / 10;
      if (n) {
        causes.push({ text: text, amount: n });
      }
    };
    add('Personality: ' + STAFF_TRAITS[p.trait].name.toLowerCase(), STAFF_TRAITS[p.trait].mood || 0);
    causes.push(...p.memories.map((m) => ({ text: m.text, amount: m.amount })));
    add('A staff room', this.roomsFor('staffroom').length > 0 ? 6 : 0);
    add('No staff room', this.roomsFor('staffroom').length > 0 ? 0 : -6);
    add('No restroom for the staff', this.staffRestrooms().length > 0 ? 0 : -5);
    add('No time for lunch', this.noLunchBreak(p) ? -4 : 0);
    if (this.policy) {
      add('Pay', this.policy.salary * 0.9);
      add('Supplies', this.suppliesEffect() * 1.5);
      add('Paid late: no money left', this.brokeAmount('staff'));
    }
    if (p.role === 'teacher') {
      const load = this.loadOf(p.id);
      const busy = load > SCHEDULE_RULES.goodLoad;
      add(busy ? 'No time to prepare' : 'Time to prepare', busy ? -9 : 4);
      const lessons = this.lessons.filter((l) => l.teacher === p.id);
      const size = average(lessons.map((l) => this.studentsIn(l).length));
      add('Big classes', size > 22 ? (22 - size) * 0.9 : 0);
      add('Small classes', size > 0 && size <= 15 ? 2 : 0);
      add('Classes without a good room', lessons.some((l) => !this.roomFits(this.rooms[l.room], l.subject)) ? -7 : 0);
      add('Had to move rooms', lessons.some((l) => l.movedFrom) ? -3 : 0);
      add('Pleasant rooms', average(lessons.map((l) => (this.rooms[l.room] ? this.roomQuality(this.rooms[l.room]) - this.crampedAmount(this.rooms[l.room]) : 0))) * 0.8);
    }
    add('Cramped rooms', this.crampedMood(this.workRooms(p), CRAMPED.staff));
    add('Problems nobody solves', Math.max(PROBLEM_RULES.disorder.most, this.disorder * PROBLEM_RULES.disorder.staff));
    add('A dirty school', -Math.max(0, this.averageDirt() - 25) / 9);
    return causes;
  },

  townOpinion() {
    const causes = [{ text: 'Ordinary townspeople', amount: APPROVAL.townBase }];
    const add = (text, amount) => {
      const n = Math.round(amount * 10) / 10;
      if (n) {
        causes.push({ text: text, amount: n });
      }
    };
    const last = this.scores && this.scores[0];
    if (last) {
      add('Test scores (' + Math.round(last.average) + ')', clamp((last.average - 70) * 1.1, -14, 14));
    }
    add('What students say at home', (this.approval.students - 55) * 0.3);
    add('What the staff says', (this.approval.staff - 55) * 0.12);
    const lastYear = this.history && this.history[0];
    if (lastYear && lastYear.graduation !== null) {
      add('Graduation rate (' + Math.round(lastYear.graduation * 100) + '%)', (lastYear.graduation - 0.85) * 25);
    }
    if (this.approved) {
      add('The school is out of money', this.brokeAmount('town'));
      const pile = this.money.construction - UNSPENT.free;
      add('Unspent construction money', pile > 0 && this.year > 1 ? -Math.min(8, pile / UNSPENT.perPoint) : 0);
      add('High construction taxes', -clamp((this.approved.construction - TAXES.construction) / 50000, 0, 9));
      const each = this.approved.running / Math.max(1, this.students.length);
      add('Expensive for each student', -clamp((each - TAXES.perStudent) / 700, 0, 8));
    }
    const portables = this.ownWings().filter((w) => w.kind === 'portable').length;
    add('So many portable classrooms (' + portables + ')', Math.max(0, portables - WEAR.portablesFine) * WEAR.perPortable);
    for (const m of this.townMemories) {
      causes.push({ text: m.text, amount: m.amount });
    }
    return causes;
  },

  // The one number the board looks at.
  overallApproval() {
    return Object.entries(APPROVAL.weights).reduce((sum, [key, w]) => sum + this.approval[key] * w, 0);
  },

  // Causes of a whole group's mood: the average of everyone's.
  groupCauses(people) {
    const sums = new Map();
    for (const p of people) {
      for (const c of p.moodCauses) {
        sums.set(c.text, (sums.get(c.text) || 0) + c.amount);
      }
    }
    return [...sums].map(([text, sum]) => ({ text: text, amount: sum / Math.max(1, people.length) })).filter((c) => Math.abs(c.amount) >= 0.05);
  },
});

NEW_GAME_STEPS.push('startApproval');
EVENING.push('updateApproval');

// ----- THE WINDOW -----

WINDOWS.approval = {
  width: 640,
  height: 470,
  title: 'Approval',
  draw(page, args, school) {
    args.group = args.group || 'students';
    const groups = { students: 'Students', staff: 'Staff', town: 'The town' };
    let x = 16;
    for (const [key, label] of Object.entries(groups)) {
      page.button(x, 48, label + ' ' + Math.round(school.approval[key]), () => { args.group = key; }, { size: 'normal', width: 140, picked: args.group === key });
      page.bar(x, 80, 140, school.approval[key]);
      x += 150;
    }
    page.plain(x + 10, 50, 'Together ' + Math.round(school.overallApproval()), 'panelTitle');
    page.plain(x + 10, 70, 'under ' + BOARD.warn + ': a warning', 'small', { color: THEME.color.dim });
    page.line(100);
    const people = args.group === 'students' ? school.students : school.staff;
    const list = args.group === 'town' ? school.townCauses : school.groupCauses(people);
    page.text(16, 110, 'Why, as it was last evening', 'panelTitle');
    if (args.group !== 'town') {
      page.plain(16, 128, 'The average of ' + people.length + ' people. PlusSchool shows each one.', 'small', { color: THEME.color.dim });
    }
    page.causes(16, 148, 290, list, 18);
    page.text(340, 110, args.group === 'town' ? 'What the town wants this year' : 'The unhappiest', 'panelTitle');
    let y = 132;
    if (args.group === 'town') {
      for (const d of school.demands || []) {
        const state = school.demandState(d);
        page.plain(340, y, state.met ? '✔' : '•', 'small', { color: state.met ? '#91db69' : '#f9c22b' });
        const label = page.words(354, y, 270, demandText(d) + '. ' + state.text, 'small');
        y += label.height + 6;
      }
    } else {
      for (const p of people.slice().sort((a, b) => a.mood - b.mood).slice(0, 14)) {
        page.plain(340, y, school.nameOf(p), 'small');
        page.bar(490, y + 3, 90, p.mood);
        page.button(590, y - 1, 'See', () => page.ui.openWindow('plus', { tab: p.role ? 'staff' : 'students', person: p.id }), { stay: true, pad: { x: 4, y: 0 } });
        y += 20;
      }
    }
  },
};
BOTTOM_BUTTONS.push({ label: 'Approval', key: 'V', icon: 'approval', order: 5, action: (ui) => ui.toggleWindow('approval'), show: (ui) => ui.school.phase !== 'planning' });

SAVED.push('approval', 'townCauses', 'townMemories', 'counts');
