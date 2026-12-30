// schedule.js - part of the school game (index.html lists every file).
//  The schedule, for the whole year. First the master schedule: which course
//  is taught in which period, by whom, in which room. The player makes it (in
//  PlusSchool: schedule-editor.js) or lets the game suggest it. Then "Assign
//  students" gives every student seven classes and a lunch. (Methods of the
//  school scene.)
//
//  this.lessons: [{ id, grade (9 to 12), subject, period (0 to 7),
//                   teacher (a staff id or null), room (a room id or null),
//                   team (which part of a big grade it's made for, or null),
//                   locked: true (placed by the player: a suggestion keeps it),
//                   movedFrom: the room it was in before construction }]
//  A student has: schedule: for each period a lesson's id, 'lunch' or null (nothing);
//                 picks: { lessons: [ids], lunch: a period or null } chosen by the player

// ----- MAKING A MASTER SCHEDULE -----

// Work out the best one. Pure: it only looks at what it's given, so it can be
// tested without the game.
//   teams:    [{ grade, team, size, subjects: [seven] }]: students who could have all
//             their classes together, so everyone can have a full day
//   teachers: [{ id, main, second, skill }]
//   rooms:    [{ id, use, seats, zone (the wing it's in: { grade, subject }, or nothing) }]
//   keep:     lessons that must stay as they are (what they lack is filled in)
// Returns { lessons, cost, gaps (lessons without a teacher or a room) }.
function planMaster(teams, teachers, rooms, keep = [], tries = SCHEDULE_RULES.tries) {
  // Which team each lesson that stays is for.
  const kept = teams.map(() => []);
  const extra = [];
  for (const l of keep) {
    const fits = teams.map((t, n) => n).filter((n) => teams[n].grade === l.grade && teams[n].subjects.includes(l.subject) &&
      !kept[n].some((o) => o.subject === l.subject || o.period === l.period) &&
      LUNCH_PERIODS.some((p) => p !== l.period && !kept[n].some((o) => o.period === p)));
    const own = fits.find((n) => teams[n].team === l.team);
    if (fits.length > 0) {
      kept[own === undefined ? fits[0] : own].push(l);
    } else {
      extra.push(l);
    }
  }
  const able = {};   // subject -> how many can teach it
  teachers.forEach((t) => [t.main, t.second].forEach((s) => { able[s] = (able[s] || 0) + 1; }));

  let best = null;
  for (let attempt = 0; attempt < tries; attempt++) {
    const busy = new Set();        // 'teacher-period' and 'room-period'
    const load = new Map();        // teacher -> classes a day
    const homeRoom = new Map();    // teacher -> { room: how often }
    const lunches = {};            // period -> how many teams eat then
    const take = (l, sign) => {
      if (l.teacher) {
        busy[sign > 0 ? 'add' : 'delete']('t' + l.teacher + '-' + l.period);
        load.set(l.teacher, (load.get(l.teacher) || 0) + sign);
        if (l.room) {
          const home = homeRoom.get(l.teacher) || {};
          home[l.room] = (home[l.room] || 0) + sign;
          homeRoom.set(l.teacher, home);
        }
      }
      if (l.room) {
        busy[sign > 0 ? 'add' : 'delete']('r' + l.room + '-' + l.period);
      }
    };
    // The best teacher and room for one class in one period, and what's
    // wrong with it as a cost (0 = perfect). (What it has already, it keeps.)
    const bestFor = (need, period, fixed) => {
      const subject = SUBJECTS[need.subject];
      let teacher = (fixed && fixed.teacher) || null;
      let teacherCost = teacher ? 0 : 500;
      for (const t of teacher ? [] : teachers) {
        const fits = t.main === need.subject ? 0 : t.second === need.subject ? 3 : -1;
        const classes = load.get(t.id) || 0;
        if (fits < 0 || classes >= SCHEDULE_RULES.mostLoad || busy.has('t' + t.id + '-' + period)) {
          continue;
        }
        // (Nobody likes to teach through every lunch period.)
        const lunch = LUNCH_PERIODS.includes(period) && LUNCH_PERIODS.every((p) => p === period || busy.has('t' + t.id + '-' + p));
        const cost = fits + (lunch ? SCHEDULE_RULES.noLunch : 0) + classes * 0.5 + (classes >= SCHEDULE_RULES.goodLoad ? 6 : 0) - t.skill / 200;
        if (cost < teacherCost) {
          teacherCost = cost;
          teacher = t.id;
        }
      }
      let room = (fixed && fixed.room) || null;
      let roomCost = room ? 0 : 300;
      for (const r of room ? [] : rooms) {
        const at = subject.rooms.indexOf(r.use);
        if (at < 0 || busy.has('r' + r.id + '-' + period)) {
          continue;
        }
        const home = teacher && homeRoom.get(teacher);
        const cost = at * 8 + Math.max(0, need.size - r.seats) * 5 + Math.max(0, r.seats - need.size) * 0.05 -
          (home && home[r.id] ? 1 : 0) - zoneLikes(r.zone, need);
        if (cost < roomCost) {
          roomCost = cost;
          room = r.id;
        }
      }
      return { teacher: teacher, room: room, cost: teacherCost + roomCost };
    };
    const place = (l, period, fixed) => {
      const b = bestFor(l, period, fixed);
      Object.assign(l, { period: period, teacher: b.teacher, room: b.room, cost: b.cost });
      take(l, 1);
    };

    const lessons = [];
    // What stays takes its place first, then what it lacks is filled in.
    const all = kept.flatMap((list, n) => list.map((l) => Object.assign({}, l, { team: teams[n].team, size: teams[n].size })))
      .concat(extra.map((l) => Object.assign({}, l, { team: null, size: 0 })));
    all.forEach((l) => take(l, 1));
    for (const l of all) {
      take(l, -1);
      place(l, l.period, l);
      l.stays = true;
      lessons.push(l);
    }
    for (const n of shuffled(teams.map((t, k) => k))) {
      const team = teams[n];
      const mine = lessons.filter((l) => l.stays && l.team === team.team && l.grade === team.grade);
      const used = new Set(mine.map((l) => l.period));
      const lunch = shuffled(LUNCH_PERIODS.filter((p) => !used.has(p))).sort((a, b) => (lunches[a] || 0) - (lunches[b] || 0))[0];
      lunches[lunch] = (lunches[lunch] || 0) + 1;
      const open = new Set(ALL_PERIODS.filter((p) => p !== lunch && !used.has(p)));
      // The subjects that few can teach choose their period first.
      const list = shuffled(team.subjects.filter((s) => !mine.some((l) => l.subject === s))).sort((a, b) => (able[a] || 0) - (able[b] || 0));
      const placed = [];
      for (const subject of list) {
        const l = { grade: team.grade, subject: subject, team: team.team, size: team.size };
        let choice = null;
        for (const period of shuffled([...open])) {
          const b = bestFor(l, period);
          if (!choice || b.cost < choice.cost) {
            choice = { cost: b.cost, period: period };
          }
        }
        open.delete(choice.period);
        place(l, choice.period);
        placed.push(l);
      }
      // Would two of them do better in each other's period?
      for (let pass = 0; pass < 3; pass++) {
        let better = false;
        for (const a of placed) {
          for (const b of placed) {
            if (a === b || (a.cost < 1 && b.cost < 1)) {
              continue;
            }
            const before = [a.period, a.teacher, a.room, a.cost, b.period, b.teacher, b.room, b.cost];
            take(a, -1);
            take(b, -1);
            place(a, before[4]);
            place(b, before[0]);
            if (a.cost + b.cost < before[3] + before[7] - 0.01) {
              better = true;
            } else {
              take(a, -1);
              take(b, -1);
              [a.period, a.teacher, a.room, a.cost, b.period, b.teacher, b.room, b.cost] = before;
              take(a, 1);
              take(b, 1);
            }
          }
        }
        if (!better) {
          break;
        }
      }
      lessons.push(...placed);
    }
    const cost = lessons.reduce((sum, l) => sum + l.cost, 0);
    if (!best || cost < best.cost) {
      best = { cost: cost, lessons: lessons, gaps: lessons.filter((l) => !l.teacher || !l.room).length };
    }
  }
  best.lessons.forEach((l) => { delete l.cost; delete l.size; delete l.stays; });
  return best;
}

// How much a class likes a room because of the wing it's in (see zones.js).
// Only a wish: the right kind of room and enough seats count for more.
function zoneLikes(zone, need) {
  if (!zone || (!zone.grade && !zone.subject)) {
    return 0;
  }
  return (!zone.grade || zone.grade === need.grade) && (!zone.subject || zone.subject === need.subject) ? SCHEDULE_RULES.zoneFits : -SCHEDULE_RULES.zoneOther;
}

function shuffled(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ----- GIVING STUDENTS THEIR CLASSES -----

// Pure as well.
//   students: [{ id, grade, team, likes ({ Art: 3 }), picks: { lessons: [ids], lunch } }]
//   lessons:  [{ id, grade, subject, period, team, seats }]
//   size:     the most students in a class
//   taken:    lesson id -> students it has already (when only some are assigned)
// Returns { schedules: { student id: [eight] }, missing: [{ id, subject }] }.
function assignStudents(students, lessons, size, taken = {}, tries = SCHEDULE_RULES.assignTries) {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  let best = null;
  for (let attempt = 0; attempt < tries && !(best && best.missing.length === 0); attempt++) {
    const count = Object.assign({}, taken);
    const lunches = {};
    const result = { schedules: {}, missing: [] };
    // What the player picked has its seat already.
    students.forEach((s) => s.picks.lessons.forEach((id) => { count[id] = (count[id] || 0) + 1; }));
    for (const s of shuffled(students)) {
      const found = placeStudent(s, lessons, byId, size, count, lunches);
      result.schedules[s.id] = found.schedule;
      found.missing.forEach((subject) => result.missing.push({ id: s.id, subject: subject }));
    }
    if (!best || result.missing.length < best.missing.length) {
      best = result;
    }
  }
  return best || { schedules: {}, missing: [] };
}

// The best day for one student: try the classes one subject at a time, and
// turn back when it can't get better than what was found.
function placeStudent(s, lessons, byId, size, count, lunches) {
  const picks = s.picks.lessons.map((id) => byId.get(id)).filter((l) => l);
  const mine = lessons.filter((l) => l.grade === s.grade && !picks.includes(l) && (count[l.id] || 0) < size);
  const cost = (l) => (count[l.id] || 0) / size + ((count[l.id] || 0) >= l.seats ? 4 : 0) + (l.team !== null && l.team !== s.team ? 0.8 : 0) +
    (SUBJECTS[l.subject].elective ? Math.max(0, 15 - (s.likes[l.subject] || 0)) * 0.03 : 0);
  const options = (list) => list.map((l) => ({ l: l, cost: cost(l) })).sort((a, b) => a.cost - b.cost);
  const steps = REQUIRED_SUBJECTS.filter((subject) => !picks.some((l) => l.subject === subject))
    .map((subject) => ({ subject: subject, list: options(mine.filter((l) => l.subject === subject)) }))
    .sort((a, b) => a.list.length - b.list.length);
  const electives = options(mine.filter((l) => SUBJECTS[l.subject].elective && !picks.some((p) => p.subject === l.subject)));
  for (let n = picks.filter((l) => SUBJECTS[l.subject].elective).length; n < ELECTIVES_EACH; n++) {
    steps.push({ subject: null, list: electives });
  }
  const lunchFor = (used) => {
    const free = LUNCH_PERIODS.filter((p) => !(used & (1 << p)));
    if (s.picks.lunch !== null && free.includes(s.picks.lunch)) {
      return s.picks.lunch;
    }
    return free.sort((a, b) => (lunches[a] || 0) - (lunches[b] || 0))[0];
  };
  let best = null;
  const chosen = [];
  const search = (n, used, total) => {
    if ((best && total >= best.total) || lunchFor(used) === undefined) {
      return;   // (without a lunch it's no good)
    }
    if (n === steps.length) {
      const lunch = lunchFor(used);
      const all = total + (lunches[lunch] || 0) * 0.01;
      if (!best || all < best.total) {
        best = { total: all, lunch: lunch, chosen: chosen.slice() };
      }
      return;
    }
    for (const o of steps[n].list) {
      if (!(used & (1 << o.l.period)) && !(steps[n].subject === null && chosen.some((c) => c && c.subject === o.l.subject))) {
        chosen.push(o.l);
        search(n + 1, used | (1 << o.l.period), total + o.cost);
        chosen.pop();
      }
    }
    chosen.push(null);
    search(n + 1, used, total + 100);   // (without this class)
    chosen.pop();
  };
  let used = s.picks.lunch !== null ? 1 << s.picks.lunch : 0;
  picks.forEach((l) => { used |= 1 << l.period; });
  if (s.picks.lunch !== null) {
    used &= ~(1 << s.picks.lunch);
    steps.forEach((step) => { step.list = step.list.filter((o) => o.l.period !== s.picks.lunch); });
  }
  search(0, used, 0);
  const schedule = ALL_PERIODS.map(() => null);
  picks.forEach((l) => { schedule[l.period] = l.id; });
  if (best) {
    best.chosen.filter((l) => l).forEach((l) => {
      schedule[l.period] = l.id;
      count[l.id] = (count[l.id] || 0) + 1;
    });
    schedule[best.lunch] = 'lunch';
    lunches[best.lunch] = (lunches[best.lunch] || 0) + 1;
  }
  return { schedule: schedule, missing: best ? steps.filter((step, n) => !best.chosen[n]).map((step) => step.subject || 'an elective') : steps.map((step) => step.subject || 'an elective') };
}

Object.assign(SchoolScene.prototype, {

  startSchedule() {
    this.lessons = [];
    this.nextLessonId = 1;
    this.classSize = SCHEDULE_RULES.classSize;
    this.assignOld = true;      // students have to be assigned (again)
    this.outlook = null;        // a suggestion that's not used (yet): who's lacking? (see hiring.js)
    this.roomsCheckedAt = -1;   // the mapVersion when the lessons' rooms were last checked
    this.scheduleChanged();
  },

  // Call this whenever lessons or students' schedules change.
  scheduleChanged() {
    this.rosters = null;
  },
  // Lesson id -> { lesson, students }, made again when it's needed.
  rosterMap() {
    if (!this.rosters) {
      this.rosters = new Map(this.lessons.map((l) => [l.id, { lesson: l, students: [] }]));
      for (const s of this.students) {
        for (const id of s.schedule || []) {
          const entry = this.rosters.get(id);
          if (entry) {
            entry.students.push(s);
          }
        }
      }
    }
    return this.rosters;
  },
  studentsIn(lesson) {
    const entry = this.rosterMap().get(lesson.id);
    return entry ? entry.students : [];
  },
  // A student's class in a period, or null (lunch, or nothing).
  lessonOf(student, period) {
    const entry = student.schedule && this.rosterMap().get(student.schedule[period]);
    return entry ? entry.lesson : null;
  },
  lessonsOf(student) {
    return ALL_PERIODS.map((p) => this.lessonOf(student, p)).filter((l) => l);
  },
  // The period a student has lunch in (-1: none).
  lunchOf(student) {
    return student.schedule ? student.schedule.indexOf('lunch') : -1;
  },
  // Is it lunch for some of the students now?
  lunchOn() {
    return LUNCH_PERIODS.includes(this.slotNow());
  },
  // (A substitute has the classes of who they stand in for.)
  lessonOfTeacher(id, period) {
    const sub = this.subs.find((p) => p.id === id);
    id = sub ? sub.subFor : id;
    return this.lessons.find((l) => l.teacher === id && l.period === period) || null;
  },
  lessonsIn(roomId) {
    return this.lessons.filter((l) => l.room === roomId).sort((a, b) => a.period - b.period);
  },

  // ----- THE MASTER SCHEDULE -----

  // The electives there's a room and a teacher for.
  offeredElectives() {
    return Object.keys(SUBJECTS).filter((key) => SUBJECTS[key].elective &&
      SUBJECTS[key].rooms.some((use) => this.roomsFor(use).length > 0) &&
      this.staff.some((t) => t.role === 'teacher' && (t.main === key || t.second === key)));
  },

  // Every grade in groups of at most classSize students, who could have all
  // their classes together. keep: lessons that stay, so their electives do.
  scheduleTeams(keep) {
    const offered = this.offeredElectives();
    const list = offered.length >= ELECTIVES_EACH ? offered : [...new Set(offered.concat(SCHEDULE_RULES.firstElectives))];
    const given = {};
    const teams = [];
    for (const grade of GRADE_LEVELS) {
      const students = this.students.filter((s) => s.grade === grade).length;
      const count = Math.ceil(students / this.classSize);
      const stay = keep.filter((l) => l.grade === grade && SUBJECTS[l.subject].elective).map((l) => l.subject);
      for (let n = 0; n < count; n++) {
        const own = [];
        while (own.length < ELECTIVES_EACH) {
          // First those that are there, then fun ones, and what's been given out least.
          const at = stay.findIndex((e) => !own.includes(e));
          const next = at >= 0 ? stay.splice(at, 1)[0] : shuffled(list.filter((e) => !own.includes(e)))
            .sort((a, b) => (given[a] || 0) - (SUBJECTS[a].fun || 0) - (given[b] || 0) + (SUBJECTS[b].fun || 0))[0];
          own.push(next);
          given[next] = (given[next] || 0) + 1;
        }
        teams.push({ grade: grade, team: n, size: Math.ceil(students / count), subjects: REQUIRED_SUBJECTS.concat(own) });
      }
    }
    return teams;
  },

  // The best master schedule with the rooms and teachers there are now. It
  // keeps what the player placed, and as much of the rest as it can.
  makeMaster() {
    const teachers = this.staff.filter((t) => t.role === 'teacher');
    const rooms = Object.values(this.rooms).filter((r) => r.works && ROOM_TYPES[r.use].teaching && !this.isRoomClosed(r) && this.canReachRoom(r))
      .map((r) => ({ id: r.id, use: r.use, seats: r.seats.length, zone: this.zoneOfRoom(r) }));
    const seen = new Set();
    const asTheyAre = this.lessons.map((l) => {
      const can = teachers.some((t) => t.id === l.teacher && (t.main === l.subject || t.second === l.subject));
      const fits = rooms.some((r) => r.id === l.room && SUBJECTS[l.subject].rooms.includes(r.use));
      const free = (key, id) => id && !seen.has(key + id + '-' + l.period) && seen.add(key + id + '-' + l.period);
      return Object.assign({}, l, { teacher: can && free('t', l.teacher) ? l.teacher : null, room: fits && free('r', l.room) ? l.room : null });
    });
    const plan = (keep) => {
      const teams = this.scheduleTeams(keep);
      const made = planMaster(teams, teachers, rooms, keep);
      // (Too many of a course, and not the player's: gone.)
      made.lessons = made.lessons.filter((l) => l.team !== null || l.locked);
      return made;
    };
    const fresh = plan(asTheyAre.filter((l) => l.locked));
    const same = asTheyAre.some((l) => !l.locked) ? plan(asTheyAre) : null;
    return same && same.gaps <= fresh.gaps ? same : fresh;
  },
  suggestMaster() {
    let lessons = this.makeMaster().lessons;
    // (The vacant jobs come from a suggestion too, see expectedLessons. If that
    // one had fewer gaps, it's used: whoever hired for it has all they need.)
    const gaps = (list) => list.filter((l) => !l.teacher || !l.room).length;
    if (this.phase !== 'school' && !this.scheduleOld && this.outlook && gaps(lessons) > gaps(this.outlook.lessons)) {
      lessons = this.expectedLessons();
    }
    this.lessons = lessons.map((l) => Object.assign({ locked: false, movedFrom: null }, l, { id: l.id || this.nextLessonId++ }));
    this.scheduleOld = true;
    this.assignOld = true;
    this.roomsCheckedAt = -1;
    this.scheduleChanged();
  },
  // (During the year too: everyone has an empty day until there's a new one.)
  clearMaster() {
    this.lessons = [];
    this.students.forEach((s) => { s.schedule = null; s.picks = null; });
    this.assignOld = true;
    this.scheduleOld = true;
    this.scheduleChanged();
  },

  // ----- ASSIGN STUDENTS -----

  // Give everyone their classes (or only some: then the others keep theirs).
  // Returns what's missing: [{ id (a student), subject }].
  assignAll(only) {
    this.scheduleChanged();
    const ids = new Map(this.lessons.map((l) => [l.id, l]));
    const inGrade = {};
    const wanted = this.students.map((s) => {
      const n = inGrade[s.grade] = (inGrade[s.grade] || 0) + 1;
      const teams = Math.max(1, Math.ceil(this.students.filter((o) => o.grade === s.grade).length / this.classSize));
      // The player's picks stay, if they still can.
      const periods = new Set();
      const picks = { lessons: ((s.picks && s.picks.lessons) || []).filter((id) => {
        const l = ids.get(id);
        return l && l.grade === s.grade && !periods.has(l.period) && periods.add(l.period);
      }), lunch: s.picks && s.picks.lunch !== null && !periods.has(s.picks.lunch) ? s.picks.lunch : null };
      s.picks = picks.lessons.length > 0 || picks.lunch !== null ? picks : null;
      return { id: s.id, grade: s.grade, team: (n - 1) % teams, likes: s.talents, picks: picks };
    });
    const some = only ? wanted.filter((s) => only.some((o) => o.id === s.id)) : wanted;
    const taken = {};
    if (only) {
      this.students.filter((s) => !only.includes(s)).forEach((s) => (s.schedule || []).forEach((id) => { if (ids.has(id)) taken[id] = (taken[id] || 0) + 1; }));
    }
    const lessons = this.lessons.map((l) => ({ id: l.id, grade: l.grade, subject: l.subject, period: l.period, team: l.team === undefined ? null : l.team,
      seats: this.rooms[l.room] ? this.rooms[l.room].seats.length : 0 }));
    const result = assignStudents(some, lessons, this.classSize, taken);
    for (const s of this.students) {
      if (result.schedules[s.id]) {
        s.schedule = result.schedules[s.id];
      }
    }
    this.scheduleChanged();
    if (!only) {
      this.assignOld = false;
    }
    return result.missing;
  },

  // Everything at once: suggest, then assign.
  autoSchedule() {
    this.suggestMaster();
    this.assignAll();
  },

  // What's missing in the students' days: [{ grade, subject, students }].
  // (subject: 'an elective', 'lunch' too.)
  missingClasses() {
    const found = {};
    const add = (s, subject) => {
      const key = s.grade + subject;
      found[key] = found[key] || { grade: s.grade, subject: subject, students: [] };
      found[key].students.push(s);
    };
    for (const s of this.students) {
      const has = this.lessonsOf(s).map((l) => l.subject);
      REQUIRED_SUBJECTS.filter((subject) => !has.includes(subject)).forEach((subject) => add(s, subject));
      if (has.filter((subject) => SUBJECTS[subject].elective).length < ELECTIVES_EACH) {
        add(s, 'an elective');
      }
      if (this.lunchOf(s) < 0) {
        add(s, 'lunch');
      }
    }
    return Object.values(found).sort((a, b) => b.students.length - a.students.length);
  },
  // How many students have a full day.
  fullSchedules() {
    const lacking = new Set(this.missingClasses().flatMap((m) => m.students.map((s) => s.id)));
    return this.students.length - lacking.size;
  },

  // ----- ROOMS THAT CHANGE -----

  // Can this class be taught in this room now?
  roomFits(room, subject) {
    return !!room && room.works && !this.isRoomClosed(room) && SUBJECTS[subject].rooms.includes(room.use);
  },

  // Rooms changed (closed, furnished, torn down): classes that lost theirs
  // move to a free room, and go back when the old one is ready again.
  // Returns { moved, homeless }: lists of lessons.
  repairRooms() {
    const moved = [];
    const homeless = [];
    this.roomsCheckedAt = this.mapVersion;
    const free = (room, l) => !this.lessons.some((o) => o !== l && o.period === l.period && o.room === room.id);
    for (const l of this.lessons) {
      if (l.movedFrom) {
        const old = this.rooms[l.movedFrom];
        if (this.roomFits(old, l.subject) && free(old, l)) {
          l.room = l.movedFrom;
          l.movedFrom = null;
        } else if (!old) {
          l.movedFrom = null;
        }
      }
      if (this.roomFits(this.rooms[l.room], l.subject)) {
        continue;
      }
      const size = this.studentsIn(l).length;
      const options = Object.values(this.rooms).filter((r) => this.roomFits(r, l.subject) && free(r, l) && this.canReachRoom(r))
        .sort((a, b) => Math.max(0, size - a.seats.length) - Math.max(0, size - b.seats.length) ||
          SUBJECTS[l.subject].rooms.indexOf(a.use) - SUBJECTS[l.subject].rooms.indexOf(b.use));
      l.movedFrom = l.movedFrom || l.room;
      l.room = options.length > 0 ? options[0].id : null;
      (l.room ? moved : homeless).push(l);
    }
    return { moved: moved, homeless: homeless };
  },

  // What's wrong with the schedule, as texts.
  scheduleProblems() {
    const texts = [];
    if (this.lessons.length === 0) {
      return ['There is no master schedule yet'];
    }
    const noTeacher = this.lessons.filter((l) => !l.teacher);
    const noRoom = this.lessons.filter((l) => !this.roomFits(this.rooms[l.room], l.subject));
    if (noTeacher.length > 0) {
      const subjects = [...new Set(noTeacher.map((l) => l.subject))];
      texts.push(counted(noTeacher.length, 'class', 'classes') + ' without a teacher (' + subjects.join(', ') + ')');
    }
    if (noRoom.length > 0) {
      texts.push(counted(noRoom.length, 'class', 'classes') + ' without a room');
    }
    const crowded = this.lessons.filter((l) => this.rooms[l.room] && this.rooms[l.room].seats.length < this.studentsIn(l).length);
    if (crowded.length > 0) {
      texts.push(counted(crowded.length, 'class', 'classes') + ' with too few seats');
    }
    const missing = this.missingClasses();
    if (missing.length === GRADE_LEVELS.length * (CLASSES_EACH) || this.students.every((s) => !s.schedule)) {
      texts.push('The students aren\'t assigned to classes yet');
    } else {
      missing.slice(0, 6).forEach((m) => texts.push(missingText(m)));
      if (missing.length > 6) {
        texts.push('...and ' + (missing.length - 6) + ' more');
      }
    }
    return texts;
  },
});

// "4 juniors have no Math"
function missingText(m) {
  const n = m.students.length;
  const names = GRADE_NAMES[m.grade];
  return n + ' ' + (n === 1 ? names.one : names.many).toLowerCase() + (n === 1 ? ' has' : ' have') + (m.subject === 'an elective' ? ' too few electives' : ' no ' + m.subject);
}

NEW_GAME_STEPS.push('startSchedule');

SAVED.push('lessons', 'nextLessonId', 'classSize', 'assignOld');
