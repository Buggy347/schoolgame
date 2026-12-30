// trash.js - part of the school game (index.html lists every file).
//  Trash and dirt on the floor, the trash cans, and the custodians who clean
//  it all up. Every piece lies on a tile, until someone takes it away: also
//  overnight. A room's "dirt" is worked out from what lies on its floor.
//  (Methods of the school scene.)
//
//  this.litter:  tile -> { trash, mud, puddle }: how many of each lie there
//  this.binFill: tile of a trash can -> how much is in it
//  A custodian's job: job: { i (a tile), kind ('bin' or a key of LITTER), left (minutes) }

// weight: how dirty one makes a room;  minutes: to clean one up;  can: does it go in a trash can?
const LITTER = {
  trash:  { weight: 2.6, minutes: 0.8, can: true },
  mud:    { weight: 2.2, minutes: 1.1 },
  puddle: { weight: 7, minutes: 2.5 },
};
const TRASH = {
  perMinute: 0.0065,   // pieces of trash a student drops in a minute, wherever they are
  mud: 0.006,          // ...and mud from their shoes, for each minute they walk
  meal: 0.6,           // the chance that a meal leaves trash
  toilet: 0.4,         // ...and a visit to the restroom
  can: { holds: 18, reach: 7, used: 0.85, emptyFrom: 0.5, minutes: 2 },   // reach: tiles; used: most students, not all
  most: 4,             // pieces on one tile
  noOffice: 0.5,       // without a custodian's office they work this much slower
};

Object.assign(SchoolScene.prototype, {

  startTrash() {
    this.litter = {};
    this.binFill = {};
    this.trashPen = null;
    this.trashOld = true;   // the picture has to be drawn again
  },

  // ----- MAKING A MESS -----

  // Put a piece on a tile (or on a free one right next to it).
  dropLitter(i, kind) {
    const free = (n) => this.floors[n] && this.isWalkable(this.tileX(n), this.tileY(n)) && this.piecesAt(n) < TRASH.most;
    const spot = free(i) ? i : shuffled(this.around8(i)).find((n) => free(n) && this.roomIdAt[n] === this.roomIdAt[i]);
    if (spot === undefined) {
      return;
    }
    const there = this.litter[spot] = this.litter[spot] || { trash: 0, mud: 0, puddle: 0 };
    there[kind]++;
    const room = this.rooms[this.roomIdAt[spot]];
    if (room) {
      room.dirt = Math.min(100, room.dirt + this.dirtOf(kind, room));
    }
    this.trashOld = true;
  },
  piecesAt(i) {
    const l = this.litter[i];
    return l ? l.trash + l.mud + l.puddle : 0;
  },
  dirtOf(kind, room) {
    return LITTER[kind].weight / Math.sqrt(room.tiles.length / 40);
  },

  // A student has something to throw away: into a trash can close by, if
  // there's room in it. If not, on the floor.
  throwAway(s) {
    const i = this.tileIndex(s.tileX, s.tileY);
    const bin = this.closestBin(i);
    if (bin !== null && chance(TRASH.can.used)) {
      this.binFill[bin] = (this.binFill[bin] || 0) + 1;
      this.trashOld = true;
    } else {
      this.dropLitter(i, 'trash');
    }
  },
  // The closest trash can in the same room that isn't full, or null.
  closestBin(i) {
    let best = null;
    let bestDistance = TRASH.can.reach;
    for (const b of this.bins()) {
      const d = Math.hypot(this.tileX(b) - this.tileX(i), this.tileY(b) - this.tileY(i));
      if (d <= bestDistance && this.roomIdAt[b] === this.roomIdAt[i] && (this.binFill[b] || 0) < TRASH.can.holds) {
        best = b;
        bestDistance = d;
      }
    }
    return best;
  },
  // The tiles with a trash can.
  bins() {
    if (this.binsFor !== this.mapVersion) {
      this.binsFor = this.mapVersion;
      this.binList = [];
      this.buildings.forEach((b, i) => { if (b === 'bin') this.binList.push(i); });
    }
    return this.binList;
  },

  // A mess of a certain size anywhere in a room (a leak, a flood) or around a tile.
  addDirt(room, amount, kind = 'mud', at = null) {
    if (!room) {
      return;
    }
    const near = at === null ? room.tiles : room.tiles.filter((i) => Math.hypot(this.tileX(i) - this.tileX(at), this.tileY(i) - this.tileY(at)) < 3);
    for (let left = amount; left > 0; left -= LITTER[kind].weight) {
      if (left >= LITTER[kind].weight || chance(left / LITTER[kind].weight)) {
        this.dropLitter(pick(near), kind);
      }
    }
  },

  // Every step: what all students together drop, one by one.
  updateTrash(ms) {
    if (this.phase !== 'school') {
      return;
    }
    const minutes = ms / TIME.msPerMinute;
    const here = this.students.filter((s) => s.here && this.floors[this.tileIndex(s.tileX, s.tileY)]);
    const walking = here.filter((s) => s.path.length > 0);
    if (chance(here.length * TRASH.perMinute * minutes)) {
      this.throwAway(pick(here));
    }
    if (chance(walking.length * TRASH.mud * minutes)) {
      const s = pick(walking);
      this.dropLitter(this.tileIndex(s.tileX, s.tileY), 'mud');
    }
  },

  // Work out every room's dirt again (rooms or floors changed, or a game was loaded).
  countDirt() {
    Object.values(this.rooms).forEach((r) => { r.dirt = 0; });
    for (const key of Object.keys(this.litter)) {
      const i = +key;
      if (!this.floors[i] || (this.buildings[i] && !BUILDINGS[this.buildings[i]].walk)) {
        delete this.litter[key];   // (something was built there)
        continue;
      }
      const room = this.rooms[this.roomIdAt[i]];
      if (room) {
        Object.keys(LITTER).forEach((kind) => { room.dirt = Math.min(100, room.dirt + this.litter[i][kind] * this.dirtOf(kind, room)); });
      }
    }
    for (const key of Object.keys(this.binFill)) {
      if (this.buildings[key] !== 'bin') {
        delete this.binFill[key];
      }
    }
    this.trashOld = true;
  },

  // ----- CLEANING UP -----

  isFullBin(i) {
    return (this.binFill[i] || 0) >= TRASH.can.holds;
  },

  // The next thing for a custodian: { i, kind, left } or null. Close things
  // first; puddles and full cans count as closer. Never in a room with a class.
  nextMess(p) {
    const taken = new Set(this.staff.filter((o) => o !== p && o.job).map((o) => o.job.i));
    const period = this.phase === 'school' ? this.periodNow() : -1;
    const inClass = new Set(this.detentionOn() ? [this.detention.room] : period >= 0 && this.minute >= PERIODS[period].start - 4 ? this.lessons.filter((l) => l.period === period).map((l) => l.room) : []);
    const canGo = (i) => {
      const room = this.rooms[this.roomIdAt[i]];
      return !taken.has(i) && !(room && (inClass.has(room.id) || this.isRoomClosed(room))) && !((p.noWay || {})[i] === this.mapVersion);
    };
    let best = null;
    const offer = (i, kind, bonus) => {
      const cost = Math.hypot(this.tileX(i) - p.tileX, this.tileY(i) - p.tileY) - bonus;
      if ((!best || cost < best.cost) && canGo(i)) {
        best = { i: i, kind: kind, cost: cost };
      }
    };
    for (const [key, l] of Object.entries(this.litter)) {
      offer(+key, l.puddle ? 'puddle' : l.trash ? 'trash' : 'mud', l.puddle ? 15 : this.piecesAt(+key) * 1.5);
    }
    const from = this.minute > TIME.leave || this.phase === 'summer' ? 0.15 : TRASH.can.emptyFrom;   // (after school: all of them)
    for (const i of this.bins()) {
      const share = (this.binFill[i] || 0) / TRASH.can.holds;
      if (share >= from) {
        offer(i, 'bin', share >= 1 ? 18 : 6 * share);
      }
    }
    return best && { i: best.i, kind: best.kind, left: null };
  },
  // Is what they were going to do still there?
  jobStands(job) {
    return !!job && (job.kind === 'bin' ? this.buildings[job.i] === 'bin' && (this.binFill[job.i] || 0) > 0 : !!this.litter[job.i] && this.litter[job.i][job.kind] > 0);
  },

  // Where a custodian should be: 'job-123', or their office. (See staffPlace.)
  custodianPlace(p) {
    if (!this.jobStands(p.job)) {
      p.job = null;
      if (this.minute >= (p.lookAt || 0) || this.minute < (p.lookAt || 0) - 2) {
        p.job = this.nextMess(p);
        p.lookAt = this.minute + (p.job ? 0 : 1);   // (nothing: look again in a minute)
      }
    }
    if (p.job) {
      return 'job-' + p.job.i;
    }
    const office = this.roomsFor('custodian')[0] || this.roomsFor('staffroom')[0];
    return office ? 'room-' + office.id : p.place && !/^(job|break)/.test(p.place) ? p.place : 'hall';
  },
  goToJob(p) {
    const at = { x: this.tileX(p.job.i), y: this.tileY(p.job.i) };
    const goals = p.job.kind === 'bin' ? this.around4(p.job.i).filter((n) => this.isWalkable(this.tileX(n), this.tileY(n)) && this.roomIdAt[n] === this.roomIdAt[p.job.i]).map((n) => ({ x: this.tileX(n), y: this.tileY(n) })) : [at];
    const path = goals.length > 0 ? this.findPathToAny(p.tileX, p.tileY, goals) : null;
    if (path) {
      p.path = path;
    } else {
      p.noWay = Object.assign(p.noWay || {}, { [p.job.i]: this.mapVersion });
      p.job = null;
    }
  },
  // They're there: sweep, mop, or empty the can.
  cleanUp(p, ms) {
    const job = p.job;
    if (!job || p.place !== 'job-' + job.i) {
      return;
    }
    if (job.left === null) {
      job.left = job.kind === 'bin' ? TRASH.can.minutes : LITTER[job.kind].minutes;
    }
    const speed = (0.6 + p.skill / 125) * ((STAFF_TRAITS[p.trait] || {}).speed || 1) * (this.roomsFor('custodian').length > 0 ? 1 : TRASH.noOffice);
    job.left -= speed * ms / TIME.msPerMinute;
    if (job.left > 0) {
      return;
    }
    if (job.kind === 'bin') {
      delete this.binFill[job.i];
    } else {
      const there = this.litter[job.i];
      const room = this.rooms[this.roomIdAt[job.i]];
      there[job.kind]--;
      if (room) {
        // (Counted again: a very dirty room stays at 100 until less than that is left.)
        room.dirt = Math.min(100, room.tiles.reduce((sum, i) => sum + (this.litter[i]
          ? Object.keys(LITTER).reduce((s, kind) => s + this.litter[i][kind] * this.dirtOf(kind, room), 0) : 0), 0));
      }
      if (this.piecesAt(job.i) === 0) {
        delete this.litter[job.i];
      }
    }
    p.job = null;
    p.place = null;
    this.trashOld = true;
  },

  // ----- WHAT THE PLAYER SEES -----

  showTrash() {
    if (!this.trashOld) {
      return;
    }
    this.trashOld = false;
    if (!this.trashPen) {
      this.trashPen = this.add.graphics().setDepth(2);
    }
    const g = this.trashPen;
    g.clear();
    const papers = [0xffffff, 0xf9c22b, 0xe83b3b, 0x8fd3ff, 0xc7dcd0];
    // (A tile always gets the same "random" places, so nothing jumps around.)
    const spot = (i, n) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (const [key, l] of Object.entries(this.litter)) {
      const i = +key;
      const x = this.tileX(i) * TILE_SIZE;
      const y = this.tileY(i) * TILE_SIZE;
      for (let n = 0; n < l.puddle; n++) {
        g.fillStyle(0x4d9be6, 0.55).fillEllipse(x + 16, y + 17, 26, 18).fillEllipse(x + 10 + spot(i, n) * 14, y + 10, 14, 9);
      }
      for (let n = 0; n < l.mud; n++) {
        g.fillStyle(0x7a5a45, 0.55).fillEllipse(x + 6 + spot(i, n) * 20, y + 6 + spot(i, n + 9) * 20, 6, 4)
          .fillEllipse(x + 6 + spot(i, n + 3) * 20, y + 6 + spot(i, n + 12) * 20, 4, 6);
      }
      for (let n = 0; n < l.trash; n++) {
        const px = x + 4 + spot(i, n + 20) * 19;
        const py = y + 4 + spot(i, n + 30) * 19;
        g.fillStyle(0x2e222f, 0.35).fillRect(px + 1, py + 1, 6, 5);
        g.fillStyle(papers[Math.floor(spot(i, n + 40) * papers.length)]).fillRect(px, py, 6, 4 + Math.round(spot(i, n + 50) * 2));
      }
    }
    // What's in the cans: more and more, and over the edge when it's full.
    for (const [key, fill] of Object.entries(this.binFill)) {
      const i = +key;
      const x = this.tileX(i) * TILE_SIZE + 16;
      const y = this.tileY(i) * TILE_SIZE + 14;
      const share = Math.min(1, fill / TRASH.can.holds);
      const wide = 4 + Math.round(12 * share);
      g.fillStyle(0xc7dcd0).fillRect(x - wide / 2, y - 1 - 3 * share, wide, 2 + 6 * share);
      if (share >= 1) {
        for (let n = 0; n < 6; n++) {
          g.fillStyle(papers[n % papers.length]).fillRect(x - 13 + n * 4 + spot(i, n) * 3, y - 8 + spot(i, n + 7) * 10, 6, 5);
        }
      }
    }
  },
});

OVERLAYS.trash = { label: 'Trash and dirt', order: 2, low: 'Clean', high: 'Dirty',
  // How much lies on and around each tile.
  begin(school) {
    const sums = new Float32Array(MAP_WIDTH * MAP_HEIGHT);
    for (const key of Object.keys(school.litter)) {
      const amount = Object.keys(LITTER).reduce((sum, kind) => sum + school.litter[key][kind] * LITTER[kind].weight, 0);
      const x = school.tileX(+key);
      const y = school.tileY(+key);
      school.boxTiles(x - 2, y - 2, x + 2, y + 2).forEach((i) => {
        if (school.roomIdAt[i] === school.roomIdAt[key]) {
          sums[i] += amount * (1 - Math.max(Math.abs(school.tileX(i) - x), Math.abs(school.tileY(i) - y)) / 3);
        }
      });
    }
    return sums;
  },
  value: (school, i, sums) => (school.floors[i] ? sums[i] / 9 : null),
  note(school) {
    const full = school.bins().filter((i) => school.isFullBin(i)).length;
    return school.bins().length === 0 ? 'No trash cans yet: most students would use one close by.'
      : full > 0 ? counted(full, 'trash can is', 'trash cans are') + ' full. A custodian has to empty them.' : 'Most students use a trash can that\'s close by.';
  } };

NEW_GAME_STEPS.push('startTrash');
TIME_STEPS.push('updateTrash');
SAVED.push('litter', 'binFill');
