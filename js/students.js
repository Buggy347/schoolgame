// students.js - part of the school game (index.html lists every file).
//  The students: they come in by the school path, find a free desk, sit there
//  until it's time to go home, and leave. The player never moves them. When
//  something stops them, a red "!" shows over their head, and the top bar says
//  what's wrong. (Methods of the school scene.)

// What can stop a student, as the top bar shows it.
const STUDENT_PROBLEMS = {
  noDesk: 'no free desk',
  noWay: 'can\'t reach a desk (add a door)',
  noExit: 'can\'t get out (add a door)',
};

Object.assign(SchoolScene.prototype, {

  makeStudents() {
    this.students = [];
    for (let i = 0; i < STUDENT_COUNT; i++) {
      // Two by two: the tile they come in by, and where they wait.
      const x = SCHOOL_PATH.left + i % 2;
      const student = this.makePerson(x, MAP_HEIGHT - 1, {
        shirt: SHIRT_COLORS[i % SHIRT_COLORS.length],
        skin: SKIN_COLORS[i % SKIN_COLORS.length],
        hair: HAIR_COLORS[i % HAIR_COLORS.length],
        speed: WALK_SPEED.student,
      });
      student.gate = { x: x, y: MAP_HEIGHT - 1 };
      student.waitAt = { x: x, y: SCHOOL_PATH.top + Math.floor(i / 2) };
      student.arriveAt = TIME.studentsArrive + i * STUDENT_GAP;   // minutes after midnight
      student.lastDay = 0;       // the last day they came to school
      student.sign = this.add.text(0, -26, '!', uiStyle('heading', { color: '#ffffff', backgroundColor: '#e83b3b', padding: { x: 6, y: 0 } }))
        .setOrigin(0.5, 0.5);
      student.picture.add(student.sign);
      this.students.push(student);
      this.takeStudentOff(student);
    }
  },

  // Take a student off the map: gone home.
  takeStudentOff(s) {
    s.here = false;
    s.leaving = false;
    s.seat = null;           // the desk they're using or walking to: { x, y }
    s.problem = null;        // a key of STUDENT_PROBLEMS
    s.triedVersion = -1;     // the mapVersion when they last looked for a way
    s.path = [];
    s.stuck = false;
    s.picture.setVisible(false);
  },

  // Every frame: decide, walk, and show it.
  updateStudents(ms) {
    for (const s of this.students) {
      const schoolTime = this.minute >= s.arriveAt && this.minute < TIME.studentsLeave;
      if (!s.here && schoolTime && s.lastDay !== this.day) {
        this.bringStudentIn(s);
      }
      if (!s.here) {
        continue;
      }
      if (s.stuck) {
        // A wall went up in their way: look again, maybe for another desk.
        s.stuck = false;
        s.seat = null;
        s.triedVersion = -1;
      }
      if (schoolTime) {
        this.guideToDesk(s);
      } else {
        this.guideHome(s);
      }
      this.walk(s, ms);
      // Sitting: a little lower on the tile, on the chair.
      s.picture.setPosition(s.x, s.y + (this.isSeated(s) ? 7 : 0));
      s.sign.setVisible(s.problem !== null);
    }
  },

  bringStudentIn(s) {
    s.here = true;
    s.lastDay = this.day;
    s.tileX = s.gate.x;
    s.tileY = s.gate.y;
    s.x = this.tileCenter(s.tileX);
    s.y = this.tileCenter(s.tileY);
    s.picture.setVisible(true);
  },

  isSeated(s) {
    return s.here && s.seat !== null && s.seat.x === s.tileX && s.seat.y === s.tileY && this.hasArrived(s);
  },

  // School time: keep their desk, or look for one. If there is none, look
  // again only when the map changes: until then the answer is the same.
  guideToDesk(s) {
    if (s.seat && this.buildingAt(s.seat.x, s.seat.y) !== 'desk') {
      s.seat = null;   // their desk was removed
      s.path = [];
      s.triedVersion = -1;
    }
    if (s.seat || s.triedVersion === this.mapVersion) {
      return;
    }
    s.triedVersion = this.mapVersion;
    const desks = this.freeDesks();
    const path = desks.length > 0 ? this.findPathToAny(s.tileX, s.tileY, desks) : null;
    if (path) {
      s.path = path;
      s.seat = path.length > 0 ? path[path.length - 1] : { x: s.tileX, y: s.tileY };
      s.problem = null;
    } else {
      s.problem = desks.length > 0 ? 'noWay' : 'noDesk';
      s.path = this.findPath(s.tileX, s.tileY, s.waitAt.x, s.waitAt.y) || [];
    }
  },

  // Every desk that isn't some student's already.
  freeDesks() {
    const desks = [];
    this.buildings.forEach((building, i) => {
      const x = i % MAP_WIDTH;
      const y = Math.floor(i / MAP_WIDTH);
      if (building === 'desk' && !this.students.some((s) => s.seat && s.seat.x === x && s.seat.y === y)) {
        desks.push({ x: x, y: y });
      }
    });
    return desks;
  },

  // Time to go home: walk back to where they came in.
  guideHome(s) {
    if (!s.leaving) {
      s.leaving = true;
      s.seat = null;
      s.problem = null;
      s.path = [];
      s.triedVersion = -1;
    }
    if (this.hasArrived(s) && s.tileX === s.gate.x && s.tileY === s.gate.y) {
      this.takeStudentOff(s);
      return;
    }
    if (s.path.length === 0 && s.triedVersion !== this.mapVersion) {
      s.triedVersion = this.mapVersion;
      const path = this.findPath(s.tileX, s.tileY, s.gate.x, s.gate.y);
      s.path = path || [];
      s.problem = path ? null : 'noExit';
    }
  },

  // ----- FOR THE TOP BAR -----

  // One line about the students.
  studentSummary() {
    const here = this.students.filter((s) => s.here);
    if (here.length === 0) {
      return this.minute < TIME.studentsLeave ? 'Students arrive at ' + clockText(TIME.studentsArrive) : 'Students have gone home';
    }
    if (this.minute >= TIME.studentsLeave) {
      return 'Students going home';
    }
    return 'Students at a desk: ' + here.filter((s) => this.isSeated(s)).length + ' of ' + STUDENT_COUNT;
  },

  // What's wrong, one line for each problem ('' = nothing).
  studentTrouble() {
    const lines = [];
    for (const [key, text] of Object.entries(STUDENT_PROBLEMS)) {
      const count = this.students.filter((s) => s.problem === key).length;
      if (count > 0) {
        lines.push(count + (count === 1 ? ' student: ' : ' students: ') + text);
      }
    }
    return lines.join('\n');
  },
});
