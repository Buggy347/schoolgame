// problems.js - part of the school game (index.html lists every file).
//  Problems during the day: when they start, who deals with them, and how they
//  end. What each kind does: PROBLEMS in data/problems.js. (Methods of the
//  school scene.)
//
//  this.problems: [{ id, kind, at (tile number), students (ids), teacher (an id
//    or null), until (the minute it's too late), total (minutes it had),
//    chosen (the number of the option picked), work (minutes still to do),
//    helper (a staff id or null), text }]

Object.assign(SchoolScene.prototype, {

  startProblems() {
    this.problems = [];
    this.nextProblemId = 1;
    this.auto = false;        // autorespond
    this.promises = [];       // { student, name, grade, day }: better grades, promised to a parent
    this.brokenRooms = {};    // room id -> closed today
  },

  problemsMorning() {
    this.problems = [];
    this.brokenRooms = {};
    this.students.forEach((s) => { s.inProblem = null; });
  },

  // ----- STARTING -----

  rollProblems(ms) {
    const minutes = ms / TIME.msPerMinute;
    if (this.minute < PERIODS[0].start - 15 || this.minute > PERIODS[3].end - 15) {
      return;
    }
    const rules = PROBLEM_RULES;
    if (this.problems.length >= rules.open + this.students.length * rules.openPerStudent) {
      return;
    }
    const perDay = (rules.perDay + this.students.length * rules.perStudent) * this.troubleFactor();
    if (!chance(perDay * minutes / (PERIODS[3].end - PERIODS[0].start))) {
      return;
    }
    const weights = Object.entries(PROBLEMS).map(([kind, def]) => [kind, Math.max(0, def.weight(this))]);
    let roll = Math.random() * weights.reduce((sum, [, w]) => sum + w, 0);
    const found = weights.find(([, w]) => (roll -= w) < 0);
    if (found) {
      this.startProblem(found[0]);
    }
  },

  // Happy students and a counselor mean less trouble.
  troubleFactor() {
    return clamp(1 + (55 - this.approval.students) / 60, 0.6, 1.8) * (this.hasRole('counselor') ? 0.75 : 1);
  },

  // Start one. Returns it, or null when it doesn't fit now.
  startProblem(kind, given) {
    const def = PROBLEMS[kind];
    const made = given || def.make(this);
    if (!made || made.at === undefined || made.at === null) {
      return null;
    }
    const office = def.office && this.roomsFor('office').length > 0;
    const patience = def.patience * (office ? PROBLEM_RULES.officeTime : 1);
    const p = {
      id: this.nextProblemId++, kind: kind, at: made.at, students: made.students || [], teacher: made.teacher || null,
      total: patience, until: this.minute + patience, chosen: null, work: null, helper: null, text: '',
    };
    p.text = def.text(this, p);
    this.problems.push(p);
    // (In class, they stay in their seat. Otherwise they go to the spot.)
    if (!made.seated) {
      p.students.forEach((id, n) => {
        const s = this.personById(id);
        this.leaveSeat(s);
        s.errand = null;
        s.inProblem = p.id;
        const spot = n === 0 ? p.at : this.around4(p.at).find((i) => this.isWalkable(this.tileX(i), this.tileY(i))) || p.at;
        s.path = this.findPath(s.tileX, s.tileY, this.tileX(spot), this.tileY(spot)) || [];
      });
    }
    this.count('problems');
    this.callHelper(p);
    playSound(this, 'open');
    return p;
  },

  // ----- WHO AND WHERE -----

  spotInHall() {
    const halls = Object.values(this.rooms).filter((r) => !r.use && !r.foreign && r.tiles.length > 12 && !this.isRoomClosed(r) && this.canReachRoom(r));
    const hall = halls.sort((a, b) => b.tiles.length - a.tiles.length)[chance(0.75) ? 0 : halls.length - 1];
    const free = hall ? hall.tiles.filter((i) => !this.buildings[i]) : [];
    return free.length > 0 ? pick(free) : this.tileIndex(SCHOOL_PATH.left, SCHOOL_PATH.top);
  },
  spotIn(use) {
    const rooms = this.roomsFor(use).filter((r) => this.canReachRoom(r));
    if (rooms.length === 0) {
      return null;
    }
    const free = pick(rooms).tiles.filter((i) => !this.buildings[i]);
    return free.length > 0 ? pick(free) : null;
  },
  spotNear(kind) {
    const all = [];
    this.buildings.forEach((b, i) => { if (b === kind) all.push(i); });
    const spots = shuffled(all).flatMap((i) => this.around4(i)).filter((i) => this.floors[i] && this.isWalkable(this.tileX(i), this.tileY(i)));
    return spots.length > 0 ? spots[0] : null;
  },
  hasFurniture(kind) {
    return this.buildings.includes(kind);
  },
  inClassTime() {
    return PERIODS.some((p) => this.minute >= p.start && this.minute < p.end - 10);
  },
  // How full the hallways are, for their size: 1 = normal.
  crowding() {
    const hall = Object.values(this.rooms).filter((r) => !r.use && !r.foreign).reduce((sum, r) => sum + r.tiles.length, 0);
    return clamp(this.students.length * 2.6 / Math.max(20, hall), 0.5, 2.5);
  },

  // Pick students, the ones who get into trouble more often first.
  withStudents(count, opts) {
    if (opts.at === null || opts.at === undefined) {
      return null;
    }
    const free = this.students.filter((s) => s.here && !s.inProblem && s.slot !== 'home' && (!opts.test || opts.test(s)));
    const chosen = [];
    while (chosen.length < count && free.length > 0) {
      const weights = free.map((s) => (opts.who === 'leader' ? (s.traits.includes('leader') ? 20 : 1) : this.traitFactor(s, 'trouble') * (s.mood < 45 ? 1.6 : 1)));
      let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
      let n = weights.findIndex((w) => (roll -= w) < 0);
      n = n < 0 ? 0 : n;
      chosen.push(free.splice(n, 1)[0].id);
    }
    return chosen.length === count ? { at: opts.at, students: chosen } : null;
  },
  withClassStudent() {
    const period = this.periodNow();
    const seated = this.students.filter((s) => s.here && !s.inProblem && s.seat !== null && s.slot === period && this.hasArrived(s));
    if (period < 0 || seated.length === 0) {
      return null;
    }
    const s = pick(seated);
    const lesson = this.lessonFor(s.group, period);
    return lesson && lesson.teacher ? { at: this.tileIndex(s.tileX, s.tileY), students: [s.id], teacher: lesson.teacher, seated: true } : null;
  },
  withUnhappyParent() {
    const students = this.students.filter((s) => s.here && Object.keys(s.courses).length > 0).sort((a, b) => a.mood - b.mood).slice(0, 8);
    if (students.length === 0) {
      return null;
    }
    const s = pick(students);
    const lesson = this.lessons.find((l) => l.group === s.group && l.half === this.half() && l.teacher);
    return lesson ? { at: this.spotIn('office') || this.spotInHall(), students: [s.id], teacher: lesson.teacher, seated: true } : null;
  },
  // A class that hears the construction now.
  withNoisyClass() {
    const lessons = this.lessons.filter((l) => l.half === this.half() && l.period === this.periodNow() && l.teacher && this.rooms[l.room] && this.noiseIn(this.rooms[l.room]) < 0);
    if (lessons.length === 0) {
      return null;
    }
    const lesson = pick(lessons);
    const teacher = this.personById(lesson.teacher);
    return teacher && teacher.here ? { at: this.tileIndex(teacher.tileX, teacher.tileY), teacher: teacher.id, seated: true } : null;
  },
  // Another room for the class this teacher has now, for the rest of the half-year.
  moveNoisyClass(teacher) {
    const lesson = this.lessonOfTeacher(teacher.id, Math.max(0, this.periodNow()));
    if (!lesson) {
      return false;
    }
    const free = Object.values(this.rooms).filter((r) => this.roomFits(r, lesson.subject) && this.noiseIn(r) === 0 &&
      !this.lessons.some((o) => o.half === lesson.half && o.period === lesson.period && o.room === r.id));
    if (free.length === 0) {
      this.addNews('There\'s no quiet room free for ' + lesson.group + '.', 'bad');
      return false;
    }
    lesson.room = free[0].id;
    this.addNews(lesson.group + ' ' + lesson.subject + ' moves to ' + this.roomName(free[0]) + '.', 'plain');
    // Those in class now walk there.
    this.groupStudents(lesson.group).filter((s) => s.here && s.slot === lesson.period).forEach((s) => { const at = s.arrived[lesson.period]; this.goToSlot(s); s.arrived[lesson.period] = at; });
    return true;
  },
  withUpsetStaff() {
    const people = this.staff.filter((p) => p.here && !p.busy).sort((a, b) => a.mood - b.mood).slice(0, 3);
    if (people.length === 0) {
      return null;
    }
    const p = pick(people);
    return { at: this.tileIndex(p.tileX, p.tileY), teacher: p.id };
  },
  namesIn(p) {
    return p.students.map((id) => this.nameOf(this.personById(id))).join(' and ');
  },

  // ----- WHO DEALS WITH IT -----

  // Someone on the staff who can do this alone?
  callHelper(p) {
    const def = PROBLEMS[p.kind];
    for (const role of [def.helper, 'assistant']) {
      if (!role) {
        continue;
      }
      const free = this.staffAtWork(role).filter((s) => s.here && !s.busy);
      const helper = free.sort((a, b) => this.distanceTo(a, p) - this.distanceTo(b, p))[0];
      if (helper) {
        this.leaveSeat(helper);
        helper.busy = p.id;
        helper.path = this.findPathToAny(helper.tileX, helper.tileY, this.spotsBy(p.at)) || [];
        p.helper = helper.id;
        return;
      }
    }
  },
  spotsBy(i) {
    return [i, ...this.around8(i)].map((n) => ({ x: this.tileX(n), y: this.tileY(n) }));
  },
  distanceTo(person, p) {
    return Math.hypot(person.x / TILE_SIZE - this.tileX(p.at) - 0.5, person.y / TILE_SIZE - this.tileY(p.at) - 0.5);
  },

  updateProblems(ms) {
    if (this.phase !== 'school') {
      return;
    }
    this.rollProblems(ms);
    const minutes = ms / TIME.msPerMinute;
    this.autorespond();
    for (const p of this.problems.slice()) {
      const def = PROBLEMS[p.kind];
      const helper = p.helper ? this.personById(p.helper) : null;
      const principalThere = this.principal.path.length === 0 && this.distanceTo(this.principal, p) <= PROBLEM_RULES.reach;
      const helperThere = !!helper && helper.path.length === 0 && this.distanceTo(helper, p) <= PROBLEM_RULES.reach + 0.5;
      if (principalThere && (p.chosen !== null || def.size === 'small')) {
        // Dealing with it.
        p.work = p.work === null ? def.minutes : p.work;
        p.work -= minutes;
        if (p.work <= 0) {
          this.solveProblem(p, 'you');
        }
      } else if (principalThere && !p.asked) {
        p.asked = true;
        if (this.auto && !this.principal.manual) {
          this.chooseOption(p, this.safeOption(p));
        } else {
          this.ask('problem', { id: p.id });
        }
      } else if (helperThere && p.chosen === null) {
        p.helpWork = (p.helpWork === undefined ? (def.minutes || 12) * 1.3 : p.helpWork) - minutes;
        if (p.helpWork <= 0) {
          this.solveProblem(p, helper);
        }
      } else if (!helper && !p.lookedAt) {
        this.callHelper(p);   // someone may be free by now
        p.lookedAt = Math.floor(this.minute);
      } else if (p.lookedAt !== Math.floor(this.minute)) {
        p.lookedAt = null;
      }
      if (this.problems.includes(p) && this.minute >= p.until && p.chosen === null && !(principalThere || helperThere)) {
        this.ignoreProblem(p);
      }
    }
  },

  // Autorespond: the principal goes to the most urgent problem that nobody
  // on the staff takes care of.
  autorespond() {
    const me = this.principal;
    if (me.ordered) {
      me.manual = true;    // the player's own order goes first
      return;
    }
    if (!this.auto || me.path.length > 0) {
      return;
    }
    const mine = this.problems.filter((p) => !p.helper);
    if (mine.some((p) => this.distanceTo(me, p) <= PROBLEM_RULES.reach && (p.chosen !== null || PROBLEMS[p.kind].size === 'small'))) {
      return;   // busy with one
    }
    const next = mine.filter((p) => p.noWay !== this.mapVersion)
      .sort((a, b) => (a.until - this.distanceTo(me, a)) - (b.until - this.distanceTo(me, b)))[0];
    me.manual = false;
    if (next) {
      if (this.distanceTo(me, next) > PROBLEM_RULES.reach) {
        const path = this.findPathToAny(me.tileX, me.tileY, this.spotsBy(next.at).filter((t) => this.isWalkable(t.x, t.y)), 'principal');
        if (path && path.length > 0) {
          me.path = path;
        } else {
          next.noWay = this.mapVersion;
        }
      }
      return;
    }
    // Nothing to do: wait in the office.
    const office = this.roomsFor('office')[0];
    if (office && this.roomIdAt[this.tileIndex(me.tileX, me.tileY)] !== office.id && me.waitTried !== this.mapVersion) {
      me.waitTried = this.mapVersion;
      this.sendPrincipal(office.middle.x, office.middle.y);
    } else if (office && this.roomIdAt[this.tileIndex(me.tileX, me.tileY)] === office.id) {
      me.waitTried = -1;
    }
  },
  setAuto(on) {
    this.auto = on;
    this.principal.manual = false;
    this.principal.waitTried = -1;
    this.note(on ? 'The principal responds alone now' : 'You respond to problems yourself');
  },

  // ----- CHOOSING AND ENDING -----

  safeOption(p) {
    const options = PROBLEMS[p.kind].options;
    const open = options.map((o, n) => n).filter((n) => this.canChoose(options[n]));
    return open.find((n) => options[n].safe) ?? open[0];
  },
  canChoose(option) {
    return !option.needs || this.hasRole(option.needs);
  },
  effectsOf(p, option) {
    return typeof option.effects === 'function' ? option.effects(this, p) : option.effects;
  },
  chooseOption(p, n) {
    p.chosen = n;
    p.work = PROBLEMS[p.kind].options[n].minutes;
    if (p.helper) {
      const helper = this.personById(p.helper);
      helper.busy = null;   // the principal takes over
      helper.place = null;
      p.helper = null;
    }
  },

  // It's dealt with. by: 'you' or someone on the staff.
  solveProblem(p, by) {
    const def = PROBLEMS[p.kind];
    this.closeProblem(p);
    this.count('solved');
    if (def.size === 'big') {
      const option = def.options[p.chosen !== null ? p.chosen : this.safeOption(p)];
      const effects = Object.assign({}, this.effectsOf(p, option));
      if (by !== 'you' && by.role === def.helper) {
        // Someone who knows how: fixed without any harm.
        this.applyEffects({ cost: def.helperCost || 0 }, p);
      } else {
        this.applyEffects(effects, p);
      }
    } else {
      this.applyEffects({ students: 1 }, p);
    }
  },

  // Nobody came in time.
  ignoreProblem(p) {
    const def = PROBLEMS[p.kind];
    this.closeProblem(p);
    if (def.worse) {
      const at = { x: this.tileX(p.at), y: this.tileY(p.at) };
      this.startProblem(def.worse, { at: p.at, students: p.students, teacher: p.teacher });
      this.addNews(def.label + ' turned into: ' + PROBLEMS[def.worse].label.toLowerCase() + '!', 'bad', at);
      return;
    }
    this.count('ignored');
    this.applyEffects(def.ignored || {}, p);
    this.staff.forEach((s) => this.remember(s, 'Problems nobody solves', PROBLEM_RULES.ignoredStaff, PROBLEM_RULES.memory));
    this.addNews('Nobody came: ' + def.label.toLowerCase() + '. ' + p.text, 'bad', { x: this.tileX(p.at), y: this.tileY(p.at) });
  },

  closeProblem(p) {
    this.problems = this.problems.filter((o) => o !== p);
    this.questions = this.questions.filter((q) => !(q.kind === 'problem' && q.args.id === p.id));
    for (const id of p.students) {
      const s = this.personById(id);
      if (s && s.inProblem === p.id) {
        s.inProblem = null;
        s.nextSlot = null;
        s.slot = null;       // back to where they should be
      }
    }
    const helper = p.helper ? this.personById(p.helper) : null;
    if (helper) {
      helper.busy = null;
      helper.place = null;
    }
  },

  applyEffects(e, p) {
    const students = p.students.map((id) => this.personById(id)).filter((s) => s);
    const teacher = p.teacher ? this.personById(p.teacher) : null;
    const label = PROBLEMS[p.kind].label;
    const days = PROBLEM_RULES.memory;
    const room = this.rooms[this.roomIdAt[p.at]];
    for (const s of students) {
      if (e.students) this.remember(s, label + (e.students > 0 ? ', dealt with well' : ''), e.students, days);
      if (e.record) {
        this.addRecord(s, e.record);
        s.trouble++;
      }
      if (e.suspend) {
        s.suspended = e.suspend;
        this.count('suspensions');
      }
      if (e.grade) {
        const lesson = this.lessonFor(s.group, Math.max(0, this.periodNow()));
        const course = lesson && s.courses[lesson.subject];
        if (course && course.grade !== null) {
          course.grade = clamp(course.grade + e.grade, 0, 100);
        }
      }
    }
    if (e.teacher && teacher) this.remember(teacher, label, e.teacher, days);
    if (e.everyone) this.students.forEach((s) => this.remember(s, label, e.everyone, days));
    if (e.staff) this.staff.forEach((s) => this.remember(s, e.staff > 0 ? 'The principal backs us' : label, e.staff, days));
    if (e.town) this.rememberTown(label, e.town, PROBLEM_RULES.townMemory);
    if (e.cost) this.spend('running', e.cost);
    if (e.off && teacher) {
      teacher.off = e.off + 1;   // (from tomorrow: the mornings count down)
    }
    if (e.dirt && room) room.dirt = Math.min(100, room.dirt + e.dirt);
    if (e.closeRoom && room) {
      this.brokenRooms[room.id] = true;
      this.mapVersion++;
      this.overlayOld = true;
    }
    if (e.again && students.length > 0 && chance(e.again)) {
      students.forEach((s) => this.remember(s, 'It isn\'t over yet', -4, 4));
      this.later = (this.later || []).concat({ kind: p.kind, students: p.students, days: 1 + Math.floor(Math.random() * 3) });
    }
    if (e.follow && chance(e.follow[1])) {
      this.later = (this.later || []).concat({ kind: e.follow[0], students: p.students, teacher: p.teacher, days: 1 });
    }
    if (e.pauseWork) this.projects.forEach((o) => { o.paused = true; });
    if (e.moveClass && teacher) this.moveNoisyClass(teacher);
    if (e.promise && students[0]) {
      const grade = this.averageOf(students[0]) || GRADES.start;
      this.promises.push({ student: students[0].id, name: this.nameOf(students[0]), grade: grade, days: PROBLEM_RULES.promise.days });
      this.addNews('Promised: ' + this.nameOf(students[0]) + '\'s average goes from ' + grade.toFixed(0) + ' to ' + (grade + PROBLEM_RULES.promise.better).toFixed(0) + ' in ' + PROBLEM_RULES.promise.days + ' days.', 'plain');
    }
  },

  // What an effect is likely to do, in words, for the player.
  effectsText(e, p) {
    const parts = [];
    const words = (n, who) => n && parts.push(who + ' ' + signed(n));
    words(e.students, p.students.length > 1 ? 'Their mood' : 'The student\'s mood');
    words(e.teacher, 'the teacher\'s mood');
    words(e.everyone, 'all students');
    words(e.staff, 'all staff');
    words(e.town, 'the town');
    words(e.grade, 'their grade');
    if (e.cost) parts.push('costs ' + moneyText(e.cost));
    if (e.suspend) parts.push('they miss ' + counted(e.suspend, 'day'));
    if (e.off) parts.push('no teacher tomorrow');
    if (e.closeRoom) parts.push('the room is out of use today');
    if (e.pauseWork) parts.push('the crews lose the rest of the day');
    if (e.moveClass) parts.push('if a quiet room is free');
    if (e.promise) parts.push('the grades must really get better');
    if (e.again !== undefined) parts.push(e.again >= 0.25 ? 'may well happen again' : e.again >= 0.1 ? 'might happen again' : 'won\'t happen again soon');
    return parts.length > 0 ? parts.join(', ') : 'No side effects';
  },

  // Every evening: what comes back, and the promises.
  problemsEvening() {
    this.problems.slice().forEach((p) => this.closeProblem(p));
    for (const promise of this.promises) {
      promise.days--;
      const s = this.students.find((o) => o.id === promise.student);
      const better = s && (this.averageOf(s) || 0) >= promise.grade + PROBLEM_RULES.promise.better;
      if (better || promise.days <= 0) {
        promise.done = true;
        this.rememberTown(better ? 'A promise kept' : 'A broken promise to a parent', better ? PROBLEM_RULES.promise.kept : PROBLEM_RULES.promise.broken, PROBLEM_RULES.townMemory);
        this.addNews((better ? 'Promise kept: ' : 'Promise broken: ') + promise.name + '\'s grades.', better ? 'good' : 'bad');
      }
    }
    this.promises = this.promises.filter((p) => !p.done);
  },
  // What was started days ago comes back during the morning.
  problemsAgain() {
    const due = (this.later || []).filter((l) => --l.days <= 0);
    this.later = (this.later || []).filter((l) => l.days > 0);
    for (const l of due) {
      if (l.students.every((id) => { const s = this.personById(id); return s && s.here && !s.inProblem; })) {
        this.startProblem(l.kind, { at: this.spotInHall(), students: l.students, teacher: l.teacher, seated: PROBLEMS[l.kind].office });
      }
    }
  },
});

NEW_GAME_STEPS.push('startProblems');
TIME_STEPS.push('updateProblems');
MORNING.push('problemsMorning');
EVENING.unshift('problemsEvening');
DAY_EVENTS.push([PERIODS[1].end + 5, (school) => { if (school.phase === 'school') school.problemsAgain(); }]);
SAVED.push('problems', 'nextProblemId', 'auto', 'promises', 'brokenRooms', 'later');

QUESTIONS.problem = {
  title: (school, args) => PROBLEMS[school.problems.find((p) => p.id === args.id).kind].label,
  text(school, args) {
    const p = school.problems.find((o) => o.id === args.id);
    const cause = PROBLEMS[p.kind].cause;
    return p.text + (cause ? '\n' + cause(school) : '');
  },
  draw(page, args, y) {
    const school = page.school;
    const p = school.problems.find((o) => o.id === args.id);
    for (const id of p.students) {
      const s = school.personById(id);
      page.plain(16, y, school.nameOf(s) + ', ' + s.group + ': ' + s.traits.map((t) => TRAITS[t].name.toLowerCase()).join(', ') + ' · mood ' + Math.round(s.mood) + ' · ' +
        (s.record.length ? 'last on record: ' + s.record[0].text.toLowerCase() : 'clean record'), 'small', { color: THEME.color.dim });
      y += 16;
    }
    return y + 8;
  },
  options(school, args) {
    const p = school.problems.find((o) => o.id === args.id);
    return PROBLEMS[p.kind].options.map((option, n) => ({
      label: option.label,
      text: school.canChoose(option) ? 'Takes ' + option.minutes + ' minutes. ' + school.effectsText(typeof option.effects === 'function' ? { } : option.effects, p).replace('No side effects', typeof option.effects === 'function' ? 'It depends on what they see' : 'No side effects') + '.'
        : 'You have no ' + ROLES[option.needs].label.toLowerCase() + ' at work.',
      safe: option.safe,
      can: school.canChoose(option),
      run: () => school.chooseOption(p, n),
    }));
  },
};

// ----- WHAT THE PLAYER SEES -----

SIDE_SOURCES.unshift((school) => school.problems.slice().sort((a, b) => a.until - b.until).slice(0, 8).map((p) => {
  const left = Math.max(0, Math.round((p.until - school.minute) / 5) * 5);
  const helper = p.helper ? school.personById(p.helper) : null;
  const state = p.chosen !== null || (p.work !== null && p.work > 0) ? 'you\'re on it' : helper ? helper.last + ' is on it' : left + ' min left';
  const room = school.rooms[school.roomIdAt[p.at]];
  return {
    text: PROBLEMS[p.kind].icon + ' ' + PROBLEMS[p.kind].label + ' · ' + (room ? school.roomName(room) : 'outside') + ' · ' + state,
    color: helper || p.chosen !== null ? '#c7dcd0' : (p.until - school.minute) / p.total < 0.35 ? '#fca790' : '#f9c22b',
    at: { x: school.tileX(p.at), y: school.tileY(p.at) },
  };
}));

Object.assign(SchoolScene.prototype, {

  // A bubble over every problem, with a ring that runs out.
  showProblems() {
    this.problemPictures = this.problemPictures || new Map();
    for (const [id, picture] of this.problemPictures) {
      if (!this.problems.some((p) => p.id === id)) {
        picture.destroy();
        this.problemPictures.delete(id);
      }
    }
    for (const p of this.problems) {
      let c = this.problemPictures.get(p.id);
      if (!c) {
        c = this.add.container(this.tileCenter(this.tileX(p.at)), this.tileCenter(this.tileY(p.at)) - 34).setDepth(7);
        c.ring = this.add.graphics();
        c.add([c.ring, this.add.text(0, 0, PROBLEMS[p.kind].icon, uiStyle('heading', { color: '#2e222f' })).setOrigin(0.5)]);
        this.problemPictures.set(p.id, c);
      }
      const share = clamp((p.until - this.minute) / p.total, 0, 1);
      const taken = p.helper || p.chosen !== null;
      const color = taken ? 0x91db69 : share < 0.35 ? 0xe83b3b : 0xf9c22b;
      c.ring.clear();
      c.ring.fillStyle(0xffffff).fillCircle(0, 0, 12);
      c.ring.lineStyle(4, 0x2e222f, 0.5).strokeCircle(0, 0, 13);
      c.ring.lineStyle(4, color).beginPath().arc(0, 0, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (taken ? 1 : share)).strokePath();
    }
  },
});

BOTTOM_BUTTONS.push({ label: 'Autorespond', key: 'R', action: (ui) => ui.school.setAuto(!ui.school.auto), on: (ui) => ui.school.auto, show: (ui) => ui.school.phase !== 'planning' });
CONTROLS.splice(4, 0, ['Right-click a problem', 'Send the principal to deal with it']);
