// students.js - part of the school game (index.html lists every file).
//  What students do all day: they come in, walk to each class, eat lunch, use
//  the toilets, and go home. The player never moves them. When something stops
//  them, a red "!" shows over their head, and the list on the left says what's
//  wrong. (Methods of the school scene.)

// What can stop a student, as the player reads it.
const STUDENT_PROBLEMS = {
  noRoom: 'have a class without a room',
  noWay: 'can\'t reach their room (a door is missing, or it\'s closed off)',
  noSeat: 'have no seat in class',
  noExit: 'can\'t get out (add a door)',
};
const ARRIVE = { spread: 18, grace: 4 };                 // minutes: the first to the last student; still on time
const LUNCH_RULES = { eat: 6, perCook: 80, turns: 3 };   // minutes at the table; meals one cook can make; how often each seat is used
const TOILET = { atLunch: 0.55, between: 0.07, minutes: 2, perStall: 15 };
const SICK_CHANCE = 0.025;

Object.assign(SchoolScene.prototype, {

  // The part of the day: 'before', 0 to 3 (go to that class), 'lunch', 'home'.
  slotNow() {
    const m = this.minute;
    if (m < TIME.arrive) return 'before';
    if (m < PERIODS[0].end) return 0;
    if (m < PERIODS[1].end) return 1;
    if (m < LUNCH.end) return 'lunch';
    if (m < PERIODS[2].end) return 2;
    if (m < PERIODS[3].end) return 3;
    return 'home';
  },
  // The class that's on, or the next one (-1 at lunch and after school).
  periodNow() {
    const slot = this.slotNow();
    return typeof slot === 'number' ? slot : slot === 'before' ? 0 : -1;
  },

  // Each morning: who comes, and when.
  studentsMorning() {
    this.taken = {};
    const nurse = this.hasRole('nurse') ? 0.5 : 1;
    for (const s of this.students) {
      this.takeOff(s);
      s.slot = 'before';
      s.seat = null;
      s.problem = null;
      s.errand = null;
      s.ate = null;
      s.needToilet = false;
      s.arrived = [null, null, null, null];   // the minute they reached each class
      s.leaving = false;
      const late = s.backgrounds.reduce((sum, b) => sum + (BACKGROUNDS[b].late || 0), 0);
      s.arriveAt = TIME.arrive + Math.random() * ARRIVE.spread + late * Math.random();
      s.absent = null;
      if (s.suspended > 0) {
        s.suspended--;
        s.absent = 'suspended';
      } else if (chance(SICK_CHANCE * nurse * this.traitFactor(s, 'absent'))) {
        s.absent = 'away';
      }
    }
    for (const p of this.staff) {
      this.takeOff(p);
      p.seat = null;
      p.busy = null;
      p.off = Math.max(0, (p.off || 0) - 1);
      p.lastDay = 0;
      const early = p.role === 'custodian' || p.role === 'cook';
      p.arriveAt = TIME.dayStart + 5 + Math.random() * (early ? 5 : 25);
      p.leaveAt = p.role === 'custodian' ? TIME.dayEnd - 15 : p.role === 'cook' ? LUNCH.end + 60 : TIME.leave + 10 + Math.random() * 25;
    }
  },

  // Every step: decide, walk.
  updateStudents(ms) {
    if (this.phase !== 'school') {
      return;
    }
    this.countCrowd();
    const slot = this.slotNow();
    for (const s of this.students) {
      if (!s.here) {
        if (typeof slot === 'number' && !s.absent && !s.leaving && this.minute >= s.arriveAt) {
          this.putOn(s, SCHOOL_PATH.left + s.id % 2, MAP_HEIGHT - 1);
          this.startSlot(s, slot);
        }
        continue;
      }
      if (s.inProblem) {
        this.walk(s, ms);   // in the middle of something (see problems.js)
        continue;
      }
      if (s.slot !== slot) {
        // Not everyone jumps up in the same second.
        if (s.nextSlot !== slot) {
          s.nextSlot = slot;
          s.goAt = this.minute + Math.random() * 2;
        } else if (this.minute >= s.goAt) {
          this.startSlot(s, slot);
        }
      } else if (s.stuck || (s.problem && s.triedVersion !== this.mapVersion)) {
        s.stuck = false;
        this.goToSlot(s);   // the way changed: look again
      }
      this.walk(s, ms);
      if (this.hasArrived(s)) {
        this.studentArrived(s);
      }
    }
  },

  // A new part of the day begins for this student.
  startSlot(s, slot) {
    if (s.slot === 'lunch' && s.ate === null) {
      this.finishMeal(s, !!s.eatUntil);   // time's up: half a meal still counts
    }
    s.slot = slot;
    s.nextSlot = slot;
    s.errand = null;
    if (slot === 'lunch') {
      s.needToilet = chance(TOILET.atLunch);
      s.eatUntil = null;
      s.ate = null;
    }
    // To the toilet first?
    if (typeof slot === 'number' && slot > 0 && slot !== 2 && chance(TOILET.between) && this.goToToilet(s)) {
      return;
    }
    this.goToSlot(s);
  },

  goToSlot(s) {
    this.leaveSeat(s);
    s.problem = null;
    s.errand = null;
    s.triedVersion = this.mapVersion;
    if (s.slot === 'home') {
      s.leaving = true;
      if (!this.walkToGate(s)) {
        s.problem = 'noExit';
      }
    } else if (s.slot === 'lunch') {
      this.goToLunch(s);
    } else if (typeof s.slot === 'number') {
      const lesson = this.lessonFor(s.group, s.slot);
      const room = lesson && this.rooms[lesson.room];
      if (!lesson || !this.roomFits(room, lesson.subject)) {
        s.problem = 'noRoom';
        this.walkToHall(s);
        return;
      }
      s.wantsRoom = room.id;
      if (!this.walkIntoRoom(s, room, room.seats)) {
        s.problem = 'noWay';
        this.walkToHall(s);
      } else if (!s.seat && ROOM_TYPES[room.use].seat !== 'floor') {
        s.problem = 'noSeat';
      }
    }
  },

  // They got where they were going.
  studentArrived(s) {
    if (s.errand === 'toilet') {
      if (s.errandUntil === null) {
        s.errandUntil = this.minute + TOILET.minutes;
        this.addDirt(this.roomAt(s.tileX, s.tileY), 1.2);
      } else if (this.minute >= s.errandUntil) {
        s.needToilet = false;
        this.goToSlot(s);
      }
      return;
    }
    if (s.slot === 'home') {
      if (s.tileY === MAP_HEIGHT - 1) {
        this.leaveSeat(s);
        this.takeOff(s);
      }
    } else if (s.slot === 'lunch') {
      this.lunchArrived(s);
    } else if (typeof s.slot === 'number' && s.arrived[s.slot] === null && s.problem !== 'noRoom' && s.problem !== 'noWay' &&
        this.roomIdAt[this.tileIndex(s.tileX, s.tileY)] === s.wantsRoom) {
      s.arrived[s.slot] = this.minute;
    }
  },

  // ----- LUNCH AND TOILETS -----

  mealsLeft() {
    return this.staffAtWork('cook').length * LUNCH_RULES.perCook - this.mealsToday;
  },

  goToLunch(s) {
    const rooms = this.roomsFor('cafeteria').filter((r) => this.canReachRoom(r));
    if (rooms.length === 0) {
      s.ate = false;
      s.noLunch = 'No cafeteria to go to';
      this.walkToHall(s);
      return;
    }
    // The cafeteria with the most free seats.
    const free = (r) => r.seats.filter((i) => !this.taken[i]).length;
    const room = rooms.sort((a, b) => free(b) - free(a))[0];
    if (!this.walkIntoRoom(s, room, room.seats)) {
      s.ate = false;
      this.walkToHall(s);
    }
  },

  lunchArrived(s) {
    if (s.ate !== null) {
      // Done eating: maybe to the toilet, then hang around.
      if (s.needToilet) {
        s.needToilet = false;
        this.goToToilet(s);
      }
      return;
    }
    if (s.seat) {
      if (!s.eatUntil) {
        s.eatUntil = this.minute + LUNCH_RULES.eat;
      } else if (this.minute >= s.eatUntil) {
        this.finishMeal(s, true);
        this.leaveSeat(s);
        this.walkToHall(s);
      }
    } else if (this.minute >= (s.lookAgain || 0)) {
      // Standing and waiting for a seat.
      s.lookAgain = this.minute + 1;
      const rooms = this.roomsFor('cafeteria');
      if (rooms.some((r) => r.seats.some((i) => !this.taken[i]))) {
        this.goToLunch(s);
      }
    }
  },

  finishMeal(s, eaten) {
    s.ate = eaten && this.mealsLeft() > 0;
    s.noLunch = s.ate ? null : !eaten ? 'No seat at lunch' : this.staffAtWork('cook').length === 0 ? 'No cook, no lunch' : 'The food ran out';
    this.mealsToday += s.ate ? 1 : 0;
    this.addDirt(this.roomAt(s.tileX, s.tileY), eaten ? 0.7 : 0);
  },

  // To the closest working toilets. False if there are none.
  goToToilet(s) {
    const rooms = this.roomsFor('toilets');
    if (rooms.length === 0) {
      s.noToilet = true;
      return false;
    }
    const map = this.distanceMap('toilets', () => rooms.flatMap((r) => r.tiles));
    const path = this.followMap(s.tileX, s.tileY, map);
    if (!path) {
      s.noToilet = true;
      return false;
    }
    const end = path[path.length - 1] || { x: s.tileX, y: s.tileY };
    const room = this.roomAt(end.x, end.y);
    this.leaveSeat(s);
    const stalls = room.tiles.filter((i) => this.buildings[i] === 'stall' && !this.taken[i]);
    if (stalls.length === 0) {
      s.waitedToilet = true;   // a line: they give up for now
      return false;
    }
    if (!this.walkIntoRoom(s, room, stalls)) {
      return false;
    }
    s.errand = 'toilet';
    s.errandUntil = null;
    return true;
  },

  // ----- WALKING SOMEWHERE (students and staff) -----

  leaveSeat(p) {
    if (p.seat !== null && p.seat !== undefined) {
      if (this.taken[p.seat] === p.id) {
        delete this.taken[p.seat];
      }
      p.seat = null;
    }
  },

  // Walk into a room and onto the first free one of these seats (or just
  // stand in the room). False if there's no way.
  walkIntoRoom(p, room, seats) {
    this.leaveSeat(p);
    const seat = seats.find((i) => !this.taken[i]);
    let path = [];
    let from = { x: p.tileX, y: p.tileY };
    if (this.roomIdAt[this.tileIndex(p.tileX, p.tileY)] !== room.id) {
      const map = this.distanceMap('room-' + room.id, () => room.tiles);
      path = this.followMap(p.tileX, p.tileY, map);
      if (!path) {
        return false;
      }
      from = path[path.length - 1] || from;
    }
    const goal = seat !== undefined ? seat : pick(room.tiles.filter((i) => !this.buildings[i]));
    if (goal === undefined) {
      return false;
    }
    const rest = this.findPath(from.x, from.y, this.tileX(goal), this.tileY(goal));
    if (!rest) {
      return false;
    }
    p.path = path.concat(rest);
    if (seat !== undefined) {
      p.seat = seat;
      this.taken[seat] = p.id;
    }
    return true;
  },

  walkToGate(p) {
    const x = SCHOOL_PATH.left + p.id % 2;
    const y = MAP_HEIGHT - 1;
    const map = this.distanceMap('gate-' + x, () => [this.tileIndex(x, y)]);
    const path = this.followMap(p.tileX, p.tileY, map);
    p.path = path || [];
    return !!path;
  },

  // Somewhere in the hallway (or by the school path if there's none).
  walkToHall(p) {
    const halls = Object.values(this.rooms).filter((r) => !r.use && !r.foreign && r.tiles.length > 12 && !this.isRoomClosed(r));
    for (let tries = 0; tries < 3; tries++) {
      const room = halls.length > 0 ? pick(halls) : null;
      const goal = room ? pick(room.tiles) : this.tileIndex(SCHOOL_PATH.left + p.id % 2, SCHOOL_PATH.top + p.id % 6);
      const path = this.findPath(p.tileX, p.tileY, this.tileX(goal), this.tileY(goal));
      if (path) {
        p.path = path;
        return;
      }
    }
  },

  // ----- WHAT THE PLAYER SEES -----

  showSign(p) {
    const wrong = !!p.problem;
    if (wrong && !p.sign) {
      p.sign = this.add.text(0, -26, '!', uiStyle('heading', { color: '#ffffff', backgroundColor: '#e83b3b', padding: { x: 6, y: 0 } }))
        .setOrigin(0.5, 0.5);
      p.picture.add(p.sign);
    }
    if (p.sign) {
      p.sign.setVisible(wrong);
    }
  },

  // What's wrong, one line for each problem.
  studentTrouble() {
    const lines = [];
    for (const [key, text] of Object.entries(STUDENT_PROBLEMS)) {
      const count = this.students.filter((s) => s.here && s.problem === key).length;
      if (count > 0) {
        lines.push(counted(count, 'student') + ' ' + text);
      }
    }
    return lines;
  },

  // What someone is doing, in words.
  doingText(p) {
    if (p.absent) {
      return p.absent === 'suspended' ? 'Suspended' : 'Absent today';
    }
    if (!p.here) {
      return this.phase === 'school' && this.minute < TIME.leave && this.minute < (p.arriveAt || 0) ? 'On the way to school' : 'At home';
    }
    if (p.inProblem || p.busy) {
      return 'Dealing with a problem';
    }
    const room = this.roomAt(p.tileX, p.tileY);
    const place = room ? this.roomName(room) : 'outside';
    if (p.role) {
      return (p.path.length > 0 ? 'Walking, ' : 'At work, ') + place;
    }
    if (p.errand === 'toilet') {
      return 'Going to the toilet';
    }
    if (p.slot === 'home') {
      return 'Going home';
    }
    if (p.slot === 'lunch') {
      return p.path.length > 0 ? 'Walking at lunch' : p.seat ? 'Eating lunch' : 'Lunch break, ' + place;
    }
    const lesson = this.lessonFor(p.group, p.slot);
    return (p.path.length > 0 ? 'Walking to ' : 'In ') + (lesson ? lesson.subject : 'class');
  },
});

TIME_STEPS.push('updateStudents');
