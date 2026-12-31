// opening.js - part of the school game (index.html lists every file).
//  Before the first day: the checklist, and opening the school. (Methods of
//  the school scene.)

// What has to be ready: each entry looks at the school and gives
// { text, ok, open(ui): opens the menu where the player can do it, optional: true: the
// school can open without it }. Later files add to the list.
const OPENING_CHECKS = [];
// Outside doors every building has to have, and how far apart (tiles). A
// small one (up to this many tiles) or a portable needs only one.
const FIRE_EXITS = { doors: 2, apart: 8, small: 60 };

Object.assign(SchoolScene.prototype, {

  openingChecklist() {
    return OPENING_CHECKS.map((check) => check(this));
  },

  canOpen() {
    return this.phase === 'planning' && this.openingChecklist().every((c) => c.ok || c.optional);
  },

  openSchool() {
    if (!this.canOpen()) {
      return false;
    }
    this.setTool(null);
    this.clearHistory();   // (planning is over: Undo can't take the school apart any more)
    this.phase = 'school';
    this.day = 1;
    this.minute = TIME.dayStart;
    if (this.schoolOpened) {
      this.schoolOpened();   // the first day (see calendar.js)
    }
    playSound(this, 'open');
    return true;
  },

  // The buildings: floors that touch. [{ tiles, doors (outside doors), needs
  // (how many), safe (are there enough, far enough apart?) }]
  fireExits() {
    if (this.exitsFor === this.mapVersion && this.exitList) {
      return this.exitList;
    }
    this.exitsFor = this.mapVersion;
    this.exitList = [];
    const seen = new Set();
    for (let start = 0; start < this.floors.length; start++) {
      if (!this.floors[start] || seen.has(start)) {
        continue;
      }
      const tiles = [start];
      seen.add(start);
      for (let n = 0; n < tiles.length; n++) {
        for (const i of this.around4(tiles[n])) {
          if (this.floors[i] && !seen.has(i)) {
            seen.add(i);
            tiles.push(i);
          }
        }
      }
      const doors = tiles.filter((i) => this.buildings[i] === 'door' && this.around4(i).some((n) => !this.floors[n]) && this.around4(i).some((n) => this.roomIdAt[n]));
      const portable = tiles.every((i) => (this.wings[this.floors[i]] || {}).kind === 'portable');
      const needs = portable || tiles.length <= FIRE_EXITS.small ? 1 : FIRE_EXITS.doors;
      const far = doors.some((a) => doors.some((b) => Math.hypot(this.tileX(a) - this.tileX(b), this.tileY(a) - this.tileY(b)) >= FIRE_EXITS.apart));
      this.exitList.push({ tiles: tiles, doors: doors, needs: needs, safe: doors.length >= needs && (needs === 1 || far) });
    }
    return this.exitList;
  },

  startOpening() {
    this.kitchenFrom = 1;   // the year from which lunch needs a kitchen
    this.exitList = null;
  },

  // Can people walk from the school path to this room?
  canReachRoom(room) {
    const map = this.distanceMap('room-' + room.id, () => room.tiles);
    return map[this.tileIndex(SCHOOL_PATH.left, MAP_HEIGHT - 1)] < 0x7fffffff;
  },
});

// A tile in the middle of a planned zone (one that won't be a wall).
function zoneSpot(school, zone) {
  const middle = school.sketchRoom(zone).middle;
  return zone.tiles.slice().sort((a, b) => Math.hypot(school.tileX(a) - middle.x, school.tileY(a) - middle.y) - Math.hypot(school.tileX(b) - middle.x, school.tileY(b) - middle.y))[0];
}

// A check: a kind of room that works and can be reached.
function roomCheck(use, count, why) {
  return (school) => {
    const wanted = typeof count === 'function' ? count(school) : count;
    const working = school.roomsFor(use).filter((r) => school.canReachRoom(r));
    const label = ROOM_TYPES[use].label;
    const broken = Object.values(school.rooms).filter((r) => r.use === use && !working.includes(r));
    const zone = Object.values(school.sketches).find((z) => z.use === use);   // (only planned)
    let text = label + (wanted > 1 ? 's: ' + working.length + ' of ' + wanted : '');
    if (working.length < wanted && broken.length > 0) {
      const room = broken[0];
      text += ' (' + school.roomName(room) + (room.works ? ' can\'t be reached from the path' : ' needs ' + room.missing.join(', ')) + ')';
    } else if (working.length < wanted && zone) {
      text += ' (your zone needs ' + listText(school.sketchLacks(zone)) + ')';
    } else if (working.length < wanted && why) {
      text += ' (' + why + ')';
    }
    // (There is one, but it lacks something: its panel has the list.)
    return { text: text, ok: working.length >= wanted, open: (ui) => (broken.length > 0 ? ui.showRoom(broken[0].tiles[0]) : zone && working.length < wanted ? ui.showRoom(zoneSpot(school, zone)) : ui.openBuildAt(use)) };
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
  const broken = Object.values(school.rooms).find((r) => ROOM_TYPES[r.use] && ROOM_TYPES[r.use].restroom && !ROOM_TYPES[r.use].adults && !(r.works && school.canReachRoom(r)));
  const zone = Object.values(school.sketches).find((z) => (z.use === 'boys' && !has.boys) || (z.use === 'girls' && !has.girls) || z.use === 'single');
  const why = broken ? school.roomName(broken) + (broken.works ? ' can\'t be reached from the path' : ' needs ' + broken.missing.join(', '))
    : zone ? 'your zone needs ' + listText(school.sketchLacks(zone))
    : has.boys || has.girls ? 'the ' + (has.boys ? 'girls\'' : 'boys\'') + ' restroom is missing'
      : singles > 0 ? singles + ' of ' + wanted + ' single-stall ones'
        : 'boys\' and girls\', or ' + wanted + ' single-stall ones';
  return { text: 'Restrooms for everyone (' + why + ')', ok: false, open: (ui) => (broken ? ui.showRoom(broken.tiles[0]) : zone ? ui.showRoom(zoneSpot(school, zone)) : ui.openBuildAt(has.boys && !has.girls ? 'girls' : 'boys')) };
}

OPENING_CHECKS.push(
  (school) => {
    const seats = school.roomsFor('classroom').filter((r) => school.canReachRoom(r)).reduce((sum, r) => sum + r.seats.length, 0);
    return { text: 'Classroom desks students can reach: ' + Math.min(seats, START_STUDENTS) + ' of ' + START_STUDENTS, ok: seats >= START_STUDENTS, open: (ui) => (Object.values(school.rooms).some((r) => r.use === 'classroom') ? ui.openItem('desk') : ui.openBuildAt('classroom')) };
  },
  roomCheck('classroom', 4, 'zone one, and give it a floor, walls and a door'),
  restroomCheck,
  (school) => {
    const own = roomCheck('staffrestroom', 1, 'or a single-stall one')(school);
    return own.ok || roomCheck('single', 1)(school).ok ? { text: 'A restroom for the staff', ok: true } : own;
  },
  roomCheck('cafeteria', 1),
  roomCheck('kitchen', 1),
  (school) => {
    const places = school.roomsFor('cafeteria').reduce((sum, r) => sum + r.seats.length, 0) * LUNCH_RULES.turns;
    return { text: 'Lunch places (' + LUNCH_RULES.turns + ' turns a seat): ' + Math.min(places, START_STUDENTS) + ' of ' + START_STUDENTS, ok: places >= START_STUDENTS, open: (ui) => (Object.values(school.rooms).some((r) => r.use === 'cafeteria') ? ui.openItem('lunchtable') : ui.openBuildAt('cafeteria')) };
  },
  roomCheck('office', 1),
  roomCheck('mechanical', 1),
  (school) => {
    const unsafe = school.fireExits().filter((b) => !b.safe);
    const doors = unsafe.length > 0 ? unsafe[0].doors.length : 0;
    return { text: 'Two fire exits: outside doors, ' + FIRE_EXITS.apart + ' tiles apart' + (unsafe.length === 0 ? '' : doors >= FIRE_EXITS.doors ? ' (they\'re too close together)' : ' (' + doors + ' of ' + unsafe[0].needs + ')'),
      ok: school.ownWings().length > 0 && unsafe.length === 0, open: (ui) => (school.ownWings().length > 0 ? ui.openItem('door') : ui.openBuildAt('floors')) };
  },
  (school) => ({ text: 'Lockers (optional): ' + Math.min(school.lockerSpace(), START_STUDENTS) + ' of ' + START_STUDENTS + ' students. Those without one will complain.',
    ok: school.lockerSpace() >= START_STUDENTS, optional: true, open: (ui) => ui.openItem('locker') }),
);

NEW_GAME_STEPS.push('startOpening');
SAVED.push('kitchenFrom');
