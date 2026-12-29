// staff.js - part of the school game (index.html lists every file).
//  Teachers and other staff: who they are, and what they do all day. Hiring:
//  hiring.js. (Methods of the school scene.)
//
//  Someone on the staff is plain data: id, role (a key of ROLES), first, last,
//  main and second (subjects, for teachers), skill (0 to 100), trait, salary,
//  since (year), mood, moodCauses, memories, place (what they're doing now).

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
    return this.staff.filter((p) => p.role === role && !(p.off > 0));
  },

  // ----- WHAT THEY DO ALL DAY -----

  updateStaff(ms) {
    if (this.phase !== 'school') {
      return;
    }
    for (const p of this.staff) {
      if (p.off > 0) {   // a day off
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
      if (p.busy) {   // dealing with a problem (see problems.js)
        this.walk(p, ms);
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
          this.leaveSeat(p);
          this.takeOff(p);
        } else if (p.role === 'custodian') {
          this.cleanRoom(p, ms);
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

  // Where someone should be now: 'room-12', 'home' or 'stay'.
  staffPlace(p) {
    if (this.minute >= p.leaveAt) {
      return 'home';
    }
    if (p.role === 'teacher') {
      const period = this.periodNow();
      const lesson = period >= 0 ? this.lessonOfTeacher(p.id, period) : null;
      if (lesson && this.rooms[lesson.room]) {
        return 'room-' + lesson.room;
      }
      const rest = this.roomsFor('staffroom')[0];
      return rest ? 'room-' + rest.id : p.place && p.place !== 'home' ? p.place : 'hall';
    }
    if (p.role === 'custodian') {
      return this.dirtiestRoom(p);
    }
    const uses = { cook: 'cafeteria', nurse: 'nurse', counselor: 'counseling', assistant: 'office', maintenance: 'staffroom' };
    const rooms = this.roomsFor(uses[p.role]);
    return rooms.length > 0 ? 'room-' + rooms[p.id % rooms.length].id : 'hall';
  },

  sendStaff(p, place) {
    p.triedVersion = this.mapVersion;
    p.lost = false;
    this.leaveSeat(p);
    if (place === 'home') {
      this.walkToGate(p);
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
    const kinds = p.role === 'cook' ? ['counter'] : p.role === 'custodian' && room.use !== 'custodian' ? [] : ['teacherdesk', 'sofa', 'table', 'chair'];
    this.walkIntoRoom(p, room, room.tiles.filter((i) => kinds.includes(this.buildings[i]))
      .sort((a, b) => kinds.indexOf(this.buildings[a]) - kinds.indexOf(this.buildings[b])));
  },

  // ----- CLEANING -----

  addDirt(room, amount) {
    if (room) {
      room.dirt = Math.min(100, room.dirt + amount * DIRT.scale / Math.sqrt(room.tiles.length / 40));
    }
  },

  // The room a custodian should clean: the one they're in until it's clean,
  // then the dirtiest that nobody has a class in or is cleaning.
  dirtiestRoom(p) {
    const now = p.place && p.place.startsWith('room-') ? this.rooms[p.place.slice(5)] : null;
    if (now && now.dirt > 3 && !this.isRoomClosed(now)) {
      return p.place;
    }
    const taken = this.staff.filter((o) => o !== p && o.role === 'custodian').map((o) => o.place);
    let best = null;
    for (const room of Object.values(this.rooms)) {
      if (room.dirt > 12 && !this.isRoomClosed(room) && !taken.includes('room-' + room.id) && (!best || room.dirt > best.dirt)) {
        best = room;
      }
    }
    // Nothing to clean: back to their own office.
    const office = this.roomsFor('custodian')[0];
    return best ? 'room-' + best.id : office ? 'room-' + office.id : p.place || 'hall';
  },

  cleanRoom(p, ms) {
    const room = p.place && this.rooms[p.place.slice(5)];
    if (room) {
      const speed = DIRT.cleaned * (0.6 + p.skill / 125) * ((STAFF_TRAITS[p.trait] || {}).speed || 1) * (this.roomsFor('custodian').length > 0 ? 1 : DIRT.noOffice);
      room.dirt = Math.max(0, room.dirt - speed * ms / TIME.msPerMinute);
    }
  },
});

// A teacher walks to another spot every least to most minutes; desk: the
// chance that it's back to the desk.
const WANDER = { least: 3, most: 9, desk: 0.35 };

// scale: how fast rooms get dirty; cleaned: dirt a custodian takes away in a minute.
// noOffice: without a custodian's office they only get this much done.
const DIRT = { scale: 1, cleaned: 2.2, noOffice: 0.5 };

NEW_GAME_STEPS.push('startStaff');
TIME_STEPS.push('updateStaff');

SAVED.push('staff');
