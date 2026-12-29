// schedule.js - part of the school game (index.html lists every file).
//  The schedule: which class ("9A") has which subject, with which teacher, in
//  which room, in which of the five periods. Students of one class stay
//  together all day: four lessons, and lunch in the period that's left. (Methods
//  of the school scene.)
//
//  this.groups:  [{ name: '9A', grade: 9, electives: ['Spanish', 'Drama'] }]
//  this.lessons: [{ id, half (0 or 1: the semester), group, period (0 to 4), subject,
//                   teacher (a staff id or null), room (a room id or null),
//                   locked: true (set by the player: automatic planning keeps it),
//                   movedFrom: the room it was in before construction }]

// Work out the best schedule for one semester. Pure: it only looks at what
// it's given, so it can be tested without the game.
//   needs:    [{ group, grade, subject, size }] (four for each group)
//   teachers: [{ id, main, second, skill }]
//   rooms:    [{ id, use, seats, zone (the wing it's in: { grade, subject }, or nothing) }]
//   locked:   lessons that must stay as they are
function planLessons(needs, teachers, rooms, locked = [], tries = SCHEDULE_RULES.tries) {
  const byGroup = new Map();
  for (const need of needs) {
    if (!byGroup.has(need.group)) {
      byGroup.set(need.group, []);
    }
    byGroup.get(need.group).push(need);
  }
  // For each lunch period: every order of the four periods that are left.
  const orders = {};
  LUNCH_PERIODS.forEach((lunch) => { orders[lunch] = permutations(ALL_PERIODS.filter((p) => p !== lunch)); });
  let best = null;

  for (let attempt = 0; attempt < tries; attempt++) {
    const busyTeacher = new Set();   // 'teacher-period'
    const busyRoom = new Set();
    const load = new Map();          // teacher -> classes a day
    const homeRoom = new Map();      // teacher -> the room they had last
    const lessons = [];
    const lunches = {};              // period -> how many classes eat then
    let total = 0;
    const take = (lesson) => {
      lessons.push(lesson);
      if (lesson.teacher) {
        busyTeacher.add(lesson.teacher + '-' + lesson.period);
        load.set(lesson.teacher, (load.get(lesson.teacher) || 0) + 1);
        homeRoom.set(lesson.teacher, lesson.room);
      }
      if (lesson.room) {
        busyRoom.add(lesson.room + '-' + lesson.period);
      }
    };
    locked.forEach((l) => take(Object.assign({}, l)));

    // The best teacher and room for one class in one period, and what's
    // wrong with it as a cost (0 = perfect).
    const bestFor = (need, period, extraLoad) => {
      const subject = SUBJECTS[need.subject];
      let teacher = null;
      let teacherCost = 500;
      for (const t of teachers) {
        const fits = t.main === need.subject ? 0 : t.second === need.subject ? 3 : -1;
        if (fits < 0 || busyTeacher.has(t.id + '-' + period)) {
          continue;
        }
        const classes = (load.get(t.id) || 0) + (extraLoad.get(t.id) || 0);
        if (classes >= SCHEDULE_RULES.mostLoad) {
          continue;
        }
        const cost = fits + classes * 0.6 + (classes >= SCHEDULE_RULES.goodLoad ? 6 : 0) - t.skill / 200;
        if (cost < teacherCost) {
          teacherCost = cost;
          teacher = t.id;
        }
      }
      let room = null;
      let roomCost = 300;
      for (const r of rooms) {
        const at = subject.rooms.indexOf(r.use);
        if (at < 0 || busyRoom.has(r.id + '-' + period)) {
          continue;
        }
        const cost = at * 8 + Math.max(0, need.size - r.seats) * 5 + Math.max(0, r.seats - need.size) * 0.05 -
          (teacher && homeRoom.get(teacher) === r.id ? 1 : 0) - zoneLikes(r.zone, need);
        if (cost < roomCost) {
          roomCost = cost;
          room = r.id;
        }
      }
      return { teacher: teacher, room: room, cost: teacherCost + roomCost };
    };

    for (const group of shuffled([...byGroup.keys()])) {
      const fixed = locked.filter((l) => l.group === group);
      const list = byGroup.get(group).filter((n) => !fixed.some((l) => l.subject === n.subject));
      // Lunch: the period (out of those that are free) with the fewest classes eating.
      const open = LUNCH_PERIODS.filter((p) => !fixed.some((l) => l.period === p));
      const lunch = shuffled(open.length > 0 ? open : LUNCH_PERIODS).sort((a, b) => (lunches[a] || 0) - (lunches[b] || 0))[0];
      lunches[lunch] = (lunches[lunch] || 0) + 1;
      const periods = ALL_PERIODS.filter((p) => p !== lunch && !fixed.some((l) => l.period === p));
      let bestOrder = null;
      for (const order of orders[lunch]) {
        const spots = order.filter((p) => periods.includes(p)).slice(0, list.length);
        const extraLoad = new Map();
        let cost = 0;
        const chosen = spots.map((period, n) => {
          const b = bestFor(list[n], period, extraLoad);
          cost += b.cost;
          if (b.teacher) {
            extraLoad.set(b.teacher, (extraLoad.get(b.teacher) || 0) + 1);
          }
          return { group: group, subject: list[n].subject, period: period, teacher: b.teacher, room: b.room };
        });
        if (!bestOrder || cost < bestOrder.cost) {
          bestOrder = { cost: cost, chosen: chosen };
        }
      }
      if (bestOrder) {
        total += bestOrder.cost;
        bestOrder.chosen.forEach(take);
      }
    }
    if (!best || total < best.total) {
      best = { total: total, lessons: lessons };
    }
  }
  return best ? best.lessons : [];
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

function permutations(list) {
  if (list.length <= 1) {
    return [list];
  }
  return list.flatMap((x, i) => permutations(list.filter((_, j) => j !== i)).map((rest) => [x, ...rest]));
}

Object.assign(SchoolScene.prototype, {

  startSchedule() {
    this.groups = [];
    this.lessons = [];
    this.nextLessonId = 1;
    this.classSize = SCHEDULE_RULES.classSize;
    this.roomsCheckedAt = -1;   // the mapVersion when the lessons' rooms were last checked
  },

  // Split every grade into classes of at most classSize students. Students
  // stay in the class they had when they can.
  makeGroups() {
    const groups = [];
    for (const grade of [9, 10, 11, 12]) {
      const students = this.students.filter((s) => s.grade === grade);
      const count = Math.ceil(students.length / this.classSize);
      for (let n = 0; n < count; n++) {
        const name = grade + String.fromCharCode(65 + n);
        const old = this.groups.find((g) => g.name === name);
        groups.push({ name: name, grade: grade, electives: old ? old.electives : [] });
      }
      students.sort((a, b) => (a.group.slice(-1) < b.group.slice(-1) ? -1 : a.group.slice(-1) > b.group.slice(-1) ? 1 : a.id - b.id));
      students.forEach((s, i) => { s.group = grade + String.fromCharCode(65 + Math.floor(i * count / students.length)); });
    }
    this.groups = groups;
  },

  groupStudents(name) {
    return this.students.filter((s) => s.group === name);
  },

  // The electives there's a room and a teacher for.
  offeredElectives() {
    return Object.keys(SUBJECTS).filter((key) => SUBJECTS[key].elective &&
      SUBJECTS[key].rooms.some((use) => this.roomsFor(use).length > 0) &&
      this.staff.some((t) => t.role === 'teacher' && (t.main === key || t.second === key)));
  },

  // Which subjects a class has in one semester.
  subjectsFor(group, half) {
    const set = (half + group.grade) % 2;
    return Object.keys(SUBJECTS).filter((s) => !SUBJECTS[s].elective && SUBJECTS[s].set === set).concat(group.electives[set]);
  },

  // Plan everything again, but keep what the player locked.
  autoSchedule(onlyHalves = [0, 1]) {
    this.makeGroups();
    const offered = this.offeredElectives();
    // Fun ones first; every class gets the pair that's been given out least.
    const given = {};
    for (const group of this.groups) {
      const kept = group.electives.filter((e) => group.keepElectives || offered.includes(e));
      if (kept.length < 2) {
        const order = shuffled(offered.length >= 2 ? offered : ['Spanish', 'Drama'])
          .sort((a, b) => (given[a] || 0) - (SUBJECTS[a].fun || 0) - (given[b] || 0) + (SUBJECTS[b].fun || 0));
        group.electives = [...kept, ...order.filter((e) => !kept.includes(e))].slice(0, 2);
      }
      group.electives.forEach((e) => { given[e] = (given[e] || 0) + 1; });
    }
    const teachers = this.staff.filter((t) => t.role === 'teacher');
    const rooms = Object.values(this.rooms).filter((r) => r.works && ROOM_TYPES[r.use].teaching && !this.isRoomClosed(r) && this.canReachRoom(r))
      .map((r) => ({ id: r.id, use: r.use, seats: r.seats.length, zone: this.zoneOfRoom(r) }));
    for (const half of onlyHalves) {
      const needs = this.groups.flatMap((g) => this.subjectsFor(g, half).map((subject) => ({
        group: g.name, grade: g.grade, subject: subject, size: this.groupStudents(g.name).length,
      })));
      const locked = this.lessons.filter((l) => l.half === half && l.locked &&
        needs.some((n) => n.group === l.group && n.subject === l.subject) && (!l.teacher || teachers.some((t) => t.id === l.teacher)));
      const planned = planLessons(needs, teachers, rooms, locked);
      this.lessons = this.lessons.filter((l) => l.half !== half);
      for (const l of planned) {
        this.lessons.push(Object.assign({ id: this.nextLessonId++, half: half, locked: false, movedFrom: null }, l, { half: half }));
      }
    }
    this.roomsCheckedAt = -1;
  },

  lessonFor(group, period, half = this.half()) {
    return this.lessons.find((l) => l.group === group && l.period === period && l.half === half) || null;
  },
  // The period a class has lunch in: the one without a lesson.
  lunchOf(group, half = this.half()) {
    return LUNCH_PERIODS.find((p) => !this.lessonFor(group, p, half));
  },
  // Is it lunch for some of the students now?
  lunchOn() {
    const slot = this.slotNow();
    return LUNCH_PERIODS.includes(slot) && this.groups.some((g) => !this.lessonFor(g.name, slot));
  },
  lessonOfTeacher(id, period, half = this.half()) {
    return this.lessons.find((l) => l.teacher === id && l.period === period && l.half === half) || null;
  },
  lessonsIn(roomId, half = this.half()) {
    return this.lessons.filter((l) => l.room === roomId && l.half === half).sort((a, b) => a.period - b.period);
  },

  // Can this class be taught in this room now?
  roomFits(room, subject) {
    return !!room && room.works && !this.isRoomClosed(room) && SUBJECTS[subject].rooms.includes(room.use);
  },

  // Rooms changed (closed, furnished, torn down): classes that lost theirs
  // move to a free room, and go back when the old one is ready again.
  // Returns { moved, homeless }: lists of lessons of the current semester.
  repairRooms() {
    const moved = [];
    const homeless = [];
    this.roomsCheckedAt = this.mapVersion;
    const free = (room, l) => !this.lessons.some((o) => o !== l && o.half === l.half && o.period === l.period && o.room === room.id);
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
      const size = this.groupStudents(l.group).length;
      const options = Object.values(this.rooms).filter((r) => this.roomFits(r, l.subject) && free(r, l) && this.canReachRoom(r))
        .sort((a, b) => Math.max(0, size - a.seats.length) - Math.max(0, size - b.seats.length) ||
          SUBJECTS[l.subject].rooms.indexOf(a.use) - SUBJECTS[l.subject].rooms.indexOf(b.use));
      l.movedFrom = l.movedFrom || l.room;
      l.room = options.length > 0 ? options[0].id : null;
      if (l.half === this.half()) {
        (l.room ? moved : homeless).push(l);
      }
    }
    return { moved: moved, homeless: homeless };
  },

  // What's wrong with the schedule, as texts.
  scheduleProblems() {
    const texts = [];
    const now = this.lessons.filter((l) => l.half === (this.phase === 'school' ? this.half() : 0));
    const noTeacher = now.filter((l) => !l.teacher);
    const noRoom = now.filter((l) => !this.roomFits(this.rooms[l.room], l.subject));
    if (noTeacher.length > 0) {
      const subjects = [...new Set(noTeacher.map((l) => l.subject))];
      texts.push(counted(noTeacher.length, 'class', 'classes') + ' without a teacher (' + subjects.join(', ') + ')');
    }
    if (noRoom.length > 0) {
      texts.push(counted(noRoom.length, 'class', 'classes') + ' without a room');
    }
    const crowded = now.filter((l) => this.rooms[l.room] && this.rooms[l.room].seats.length < this.groupStudents(l.group).length);
    if (crowded.length > 0) {
      texts.push(counted(crowded.length, 'class', 'classes') + ' with too few seats');
    }
    return texts;
  },
});

NEW_GAME_STEPS.push('startSchedule');

SAVED.push('groups', 'lessons', 'nextLessonId', 'classSize');
