// problems.js - part of the school game (index.html lists every file).
//  Problems during the day: when they start, who deals with them, and how they
//  end. What each kind does: PROBLEMS in data/problems.js. (Methods of the
//  school scene.)
//
//  this.problems: [{ id, kind, students (ids), teacher (an id or null),
//    on (the id of the person it's about: it goes where they go, or null),
//    at (the tile it's on right now), period (when it started),
//    until (the minute it's too late), total (minutes it had),
//    room (the conference room they talk in, or nothing),
//    chosen (the number of the option picked), work (minutes still to do),
//    helper (a staff id or null), text, dismissed (true: the player ignores
//    it: no mark, and the principal skips it) }]
//  this.principal.queue: the ids of the issues the player clicked while the
//    principal was busy, the next one first

Object.assign(SchoolScene.prototype, {

  startProblems() {
    this.problems = [];
    this.nextProblemId = 1;
    this.auto = false;        // autorespond
    this.disorder = 0;        // ignored problems of the last days (see PROBLEM_RULES)
    this.promises = [];       // { student, name, grade, day }: better grades, promised to a parent
    this.brokenRooms = {};    // room id -> closed today
  },

  problemsMorning() {
    this.problems = [];
    if (Object.keys(this.brokenRooms).length > 0) {
      this.brokenRooms = {};
      this.mapVersion++;   // (open again: a way there counts again)
    }
    this.students.forEach((s) => { s.inProblem = null; });
    this.principal.queue = [];
  },

  // ----- STARTING -----

  rollProblems(ms) {
    const minutes = ms / TIME.msPerMinute;
    if (this.minute < PERIODS[0].start - 15 || this.minute > PERIODS[PERIODS.length - 1].end - 15) {
      return;
    }
    const rules = PROBLEM_RULES;
    if (this.problems.length >= rules.open + this.students.length * rules.openPerStudent) {
      return;
    }
    const perDay = (rules.perDay + this.students.length * rules.perStudent) * this.troubleFactor();
    if (!chance(perDay * minutes / (PERIODS[PERIODS.length - 1].end - PERIODS[0].start))) {
      return;
    }
    const weights = Object.entries(PROBLEMS).map(([kind, def]) => [kind, Math.max(0, def.weight(this))]);
    let roll = Math.random() * weights.reduce((sum, [, w]) => sum + w, 0);
    const found = weights.find(([, w]) => (roll -= w) < 0);
    const made = found && PROBLEMS[found[0]].make(this);
    // (Some write an email instead of coming: see email.js.)
    if (made && PROBLEMS[found[0]].email && chance(EMAIL_RULES.parents) && this.sendEmail(PROBLEMS[found[0]].email, made)) {
      return;
    }
    // (Trouble starts less often where an adult keeps an eye on things.)
    if (made && (!PROBLEMS[found[0]].trouble || this.troubleStarts(made.at))) {
      this.startProblem(found[0], made);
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
    const patience = def.patience * (def.visitor && this.staffAtWork('secretary').length > 0 ? PROBLEM_RULES.secretaryTime : 1);
    const p = {
      id: this.nextProblemId++, kind: kind, at: made.at, students: made.students || [], teacher: made.teacher || null, on: null,
      period: Math.max(0, this.periodNow()), total: patience, until: this.minute + patience, chosen: null, work: null, helper: null, text: '',
    };
    const conference = def.talk && this.freeConference();
    if (conference) {
      p.room = conference.id;
    }
    if (def.visitor) {
      p.on = this.callVisitor(def.visitor, p);   // see visitors.js
    } else if (p.students.length > 0) {
      p.on = p.students[0];
      p.students.forEach((id) => { this.personById(id).inProblem = p.id; });
    } else if (p.teacher) {
      p.on = p.teacher;
      this.personById(p.teacher).inProblem = p.id;
    }
    p.text = def.text(this, p);
    this.problems.push(p);
    // Some stay where it happens (the others go on with their day).
    if (def.holds || def.roams) {
      p.students.forEach((id, n) => {
        const s = this.personById(id);
        const spot = n === 0 ? p.at : this.around4(p.at).find((i) => this.isWalkable(this.tileX(i), this.tileY(i)) && this.roomIdAt[i] === this.roomIdAt[p.at]) || p.at;
        s.errand = null;
        if (this.tileIndex(s.tileX, s.tileY) !== spot) {
          this.leaveSeat(s);
          s.path = this.findPath(s.tileX, s.tileY, this.tileX(spot), this.tileY(spot)) || [];
        } else {
          s.path = [];
        }
      });
    }
    p.at = this.placeOf(p);
    this.count('problems');
    this.callHelper(p);
    playSound(this, 'open');
    return p;
  },

  // ----- WHERE IT IS -----

  // The issue someone is in, or null.
  problemOf(person) {
    return person.inProblem ? this.problems.find((p) => p.id === person.inProblem) || null : null;
  },
  // The one it's about: it goes where they go. (null: a spill, graffiti...)
  carrierOf(p) {
    return p.on ? this.personById(p.on) : null;
  },
  // The tile it's on right now.
  placeOf(p) {
    const person = this.carrierOf(p);
    return person && person.here ? this.tileIndex(person.tileX, person.tileY) : p.at;
  },
  // Do they stand still for it? Some issues hold people in place. In others
  // they walk on, and only wait for whoever comes to deal with it.
  heldByProblem(person) {
    if (person.id === this.principal.greeting && this.isClose(this.principal, person)) {
      return true;
    }
    const p = this.problemOf(person);
    if (!p) {
      return false;
    }
    const def = PROBLEMS[p.kind];
    if (def.holds || def.roams) {
      return true;
    }
    const helper = p.helper && this.personById(p.helper);
    return p.on === person.id && ((this.principal.going === p.id && this.isClose(this.principal, person)) || this.isAtProblem(this.principal, p) || (!!helper && this.isClose(helper, person)));
  },
  isClose(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y) <= PROBLEM_RULES.waits * TILE_SIZE;
  },
  // What someone does who's held: finish their step and stand there, walk to
  // the place where it happens, or (skipping class) hang around here and there.
  stayPut(person, ms) {
    const p = this.problemOf(person);
    const def = p ? PROBLEMS[p.kind] : {};
    const met = p && (this.isClose(this.principal, person) && this.principal.going === p.id || p.work !== null || p.helpWork !== undefined);
    if (def.holds || (def.roams && !met)) {
      if (def.roams && this.hasArrived(person)) {
        p.moveAt = p.moveAt || this.minute + 4 + Math.random() * 8;
        if (this.minute > p.moveAt) {
          p.moveAt = null;
          const spot = chance(0.5) && this.spotInRestroom([person]) || this.spotInHall();
          person.path = this.findPath(person.tileX, person.tileY, this.tileX(spot), this.tileY(spot)) || [];
        }
      }
      this.walk(person, ms);
      return;
    }
    const path = person.path;
    person.path = [];
    this.walk(person, ms);
    person.path = path;
  },

  // Someone on the way to a tile that moves (a student who walks): stop when
  // they're close enough, and look for a new way now and then.
  keepUp(walker, i) {
    const close = Math.hypot(walker.x / TILE_SIZE - this.tileX(i) - 0.5, walker.y / TILE_SIZE - this.tileY(i) - 0.5) <= PROBLEM_RULES.reach;
    const mine = this.roomIdAt[this.tileIndex(walker.tileX, walker.tileY)];
    if (close && (mine === this.roomIdAt[i] || !mine || !this.roomIdAt[i])) {
      walker.path = [];
      return;
    }
    const end = walker.path[walker.path.length - 1];
    const right = end && Math.max(Math.abs(end.x - this.tileX(i)), Math.abs(end.y - this.tileY(i))) <= 1 && this.roomIdAt[this.tileIndex(end.x, end.y)] === this.roomIdAt[i];
    if (right || (this.minute < (walker.lookAgain || 0) && walker.lookAgain < this.minute + 1)) {
      return;
    }
    walker.lookAgain = this.minute + 0.3;
    const path = this.findPathToAny(walker.tileX, walker.tileY, this.spotsBy(i), walker.isPrincipal ? 'principal' : undefined);
    if (path) {
      walker.path = path;
    }
  },

  // ----- WHO AND WHERE -----

  spotInHall() {
    const halls = Object.values(this.rooms).filter((r) => !r.use && r.tiles.length >= HALL.least && !this.isRoomClosed(r) && this.canReachRoom(r));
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
  // A restroom for students (any, or one these students can go to).
  spotInRestroom(students) {
    const rooms = this.allRestrooms().filter((r) => this.canReachRoom(r) && (!students || students.every((s) => this.restroomsFor(s).includes(r))));
    const free = rooms.length > 0 ? pick(rooms).tiles.filter((i) => !this.buildings[i]) : [];
    return free.length > 0 ? pick(free) : null;
  },
  // A free tile under a wall, for graffiti: in a restroom, or else a hallway.
  spotByWall() {
    const rooms = this.allRestrooms().filter((r) => this.canReachRoom(r));
    const halls = Object.values(this.rooms).filter((r) => !r.use && r.tiles.length >= HALL.least && this.canReachRoom(r));
    const tiles = (rooms.length > 0 && chance(0.6) ? rooms : halls).flatMap((r) => r.tiles).filter((i) => !this.buildings[i] && this.buildings[i - MAP_WIDTH] === 'wall');
    return tiles.length > 0 ? pick(tiles) : this.spotInRestroom() || this.spotInHall();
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
    const hall = Object.values(this.rooms).filter((r) => !r.use).reduce((sum, r) => sum + r.tiles.length, 0);
    return clamp(this.students.length * 2.6 / Math.max(20, hall), 0.5, 2.5);
  },

  // Pick students, the ones who get into trouble more often first. A second
  // one has to be close to the first. at: where it happens, if that's not
  // simply where they are.
  withStudents(count, opts = {}) {
    for (let tries = 0; tries < 5; tries++) {
      const found = this.findStudents(count, opts);
      if (found) {
        return found;
      }
    }
    return null;   // (nobody, or never two close together)
  },
  findStudents(count, opts) {
    if (opts.at === null) {
      return null;
    }
    const free = this.students.filter((s) => s.here && !s.inProblem && s.slot !== 'home' && !s.sentHome && (!opts.test || opts.test(s)));
    const chosen = [];
    while (chosen.length < count && free.length > 0) {
      const weights = free.map((s) => (opts.who === 'leader' ? (s.traits.includes('leader') ? 20 : 1) : this.traitFactor(s, 'trouble') * (s.mood < 45 ? 1.6 : 1)));
      let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
      let n = weights.findIndex((w) => (roll -= w) < 0);
      n = n < 0 ? 0 : n;
      const s = free.splice(n, 1)[0];
      chosen.push(s.id);
      const near = free.filter((o) => Math.hypot(o.tileX - s.tileX, o.tileY - s.tileY) <= PROBLEM_RULES.together && this.roomIdAt[this.tileIndex(o.tileX, o.tileY)] === this.roomIdAt[this.tileIndex(s.tileX, s.tileY)]);
      free.splice(0, free.length, ...near);
    }
    const first = this.personById(chosen[0]);
    return chosen.length === count ? { at: opts.at !== undefined ? opts.at : this.tileIndex(first.tileX, first.tileY), students: chosen } : null;
  },
  // Students who have a break: at lunch, or else anyone (between classes).
  withFreeStudents(count) {
    const lunch = this.lunchOn();
    return this.withStudents(count, { test: (s) => !lunch || s.slot === 'lunch' });
  },
  // The room the principal stands in (0 = none).
  principalRoom() {
    return this.roomIdAt[this.tileIndex(this.principal.tileX, this.principal.tileY)];
  },
  // Is this student in a lesson now? Then where, and with which teacher (else null).
  inClassNow(s) {
    const period = this.periodNow();
    const lesson = period >= 0 && s.here && !s.inProblem && s.seat !== null && s.slot === period && this.hasArrived(s) ? this.lessonOf(s, period) : null;
    const teacher = lesson && this.teacherOf(lesson);
    return teacher ? { at: this.tileIndex(s.tileX, s.tileY), students: [s.id], teacher: teacher.id } : null;
  },
  // Someone in the middle of a lesson. byTrouble: those who get into trouble
  // more often first.
  withClassStudent(byTrouble) {
    const period = this.periodNow();
    const seated = this.students.filter((s) => s.here && !s.inProblem && s.seat !== null && s.slot === period && this.hasArrived(s));
    if (period < 0 || seated.length === 0) {
      return null;
    }
    const found = byTrouble ? this.withStudents(1, { test: (o) => seated.includes(o) }) : null;
    const s = found ? this.personById(found.students[0]) : pick(seated);
    const lesson = this.lessonOf(s, period);
    const teacher = lesson && this.teacherOf(lesson);
    return lesson && lesson.teacher && (teacher || byTrouble) ? { at: this.tileIndex(s.tileX, s.tileY), students: [s.id], teacher: teacher ? teacher.id : lesson.teacher } : null;
  },
  withUnhappyParent() {
    const students = this.students.filter((s) => s.here && Object.keys(s.courses).length > 0).sort((a, b) => a.mood - b.mood).slice(0, 8);
    if (students.length === 0) {
      return null;
    }
    const s = pick(students);
    const lesson = pick(this.lessonsOf(s).filter((l) => l.teacher));
    return lesson ? { at: this.tileIndex(SCHOOL_PATH.left, SCHOOL_PATH.top), students: [s.id], teacher: lesson.teacher } : null;
  },
  // A class that hears the construction now.
  withNoisyClass() {
    const lessons = this.lessons.filter((l) => l.period === this.periodNow() && l.teacher && this.rooms[l.room] && this.noiseIn(this.rooms[l.room]) < 0);
    if (lessons.length === 0) {
      return null;
    }
    const lesson = pick(lessons);
    const teacher = this.personById(lesson.teacher);
    return teacher && teacher.here ? { at: this.tileIndex(teacher.tileX, teacher.tileY), teacher: teacher.id } : null;
  },
  // Another room for the class this teacher has now, for the rest of the year.
  moveNoisyClass(teacher) {
    const lesson = this.lessonOfTeacher(teacher.id, Math.max(0, this.periodNow()));
    if (!lesson) {
      return false;
    }
    const free = Object.values(this.rooms).filter((r) => this.roomFits(r, lesson.subject) && this.noiseIn(r) === 0 &&
      !this.lessons.some((o) => o.period === lesson.period && o.room === r.id));
    if (free.length === 0) {
      this.addNews('There\'s no quiet room free for ' + courseName(lesson) + '.', 'bad');
      return false;
    }
    lesson.room = free[0].id;
    this.addNews(courseName(lesson) + ' moves to ' + this.roomName(free[0]) + '.', 'plain');
    // Those in class now walk there.
    this.studentsIn(lesson).filter((s) => s.here && s.slot === lesson.period).forEach((s) => { const at = s.arrived[lesson.period]; this.goToSlot(s); s.arrived[lesson.period] = at; });
    return true;
  },
  withUpsetStaff() {
    const people = this.staff.filter((p) => p.here && !p.busy && !p.inProblem).sort((a, b) => a.mood - b.mood).slice(0, 3);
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

  // Someone on the staff who can do this alone? The assistant principal only
  // takes what the principal leaves alone for a while.
  callHelper(p) {
    const def = PROBLEMS[p.kind];
    const waited = this.minute - (p.until - p.total);
    const left = waited >= p.total * PROBLEM_RULES.assistantAfter && p.chosen === null && !this.isOnTheWay(p) && !this.isAtProblem(this.principal, p);
    for (const role of (def.helpers || []).concat(left ? 'assistant' : [])) {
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
  // Where someone can stand to deal with something on tile i: on it or next to
  // it, but never on the other side of a wall.
  spotsBy(i) {
    const room = this.roomIdAt[i];
    const spots = [i, ...this.around8(i)].filter((n) => this.isWalkable(this.tileX(n), this.tileY(n)));
    const same = spots.filter((n) => this.roomIdAt[n] === room);
    return (same.length > 0 ? same : spots).map((n) => ({ x: this.tileX(n), y: this.tileY(n) }));
  },
  distanceTo(person, p) {
    return Math.hypot(person.x / TILE_SIZE - this.tileX(p.at) - 0.5, person.y / TILE_SIZE - this.tileY(p.at) - 0.5);
  },
  // Is someone standing close enough to deal with it (and not behind a wall)?
  isAtProblem(person, p, reach = PROBLEM_RULES.reach) {
    const mine = this.roomIdAt[this.tileIndex(person.tileX, person.tileY)];
    const there = this.roomIdAt[p.at];
    return person.path.length === 0 && this.distanceTo(person, p) <= reach && (mine === there || !mine || !there);
  },

  // Send the principal to a problem. Every way of responding comes here: a
  // click on the icon, on the line in the list, and autorespond.
  respondTo(p, byPlayer) {
    const me = this.principal;
    p.dismissed = false;
    me.queue = me.queue || [];
    // Busy with another one? Then it goes in line. (In line already: to the front.)
    const guest = me.leads && this.visitors.find((v) => v.id === me.leads);
    if (guest && guest.problem === p.id && !guest.leaving) {
      return true;   // (they're walking with them right now)
    }
    if (byPlayer && (guest || (me.going !== p.id && this.problems.some((o) => o.id === me.going)))) {
      const waiting = me.queue.includes(p.id);
      me.queue = waiting ? [p.id].concat(me.queue.filter((id) => id !== p.id)) : me.queue.concat(p.id);
      this.note(waiting ? 'This one comes next' : 'In line: number ' + (me.queue.length + 1));
      return true;
    }
    me.queue = me.queue.filter((id) => id !== p.id);
    me.greeting = null;
    if (this.isAtProblem(me, p)) {
      me.going = p.id;
      return true;
    }
    const path = this.findPathToAny(me.tileX, me.tileY, this.spotsBy(p.at), 'principal');
    if (path) {
      me.path = path;
      me.ordered = !!byPlayer;
      me.going = p.id;
      if (byPlayer) {
        this.note(this.speed === 0 ? 'The principal goes there when you unpause' : 'The principal is on the way');
      }
    } else if (byPlayer) {
      this.note('The principal can\'t get there');
    }
    return !!path;
  },
  // The place of an issue in the principal's line: 1 is what they're doing now. (0: not
  // in it, or there is no line.)
  placeInLine(p) {
    const me = this.principal;
    const queue = me.queue || [];
    return queue.length === 0 ? 0 : me.going === p.id ? 1 : queue.includes(p.id) ? queue.indexOf(p.id) + 2 : 0;
  },
  // The principal has nothing to do: a visitor who has to be walked out, or the next one in line.
  nextInLine() {
    const me = this.principal;
    me.queue = (me.queue || []).filter((id) => this.problems.some((p) => p.id === id && !p.dismissed));
    if (me.leads || me.greeting || me.ordered || !this.hasArrived(me) || this.problems.some((p) => p.id === me.going)) {
      return;
    }
    const guest = this.visitors.find((v) => v.leaving && v.state === 'wait' && !v.escort && v.asked !== null);
    if (guest) {
      this.startEscort(guest, me);
      this.note('The principal walks the visitor back to the entrance');
    } else if (me.queue.length > 0) {
      const id = me.queue.shift();
      this.respondTo(this.problems.find((p) => p.id === id), true);
    }
  },
  // The player ignores it. The staff can still solve it.
  dismissProblem(p) {
    const me = this.principal;
    p.dismissed = true;
    me.queue = (me.queue || []).filter((id) => id !== p.id);
    if (me.going === p.id) {
      me.going = null;
      me.leads = null;
      me.path = [];
      me.ordered = false;
    }
    this.note('Ignored. Your staff can still solve it');
  },
  isOnTheWay(p) {
    return this.principal.going === p.id && !this.isAtProblem(this.principal, p);
  },

  updateProblems(ms) {
    if (this.phase !== 'school') {
      return;
    }
    this.rollProblems(ms);
    const minutes = ms / TIME.msPerMinute;
    this.nextInLine();
    this.autorespond();
    for (const p of this.problems.slice()) {
      const def = PROBLEMS[p.kind];
      const carrier = this.carrierOf(p);
      if (p.on && (!carrier || !carrier.here)) {
        this.ignoreProblem(p);   // they went home, and nobody did anything
        continue;
      }
      p.at = this.placeOf(p);
      const helper = p.helper ? this.personById(p.helper) : null;
      if (!helper) {
        p.helper = null;   // (let go in the middle of it: someone else can take it)
      }
      // A visitor who isn't where they'll talk yet: someone walks with them. The
      // principal does it too.
      const guest = def.visitor ? carrier : null;
      const coming = this.isBroughtIn(guest);
      if (guest && guest.state === 'wait' && !guest.fetched && guest.escort !== 'principal' && !p.dismissed && (this.principal.going === p.id || this.auto) &&
          !this.principal.leads && this.hasArrived(guest) && this.isAtProblem(this.principal, p)) {
        this.principal.going = p.id;
        this.startEscort(guest, this.principal);
      }
      if (this.principal.going === p.id && !this.principal.leads) {
        this.keepUp(this.principal, p.at);
      }
      if (helper) {
        this.keepUp(helper, p.at);
      }
      const principalThere = !coming && !p.dismissed && this.isAtProblem(this.principal, p);
      const helperThere = !!helper && !(guest && guest.escort) && this.isAtProblem(helper, p, PROBLEM_RULES.reach + 0.5);
      if (p.chosen !== null && !principalThere && this.principal.going !== p.id && !(this.principal.queue || []).includes(p.id)) {
        // The principal walked away in the middle of it: it's open again.
        p.chosen = null;
        p.work = null;
        p.asked = false;
      }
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
      if (this.problems.includes(p) && this.minute >= p.until + (p.chosen === null ? 0 : PROBLEM_RULES.late) && !(principalThere || helperThere) && !(guest && guest.escort)) {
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
    if (!this.auto || me.leads || !this.hasArrived(me)) {
      return;
    }
    const mine = this.problems.filter((p) => !p.helper && !p.dismissed && !((this.carrierOf(p) || {}).escort));
    me.manual = false;
    if (mine.some((p) => this.isAtProblem(me, p))) {
      return;   // busy with one
    }
    const next = mine.filter((p) => p.noWay !== this.mapVersion)
      .sort((a, b) => a.until - b.until)[0];
    if (next) {
      if (!this.respondTo(next)) {
        next.noWay = this.mapVersion;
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
    this.principal.going = p.id;   // (they stay with it)
    const helper = p.helper ? this.personById(p.helper) : null;
    if (helper) {
      helper.busy = null;   // the principal takes over
      helper.place = null;
    }
    p.helper = null;
  },

  // It's dealt with. by: 'you' or someone on the staff.
  solveProblem(p, by) {
    const def = PROBLEMS[p.kind];
    this.closeProblem(p);
    this.count('solved');
    if (def.size === 'big') {
      const option = def.options[p.chosen !== null ? p.chosen : this.safeOption(p)];
      const effects = Object.assign({}, this.softened(p, this.effectsOf(p, option)));
      if (by !== 'you' && (def.helpers || []).includes(by.role)) {
        // Someone who knows how: fixed without any harm.
        this.applyEffects({ cost: def.helperCost || 0 }, p);
      } else {
        this.applyEffects(effects, p);
      }
    } else {
      this.applyEffects(def.solved || { students: 1 }, p);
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
    this.disorder++;
    this.addNews('Nobody came: ' + def.label.toLowerCase() + '. ' + p.text, 'bad', { x: this.tileX(p.at), y: this.tileY(p.at) });
  },

  closeProblem(p) {
    this.problems = this.problems.filter((o) => o !== p);
    this.questions = this.questions.filter((q) => !(q.kind === 'problem' && q.args.id === p.id));
    for (const id of p.students) {
      const s = this.personById(id);
      if (s && s.inProblem === p.id) {
        s.inProblem = null;
        if (PROBLEMS[p.kind].holds || PROBLEMS[p.kind].roams) {
          s.nextSlot = null;
          s.slot = null;       // back to where they should be
        }
      }
    }
    const teacher = p.teacher && this.personById(p.teacher);
    if (teacher && teacher.inProblem === p.id) {
      teacher.inProblem = null;
    }
    if (this.principal.going === p.id) {
      this.principal.going = null;
    }
    this.principal.queue = (this.principal.queue || []).filter((id) => id !== p.id);
    const helper = p.helper ? this.personById(p.helper) : null;
    if (helper) {
      helper.busy = null;
      helper.place = null;
    }
  },

  applyEffects(e, p) {
    const students = p.students.map((id) => this.personById(id)).filter((s) => s);
    const teacher = p.teacher ? this.personById(p.teacher) : null;
    const label = p.label || PROBLEMS[p.kind].label;   // (an email has its own: see email.js)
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
      if (e.sendHome) {
        this.sendHome(s, e.sendHome);   // see absences.js
      }
      if (e.detention === 'all' || (e.detention && s === students[0])) {
        s.detention = this.detentionDay();   // see absences.js
      }
      if (e.grade) {
        const lesson = this.lessonOf(s, p.period);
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
      teacher.dayOff = e.off;   // (from tomorrow: see studentsMorning)
    }
    if (e.dirt && room) this.addDirt(room, e.dirt, p.kind === 'graffiti' ? 'mud' : 'puddle', p.at);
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
      this.later = (this.later || []).concat({ kind: e.follow[0], students: p.students, teacher: teacher && teacher.subFor ? teacher.subFor : p.teacher, days: 1 });
    }
    if (e.clean) {
      this.litter = {};
      this.binFill = {};
      this.trashOld = true;
      this.countDirt();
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
    if (e.suspend) parts.push('they go home now, and miss ' + counted(e.suspend, 'day'));
    if (e.detention) parts.push((this.detentionDay() > this.dayNumber() ? 'on the next school day, ' : '') + 'until 4:00 with a teacher');
    if (e.off) parts.push('away tomorrow');
    if (e.closeRoom) parts.push('the room is out of use today');
    if (e.clean) parts.push('the whole school gets clean');
    if (e.pauseWork) parts.push('the crews lose the rest of the day');
    if (e.moveClass) parts.push('if a quiet room is free');
    if (e.promise) parts.push('the grades must really get better');
    if (e.again !== undefined) parts.push(e.again >= 0.25 ? 'may well happen again' : e.again >= 0.1 ? 'might happen again' : 'won\'t happen again soon');
    return parts.length > 0 ? parts.join(', ') : 'No side effects';
  },

  // Every evening: what comes back, and the promises.
  problemsEvening() {
    this.disorder *= PROBLEM_RULES.disorder.fades;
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
  // What was started days ago comes back: around lunch, or (inClass) in the
  // middle of a lesson.
  problemsAgain(inClass) {
    const now = (l) => !!PROBLEMS[l.kind].inClass === inClass;
    const due = (this.later || []).filter((l) => now(l) && --l.days <= 0);
    this.later = (this.later || []).filter((l) => !due.includes(l));
    for (const l of due) {
      // (A parent comes also when their child isn't at school.)
      const parent = !!PROBLEMS[l.kind].visitor;
      if (l.students.every((id) => { const s = this.personById(id); return s && (parent || (s.here && !s.inProblem)); })) {
        const s = this.personById(l.students[0]);
        if (inClass) {
          this.startProblem(l.kind, this.inClassNow(s) || {});   // (not in class: it doesn't happen)
          continue;
        }
        // (The teacher it was about is gone? Then it's about another one of theirs.)
        const teacher = !l.teacher || this.personById(l.teacher) ? l.teacher : (this.lessonsOf(s).find((o) => o.teacher) || {}).teacher;
        if (teacher || !parent) {
          this.startProblem(l.kind, { at: parent ? this.tileIndex(SCHOOL_PATH.left, SCHOOL_PATH.top) : this.tileIndex(s.tileX, s.tileY), students: l.students, teacher: teacher });
        }
      }
    }
  },
});

NEW_GAME_STEPS.push('startProblems');
TIME_STEPS.push('updateProblems');
MORNING.push('problemsMorning');
EVENING.unshift('problemsEvening');
DAY_EVENTS.push([PERIODS[4].end + 5, (school) => { if (school.phase === 'school') school.problemsAgain(false); }]);
DAY_EVENTS.push([PERIODS[6].start + 15, (school) => { if (school.phase === 'school') school.problemsAgain(true); }]);   // (nobody has lunch then)
SAVED.push('disorder', 'problems', 'nextProblemId', 'auto', 'promises', 'brokenRooms', 'later');

QUESTIONS.problem = {
  title: (school, args) => PROBLEMS[school.problems.find((p) => p.id === args.id).kind].label,
  text(school, args) {
    const p = school.problems.find((o) => o.id === args.id);
    const cause = PROBLEMS[p.kind].cause;
    return p.text + (cause ? '\n' + cause(school) : '') + (school.inConference(p) ? '\nYou talk in the conference room: that goes a bit better.' : '');
  },
  draw(page, args, y) {
    const school = page.school;
    const p = school.problems.find((o) => o.id === args.id);
    for (const id of p.students) {
      const s = school.personById(id);
      const line = page.words(16, y, page.width - 32, school.nameOf(s) + ', ' + GRADE_NAMES[s.grade].one.toLowerCase() + ': ' + s.traits.map((t) => TRAITS[t].name.toLowerCase()).join(', ') + ' · mood ' + Math.round(s.mood) + ' · ' +
        (s.record.length ? 'last on record: ' + s.record[0].text.toLowerCase() : 'clean record'), 'small', { color: THEME.color.dim });
      y += line.height + 1;
    }
    return y + 8;
  },
  options(school, args) {
    const p = school.problems.find((o) => o.id === args.id);
    return PROBLEMS[p.kind].options.map((option, n) => ({
      label: option.label,
      text: school.canChoose(option) ? 'Takes ' + option.minutes + ' minutes. ' + school.effectsText(typeof option.effects === 'function' ? { } : school.softened(p, option.effects), p).replace('No side effects', typeof option.effects === 'function' ? 'It depends on what they see' : 'No side effects') + '.'
        : 'You have no ' + ROLES[option.needs].label.toLowerCase() + ' at work.',
      safe: option.safe,
      can: school.canChoose(option),
      run: () => school.chooseOption(p, n),
    }));
  },
};

// ----- WHAT THE PLAYER SEES -----

SIDE_SOURCES.unshift((school) => school.problems.filter((p) => !p.dismissed).sort((a, b) => a.until - b.until).slice(0, 8).map((p) => {
  const left = Math.max(0, Math.round((p.until - school.minute) / 5) * 5);
  const helper = p.helper ? school.personById(p.helper) : null;
  const guest = PROBLEMS[p.kind].visitor && school.carrierOf(p);
  const escort = guest && guest.escort && guest.escort !== 'principal' ? school.escortOf(guest) : null;
  const place = school.placeInLine(p);
  const state = p.chosen !== null || (p.work !== null && p.work > 0) ? 'you\'re on it' : guest && guest.escort === 'principal' ? 'you walk with them' : school.isOnTheWay(p) ? 'you\'re on the way'
    : helper ? helper.last + ' is on it' : escort ? escort.last + ' walks with them' : left + ' min left' + (guest && guest.state === 'wait' ? ', needs someone to walk with' : '');
  const room = school.rooms[school.roomIdAt[p.at]];
  return {
    text: (place ? place + '. ' : '') + PROBLEMS[p.kind].icon + ' ' + PROBLEMS[p.kind].label + ' · ' + (room ? school.roomName(room) : 'outside') + ' · ' + state,
    color: helper || p.chosen !== null ? '#c7dcd0' : (p.until - school.minute) / p.total < 0.35 ? '#fca790' : '#f9c22b',
    // A click: look there, and send the principal.
    action: () => {
      school.scene.get('UI').goTo({ x: school.tileX(p.at), y: school.tileY(p.at) });
      school.respondTo(p, true);
    },
  };
}));

Object.assign(SchoolScene.prototype, {

  // A bubble over every problem, as big at any zoom. The ring around it runs
  // out; once someone deals with it, a green one fills up.
  showProblems() {
    this.drawMarks();
    this.problemPictures = this.problemPictures || new Map();
    for (const [id, picture] of this.problemPictures) {
      if (!this.problems.some((p) => p.id === id && !p.dismissed)) {
        picture.destroy();
        this.problemPictures.delete(id);
      }
    }
    const pointer = this.input.activePointer;
    const over = this.problems.length > 0 && this.scene.get('UI').isOverPanel(pointer) ? null : this.problemUnder(pointer);
    for (const p of this.problems.filter((o) => !o.dismissed)) {
      const def = PROBLEMS[p.kind];
      let c = this.problemPictures.get(p.id);
      if (!c) {
        c = this.add.container(0, 0).setDepth(7);
        c.ring = this.add.graphics();
        // (A question: a yellow box, like the red "!".)
        c.add([c.ring, def.question ? this.add.text(0, 0, '?', uiStyle('title', { color: '#2e222f', backgroundColor: '#f9c22b', padding: { x: 9, y: 0 } })).setOrigin(0.5)
          : this.add.text(0, 0, def.icon, uiStyle('title', { color: '#2e222f' })).setOrigin(0.5)]);
        c.number = this.add.text(BUBBLE.size - 1, -BUBBLE.size + 1, '', uiStyle('small', { color: '#ffffff', backgroundColor: '#2e222f', padding: { x: 4, y: 0 } })).setOrigin(0.5);
        c.add(c.number);
        this.problemPictures.set(p.id, c);
      }
      const at = this.bubbleAt(p);
      const share = clamp((p.until - this.minute) / p.total, 0, 1);
      const helped = p.helper && p.helpWork !== undefined ? 1 - p.helpWork / ((def.minutes || 12) * 1.3) : 0;
      const minutes = p.chosen !== null ? def.options[p.chosen].minutes : def.minutes;
      const done = clamp(p.work !== null && minutes ? 1 - p.work / minutes : helped, 0, 1);
      const taken = p.helper || p.chosen !== null || p.work !== null || this.isOnTheWay(p);
      const urgent = !taken && share < 0.35;
      // (It beats when it's urgent.)
      c.setPosition(at.x, at.y).setScale((p === over ? 1.15 : 1) * (urgent ? 1 + 0.1 * Math.sin(this.time.now / 130) : 1) / this.viewZoom());
      const ring = (color, part) => c.ring.lineStyle(5, color).beginPath().arc(0, 0, BUBBLE.size, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part).strokePath();
      const place = this.placeInLine(p);   // 1, 2, 3: in this order
      c.number.setText(place ? '' + place : '').setVisible(place > 0);
      c.ring.clear();
      if (def.question) {
        // Under the box: a small bar with the time that's left.
        c.ring.fillStyle(0x2e222f).fillRect(-14, 14, 28, 6);
        c.ring.fillStyle(taken ? 0x91db69 : urgent ? 0xe83b3b : 0xf9c22b).fillRect(-13, 15, 26 * (taken ? done : share), 4);
        continue;
      }
      c.ring.fillStyle(0xffffff).fillTriangle(-7, BUBBLE.size - 3, 7, BUBBLE.size - 3, 0, BUBBLE.size + 9);   // points at the place
      c.ring.fillStyle(0xffffff).fillCircle(0, 0, BUBBLE.size);
      c.ring.lineStyle(5, taken ? 0x165a4c : 0x625565).strokeCircle(0, 0, BUBBLE.size);
      ring(taken ? 0x91db69 : urgent ? 0xe83b3b : 0xf9c22b, taken ? done : share);
    }
    this.showProblemTip(over);
  },

  // Where a bubble is, on the map: over the person or the tile, at any zoom.
  bubbleAt(p) {
    const on = this.carrierOf(p);
    const at = on && on.here ? on : { x: this.tileCenter(this.tileX(p.at)), y: this.tileCenter(this.tileY(p.at)) };
    const lower = PROBLEMS[p.kind].mark === 'paint' ? 36 : 0;   // (it doesn't hide what's on the wall)
    return { x: at.x, y: at.y - 10 + lower - (BUBBLE.size + 9) / this.viewZoom() };
  },
  // What lies there (or is on the wall) while nobody has dealt with it.
  drawMarks() {
    if (!this.problemMarks) {
      this.problemMarks = this.add.graphics().setDepth(2.5);
    }
    const g = this.problemMarks;
    g.clear();
    for (const p of this.problems.filter((o) => PROBLEMS[o.kind].mark)) {
      const x = this.tileX(p.at) * TILE_SIZE;
      const y = this.tileY(p.at) * TILE_SIZE;
      const mark = PROBLEMS[p.kind].mark;
      if (mark === 'paint') {
        // On the wall above it, in two colours.
        g.lineStyle(3, 0xf04f78).beginPath().moveTo(x + 1, y - 9).lineTo(x + 6, y - 21).lineTo(x + 11, y - 8).lineTo(x + 16, y - 20).lineTo(x + 20, y - 10).strokePath();
        g.lineStyle(3, 0x8ff8e2).strokeCircle(x + 26, y - 14, 5);
      } else {
        const wide = mark === 'flood' ? 2.6 : 1;
        g.fillStyle(0x4d9be6, 0.6).fillEllipse(x + 16, y + 18, 34 * wide, 22 * wide).fillEllipse(x + 6, y + 9, 18 * wide, 12 * wide).fillEllipse(x + 28, y + 26, 16 * wide, 11 * wide);
        if (mark === 'tray') {
          g.fillStyle(0xf79617).fillRect(x + 9, y + 12, 15, 10);
          g.fillStyle(0xffffff).fillCircle(x + 14, y + 17, 3);
          g.fillStyle(0x91db69).fillCircle(x + 20, y + 16, 2);
        }
      }
    }
  },
  // The problem whose bubble is under the mouse, or null.
  problemUnder(pointer) {
    const at = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const near = (p) => { const b = this.bubbleAt(p); return Math.hypot(b.x - at.x, b.y - at.y) * this.viewZoom(); };
    return this.problems.filter((p) => !p.dismissed && near(p) <= BUBBLE.size + 4).sort((a, b) => near(a) - near(b))[0] || null;
  },

  // The mouse is on a bubble: say what it is, and what a click does.
  showProblemTip(p) {
    if (!this.problemTip || !this.problemTip.scene) {
      this.problemTip = uiText(this, 0, 0, '', 'body', { plain: true, align: 'center', backgroundColor: '#2e222ff2', padding: { x: 9, y: 5 } }).setOrigin(0.5, 1).setDepth(9);
    }
    const show = !!p && !this.menuIsOpen();
    this.problemTip.setVisible(show);
    if (show !== !!this.problemHand) {
      this.problemHand = show;
      this.input.setDefaultCursor(show ? 'pointer' : 'default');
    }
    if (!show) {
      return;
    }
    const helper = p.helper ? this.personById(p.helper) : null;
    const place = this.placeInLine(p);
    const state = p.chosen !== null || p.work !== null ? 'You\'re dealing with it' : this.isOnTheWay(p) ? 'You\'re on the way'
      : place > 1 ? 'Number ' + place + ' in line. Click to do it next'
      : helper ? this.nameOf(helper) + ' takes care of it' : Math.max(1, Math.round(p.until - this.minute)) + ' minutes left. Click to send the principal';
    const at = this.bubbleAt(p);
    this.problemTip.setText(PROBLEMS[p.kind].label + '\n' + state).setScale(1 / this.viewZoom()).setPosition(at.x, at.y - (BUBBLE.size + 8) / this.viewZoom());
  },
});
const BUBBLE = { size: 17 };   // half its width, in view pixels

BOTTOM_BUTTONS.push({ label: 'Auto respond', key: 'R', keyOnly: true, action: (ui) => ui.school.setAuto(!ui.school.auto), show: (ui) => ui.school.phase !== 'planning' && !ui.school.tool });
// (With a tool in your hand, the same key turns it: see build.js.)
BOTTOM_BUTTONS.push({ label: 'Turn', key: 'R', keyOnly: true, action: (ui) => ui.school.turnTool(), show: (ui) => ui.school.canTurnTool() });
CONTROLS.splice(4, 0, ['Click an issue', 'Send the principal. Several go in line'], ['Right-click an issue', 'Address or ignore it']);
