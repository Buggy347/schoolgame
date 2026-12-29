// opening.js - part of the school game (index.html lists every file).
//  Before the first day: the checklist, and opening the school. (Methods of
//  the school scene.)

// What has to be ready: each entry looks at the school and gives
// { text, ok }. Later files add to the list.
const OPENING_CHECKS = [];

Object.assign(SchoolScene.prototype, {

  openingChecklist() {
    return OPENING_CHECKS.map((check) => check(this));
  },

  canOpen() {
    return this.phase === 'planning' && this.openingChecklist().every((c) => c.ok);
  },

  openSchool() {
    if (!this.canOpen()) {
      return false;
    }
    this.setTool(null);
    this.phase = 'school';
    this.day = 1;
    this.minute = TIME.dayStart;
    if (this.schoolOpened) {
      this.schoolOpened();   // the first day (see calendar.js)
    }
    playSound(this, 'open');
    return true;
  },

  // Can people walk from the school path to this room?
  canReachRoom(room) {
    const map = this.distanceMap('room-' + room.id, () => room.tiles);
    return map[this.tileIndex(SCHOOL_PATH.left, MAP_HEIGHT - 1)] < 0x7fffffff;
  },
});

// A check: a kind of room that works and can be reached.
function roomCheck(use, count, why) {
  return (school) => {
    const wanted = typeof count === 'function' ? count(school) : count;
    const working = school.roomsFor(use).filter((r) => school.canReachRoom(r));
    const label = ROOM_TYPES[use].label;
    const broken = Object.values(school.rooms).filter((r) => r.use === use && !working.includes(r));
    let text = label + (wanted > 1 ? 's: ' + working.length + ' of ' + wanted : '');
    if (working.length < wanted && broken.length > 0) {
      const room = broken[0];
      text += ' (' + school.roomName(room) + (room.works ? ' can\'t be reached from the path' : ' needs ' + room.missing.join(', ')) + ')';
    } else if (working.length < wanted && why) {
      text += ' (' + why + ')';
    }
    return { text: text, ok: working.length >= wanted };
  };
}

// Restrooms: for the boys and for the girls, or enough single-stall ones.
function restroomCheck(school) {
  const working = (use) => school.roomsFor(use).filter((r) => school.canReachRoom(r)).length;
  const singles = working('single');
  const wanted = Math.ceil(START_STUDENTS / SINGLE_STALL.students);
  const has = { boys: working('boys') > 0, girls: working('girls') > 0 };
  if ((has.boys && has.girls) || singles >= wanted) {
    return { text: 'Restrooms for everyone', ok: true };
  }
  const broken = Object.values(school.rooms).find((r) => ROOM_TYPES[r.use] && ROOM_TYPES[r.use].restroom && !(r.works && school.canReachRoom(r)));
  const why = broken ? school.roomName(broken) + (broken.works ? ' can\'t be reached from the path' : ' needs ' + broken.missing.join(', '))
    : has.boys || has.girls ? 'the ' + (has.boys ? 'girls\'' : 'boys\'') + ' restroom is missing'
      : singles > 0 ? singles + ' of ' + wanted + ' single-stall ones'
        : 'boys\' and girls\', or ' + wanted + ' single-stall ones';
  return { text: 'Restrooms for everyone (' + why + ')', ok: false };
}

OPENING_CHECKS.push(
  (school) => {
    const seats = school.roomsFor('classroom').filter((r) => school.canReachRoom(r)).reduce((sum, r) => sum + r.seats.length, 0);
    return { text: 'Classroom desks students can reach: ' + Math.min(seats, START_STUDENTS) + ' of ' + START_STUDENTS, ok: seats >= START_STUDENTS };
  },
  roomCheck('classroom', 4, 'close in an area, click it, and pick Classroom'),
  restroomCheck,
  roomCheck('cafeteria', 1),
  (school) => {
    const places = school.roomsFor('cafeteria').reduce((sum, r) => sum + r.seats.length, 0) * LUNCH_RULES.turns;
    return { text: 'Lunch places (' + LUNCH_RULES.turns + ' turns a seat): ' + Math.min(places, START_STUDENTS) + ' of ' + START_STUDENTS, ok: places >= START_STUDENTS };
  },
  roomCheck('custodian', 1),
  roomCheck('mechanical', 1),
);
