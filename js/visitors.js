// visitors.js - part of the school game (index.html lists every file).
//  Parents and reporters who come to talk to the principal: they walk in, wait
//  in an office, and leave when it's over. Also parents who pick up a student
//  (see absences.js). (Methods of the school scene.)
//
//  this.visitors: people like any other, with: visitor (a key of VISITORS),
//    problem (the id of the issue they came with) or
//    student (the id of who they pick up), leaving

const VISITORS = {
  parent: { shirt: 0x905ea9 },
  reporter: { shirt: 0xa2a947 },
  pickup: { shirt: 0x4d65b4 },
};
// Talks in the conference room: good effects times "better", bad ones times "worse".
const CONFERENCE = { better: 1.4, worse: 0.6 };

Object.assign(SchoolScene.prototype, {

  startVisitors() {
    this.visitors = [];
  },
  visitorsMorning() {
    (this.visitors || []).forEach((v) => this.dropPicture(v));
    this.visitors = [];
  },

  // Somebody at the gate. (child: a parent has their last name.)
  newVisitor(kind, child, about) {
    const v = this.makeWalker(Object.assign({ id: this.nextPersonId++, first: pick(FIRST_NAMES), last: child ? child.last : pick(LAST_NAMES), visitor: kind, leaving: false, seat: null }, about),
      'school', WALK_SPEED.staff, this.randomLook(VISITORS[kind].shirt, true));
    this.visitors.push(v);
    this.putOn(v, SCHOOL_PATH.left + v.id % 2, MAP_HEIGHT - 1);
    return v;
  },
  // A parent comes for this student. Returns their id.
  callPickup(s) {
    const v = this.newVisitor('pickup', s, { student: s.id });
    const room = this.roomAt(s.tileX, s.tileY);
    if (!room || !this.walkIntoRoom(v, room, [])) {
      this.walkToHall(v);
    }
    return v.id;
  },

  // Somebody comes in with an issue. Returns their id.
  callVisitor(kind, problem) {
    const v = this.newVisitor(kind, kind === 'parent' && this.personById(problem.students[0]), { problem: problem.id });
    const room = this.rooms[problem.room] || this.roomsFor('mainoffice')[0] || this.roomsFor('office')[0];
    const chairs = room ? room.tiles.filter((i) => ['chair', 'table', 'sofa'].includes(this.buildings[i])) : [];
    if (!room || !this.walkIntoRoom(v, room, chairs)) {
      this.walkToHall(v);
    }
    return v.id;
  },

  updateVisitors(ms) {
    for (const v of this.visitors.slice()) {
      const child = v.student && this.students.find((s) => s.id === v.student);
      const waits = v.student ? child && child.here && child.slot === 'waiting' : this.problems.some((p) => p.id === v.problem);
      if (!v.leaving && !waits) {
        v.leaving = true;
        this.leaveSeat(v);
        this.walkToGate(v);
      }
      this.walk(v, ms);
      if (v.leaving && (this.hasArrived(v) || v.stuck)) {
        this.takeOff(v);
        this.dropPicture(v);
        this.visitors = this.visitors.filter((o) => o !== v);
      }
    }
  },

  // ----- THE CONFERENCE ROOM -----

  // One where nobody talks yet, or null.
  freeConference() {
    return this.roomsFor('conference').find((r) => this.canReachRoom(r) && !this.problems.some((p) => p.room === r.id)) || null;
  },
  inConference(p) {
    const room = this.rooms[this.roomIdAt[p.at]];
    return !!PROBLEMS[p.kind].talk && !!room && room.use === 'conference';
  },
  // The effects of a talk there: a bit better.
  softened(p, effects) {
    if (!this.inConference(p)) {
      return effects;
    }
    const out = Object.assign({}, effects);
    for (const key of ['town', 'teacher', 'staff', 'students']) {
      if (out[key]) {
        out[key] = Math.round(out[key] * (out[key] > 0 ? CONFERENCE.better : CONFERENCE.worse) * 10) / 10;
      }
    }
    return out;
  },
});

NEW_GAME_STEPS.push('startVisitors');
MORNING.push('visitorsMorning');
TIME_STEPS.push('updateVisitors');
SAVED.push('visitors');
