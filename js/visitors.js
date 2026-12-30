// visitors.js - part of the school game (index.html lists every file).
//  Parents and reporters who come to talk to the principal: they come in, wait
//  in an office, and leave when it's over. Also parents who pick up a student
//  (see absences.js). Where they may walk, and who walks with them: escorts.js.
//  (Methods of the school scene.)
//
//  this.visitors: people like any other, with: visitor (a key of VISITORS),
//    problem (the id of the issue they came with) or
//    student (the id of who they pick up), leaving, and what escorts.js needs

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
    [this.principal].concat(this.staff || []).forEach((p) => { p.leads = null; });
  },

  // Somebody at the gate. (child: a parent has their last name.)
  newVisitor(kind, child, about) {
    const v = this.makeWalker(Object.assign({ id: this.nextPersonId++, first: pick(FIRST_NAMES), last: child ? child.last : pick(LAST_NAMES), visitor: kind, leaving: false, seat: null, state: 'in', goal: null, escort: null, fetched: false }, about),
      'visitor', WALK_SPEED.staff, this.randomLook(VISITORS[kind].shirt, true));
    this.visitors.push(v);
    this.putOn(v, SCHOOL_PATH.left + v.id % 2, MAP_HEIGHT - 1);
    return v;
  },
  // A parent comes for this student. Returns their id.
  callPickup(s) {
    const v = this.newVisitor('pickup', s, { student: s.id });
    // To the student if they may walk there. If not, the student comes to them.
    const room = this.roomAt(s.tileX, s.tileY);
    this.comeIn(v, room ? [room] : []);
    v.state = 'in';
    return v.id;
  },

  // Somebody comes in with an issue. Returns their id.
  callVisitor(kind, problem) {
    const v = this.newVisitor(kind, kind === 'parent' && this.personById(problem.students[0]), { problem: problem.id });
    const rooms = [this.rooms[problem.room]].concat(this.roomsFor('mainoffice'), this.roomsFor('office')).filter((r) => r && this.canReachRoom(r));
    const room = this.comeIn(v, rooms);
    if (room && room.id !== problem.room) {
      problem.room = null;   // (they talk somewhere else)
    }
    return v.id;
  },

  updateVisitors(ms) {
    for (const v of this.visitors.slice()) {
      const child = v.student && this.students.find((s) => s.id === v.student);
      const problem = v.problem && this.problems.find((p) => p.id === v.problem);
      // (A parent leaves together with their child.)
      const waits = v.student ? child && child.here && child.sentHome && !(child.sentHome.done && this.isClose(v, child)) : problem;
      if (!v.leaving && !waits) {
        this.endEscort(v);
        this.goOut(v);
      }
      if (v.stuck) {   // something was built in the way
        v.stuck = false;
        this.endEscort(v);
        if (v.leaving) {
          this.goOut(v);
        } else {
          this.comeIn(v, [this.rooms[v.goal]].filter((r) => r));
          v.state = v.student ? 'in' : v.state;
        }
      }
      if (v.escort) {
        this.updateEscort(v);
      } else if (v.state === 'wait' && this.hasArrived(v) && v.asked !== Math.floor(this.minute) && !(problem && (problem.helper || problem.chosen !== null))) {
        // Once a minute: is anyone free to walk with them?
        v.asked = Math.floor(this.minute);
        const person = this.findEscort(v);
        if (person) {
          this.startEscort(v, person);
        } else if (v.leaving && this.minute - v.waitedSince > ESCORT.lost) {
          v.who = 'school';
          v.state = 'in';
          this.walkToGate(v);
        }
      }
      if (!this.waitsForOther(v)) {
        this.walk(v, ms);
      }
      if (v.leaving && v.state === 'in' && !v.escort && this.hasArrived(v)) {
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
