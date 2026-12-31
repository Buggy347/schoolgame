// staff.js - part of the school game (index.html lists every file).
//  Teachers and other staff: who they are, and what they do all day. Hiring:
//  hiring.js. (Methods of the school scene.)
//
//  Someone on the staff is plain data: id, role (a key of ROLES), first, last,
//  main and second (subjects, for teachers), skill (0 to 100), management (0 to
//  100: a teacher's Classroom Management, or how well anyone else supervises), trait, salary, off, sick, rest (see absences.js),
//  since (year), mood, moodCauses, memories, place (what they're doing now).

// How well someone new keeps order. (Outside the classroom people differ more.)
function randomManagement(role) {
  return Math.round(clamp(role === 'teacher' ? bell(55, 16) : bell(55, 21), 8, 97));
}

Object.assign(SchoolScene.prototype, {

  startStaff() {
    this.staff = [];
  },

  // Someone who could be hired (not on the staff yet).
  makeApplicant(role, subject) {
    const skill = Math.round(clamp(bell(55, 14), 20, 95));
    const base = ROLES[role].salary;
    const person = {
      id: this.nextPersonId++,
      role: role,
      first: pick(FIRST_NAMES),
      last: pick(LAST_NAMES),
      main: null,
      second: null,
      skill: skill,
      trait: pick(Object.keys(STAFF_TRAITS)),
      salary: Math.round(base * (0.8 + skill / 275) / 500) * 500,
      since: this.year,
      mood: 65,
      moodCauses: [],
      memories: [],
      place: null,
      seat: null,
      goAt: 0,
    };
    if (role === 'teacher') {
      person.main = subject || pick(Object.keys(SUBJECTS));
      person.second = pick(SECOND_SUBJECTS[person.main]);
    }
    person.management = randomManagement(role);
    person.salary = Math.round(base * (0.8 + (skill * 0.8 + person.management * 0.2) / 275) / 500) * 500;
    return this.makeWalker(person, 'school', WALK_SPEED.staff, this.randomLook(STAFF_COLORS[role], true));
  },

  hasRole(role) {
    return this.staffAtWork(role).length > 0;
  },
  // Staff of a role who can do their job (some need a room of their own).
  staffAtWork(role) {
    const room = ROLES[role].room;
    if (room && this.roomsFor(room).length === 0) {
      return [];
    }
    return this.workers().filter((p) => p.role === role && !(p.off > 0) && !this.startsTomorrow(p));
  },
  // Hired today: they come tomorrow morning.
  startsTomorrow(p) {
    return this.phase === 'school' && !!p.starts && p.lastDay === this.day;
  },

  // ----- WHAT THEY DO ALL DAY -----

  updateStaff(ms) {
    const summer = this.phase === 'summer';
    if (this.phase !== 'school' && !summer) {
      return;
    }
    for (const p of this.workers()) {
      if (summer && p.role !== 'custodian') {
        continue;
      }
      if (summer && p.summerDay !== this.day) {   // (custodians clean the empty school)
        this.takeOff(p);
        Object.assign(p, { summerDay: this.day, off: 0, lastDay: 0, busy: null, rest: null, job: null, arriveAt: TIME.dayStart + 3 + Math.random() * 5, leaveAt: TIME.dayEnd - 15 });
      }
      if (p.off > 0) {   // sick, or a day off
        continue;
      }
      if (!p.here) {
        if (this.minute >= p.arriveAt && this.minute < TIME.leave && p.lastDay !== this.day) {
          p.lastDay = this.day;
          this.putOn(p, SCHOOL_PATH.left + p.id % 2, MAP_HEIGHT - 1);
          p.place = null;
        }
        continue;
      }
      if (p.busy) {   // dealing with a problem (see problems.js), or walking with a visitor
        if (!this.waitsForOther(p)) {
          this.walk(p, ms);
        }
        continue;
      }
      if (this.heldByProblem(p)) {   // someone wants to talk with them
        this.stayPut(p, ms);
        continue;
      }
      const wanted = this.staffPlace(p);
      if (wanted !== p.place || p.stuck || (p.lost && p.triedVersion !== this.mapVersion)) {
        p.stuck = false;
        p.place = wanted;
        this.sendStaff(p, wanted);
      }
      this.walk(p, ms);
      if (this.hasArrived(p)) {
        if (wanted === 'home') {
          if (p.tileY === MAP_HEIGHT - 1) {   // (no way out: they stay)
            this.leaveSeat(p);
            this.takeOff(p);
          } else if (!p.lost) {
            p.place = null;   // (someone stopped them on the way: go on)
          }
        } else if (p.role === 'custodian') {
          this.cleanUp(p, ms);   // see trash.js
        } else if (p.role === 'teacher') {
          this.wander(p);
        }
      }
    }
  },

  // During class a teacher walks around: to a free spot in their own room, or
  // back to the desk. They never leave the room.
  wander(p) {
    const period = this.periodNow();
    const lesson = period >= 0 ? this.lessonOfTeacher(p.id, period) : null;
    const room = lesson && this.rooms[lesson.room];
    if (!room || p.place !== 'room-' + room.id || this.minute < PERIODS[period].start || this.minute > PERIODS[period].end - 4) {
      p.wanderAt = 0;
      return;
    }
    if (!p.wanderAt) {
      p.wanderAt = this.minute + Math.random() * WANDER.most;
    }
    if (this.minute < p.wanderAt) {
      if (p.path.length === 0 && !p.seat) {
        p.facing = Math.PI;   // (standing: toward the class)
      }
      return;
    }
    p.wanderAt = this.minute + WANDER.least + Math.random() * (WANDER.most - WANDER.least);
    const free = room.tiles.filter((i) => !this.buildings[i]);
    const desk = chance(WANDER.desk) ? room.tiles.find((i) => this.buildings[i] === 'teacherdesk' && (!this.taken[i] || this.taken[i] === p.id)) : undefined;
    const goal = desk !== undefined ? desk : pick(free);
    const path = goal === undefined ? null : this.findPath(p.tileX, p.tileY, this.tileX(goal), this.tileY(goal));
    if (!path || path.some((t) => this.roomIdAt[this.tileIndex(t.x, t.y)] !== room.id)) {
      return;
    }
    this.leaveSeat(p);
    p.path = path;
    if (goal === desk) {
      p.seat = desk;
      this.taken[desk] = p.id;
    }
  },

  // Where someone should be now: 'room-12', 'home', 'hall', 'spot-345' (a tile) or 'job-345' (a custodian).
  staffPlace(p) {
    if (this.detentionOn() && this.detention.teacher === p.id) {
      return 'room-' + this.detention.room;
    }
    if (this.minute >= p.leaveAt) {
      return 'home';
    }
    const period = this.periodNow();
    const lesson = p.role === 'teacher' && period >= 0 ? this.lessonOfTeacher(p.id, period) : null;
    const talk = this.problemOf(p);
    if (talk && talk.room && !(lesson && this.rooms[lesson.room])) {
      return 'room-' + talk.room;   // they wait in the conference room (see visitors.js)
    }
    const rest = this.staffBreak(p);   // lunch, or the restroom (see absences.js)
    if (rest) {
      return rest;
    }
    if (p.role === 'teacher') {
      if (lesson && this.rooms[lesson.room]) {
        return 'room-' + lesson.room;
      }
      const lounge = this.roomsFor('staffroom')[0];
      return lounge ? 'room-' + lounge.id : p.place && p.place !== 'home' && !p.place.startsWith('break') ? p.place : 'hall';
    }
    if (p.role === 'custodian') {
      return this.custodianPlace(p);   // see trash.js
    }
    if (p.role === 'guard' && this.hasRole('guard')) {
      return this.guardPlace(p);   // see supervision.js
    }
    const rooms = this.roomsFor(ROLES[p.role].room || (p.role === 'cook' ? this.cookRoom(p) : 'staffroom'));
    return rooms.length > 0 ? 'room-' + rooms[p.id % rooms.length].id : 'hall';
  },

  // A cook makes lunch in the kitchen, and one of them hands it out in the cafeteria.
  cookRoom(p) {
    const serving = this.minute >= PERIODS[LUNCH_PERIODS[0]].start - 12 && this.minute < PERIODS[LUNCH_PERIODS[LUNCH_PERIODS.length - 1]].end;
    return (serving && this.staffAtWork('cook')[0] === p) || this.roomsFor('kitchen').length === 0 ? 'cafeteria' : 'kitchen';
  },

  sendStaff(p, place) {
    p.triedVersion = this.mapVersion;
    p.lost = false;
    this.leaveSeat(p);
    if (place === 'home') {
      p.lost = !this.walkToGate(p);
      return;
    }
    if (place.startsWith('break-')) {
      this.goOnBreak(p);
      return;
    }
    if (place.startsWith('job-')) {
      this.goToJob(p);
      return;
    }
    if (place.startsWith('spot-')) {
      const i = +place.slice(5);
      p.path = this.findPath(p.tileX, p.tileY, this.tileX(i), this.tileY(i)) || [];
      p.lost = p.path.length === 0;
      return;
    }
    if (place === 'hall') {
      this.walkToHall(p);
      return;
    }
    const room = this.rooms[place.slice(5)];
    if (!room) {
      return;
    }
    const kinds = p.role === 'cook' ? ['counter'] : ['teacherdesk', 'sofa', 'table', 'chair'];
    p.lost = !this.walkIntoRoom(p, room, room.tiles.filter((i) => kinds.includes(this.buildings[i]))
      .sort((a, b) => kinds.indexOf(this.buildings[a]) - kinds.indexOf(this.buildings[b])));
  },
});

// A teacher walks to another spot every least to most minutes; desk: the
// chance that it's back to the desk.
const WANDER = { least: 3, most: 9, desk: 0.35 };

NEW_GAME_STEPS.push('startStaff');
TIME_STEPS.push('updateStaff');

SAVED.push('staff');
