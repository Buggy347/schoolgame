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
        }
      }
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
    const kinds = p.role === 'cook' ? ['counter'] : p.role === 'custodian' ? [] : ['teacherdesk', 'sofa', 'table', 'chair'];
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
      if (room.dirt > 12 && !room.foreign && !this.isRoomClosed(room) && !taken.includes('room-' + room.id) && (!best || room.dirt > best.dirt)) {
        best = room;
      }
    }
    return best ? 'room-' + best.id : p.place || 'hall';
  },

  cleanRoom(p, ms) {
    const room = p.place && this.rooms[p.place.slice(5)];
    if (room) {
      const speed = DIRT.cleaned * (0.6 + p.skill / 125) * ((STAFF_TRAITS[p.trait] || {}).speed || 1);
      room.dirt = Math.max(0, room.dirt - speed * ms / TIME.msPerMinute);
    }
  },
});

// scale: how fast rooms get dirty; cleaned: dirt a custodian takes away in a minute.
const DIRT = { scale: 1, cleaned: 2.2 };

NEW_GAME_STEPS.push('startStaff');
TIME_STEPS.push('updateStaff');

SAVED.push('staff');
