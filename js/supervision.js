// supervision.js - part of the school game (index.html lists every file).
//  Where students could get into trouble right now: a chance for every tile,
//  higher in a crowd, in a restroom, and where no adult can see. Adults make
//  it calmer around them, as far as the walls. The Supervision overlay shows this
//  chance, and it decides which issues really start (see rollProblems in
//  problems.js). Also the security guard's round. (Methods of the school scene.)

// How far an adult's eyes reach (tiles), and how much calmer it gets right next
// to them (0.9: only a tenth of the trouble is left): from the worst person in
// that job (calm) to the best one (best). Where someone is between them is their
// own: a teacher's Classroom Management, everyone else's Supervision.
const WATCH = {
  principal:   { radius: 8, calm: 0.92 },
  guard:       { radius: 9, calm: 0.72, best: 0.98 },
  assistant:   { radius: 8, calm: 0.68, best: 0.96 },
  teacher:     { radius: 8, calm: 0.3, best: 0.92 },
  counselor:   { radius: 5, calm: 0.35, best: 0.8 },
  secretary:   { radius: 4, calm: 0.15, best: 0.6 },
  librarian:   { radius: 5, calm: 0.25, best: 0.7 },
  nurse:       { radius: 4, calm: 0.15, best: 0.6 },
  cook:        { radius: 5, calm: 0.15, best: 0.6 },
  custodian:   { radius: 4, calm: 0.1, best: 0.55 },
  maintenance: { radius: 4, calm: 0.05, best: 0.5 },
};
const RISK = {
  secure: 0.1,
  hall: 0.4, restroom: 0.65, cafeteria: 0.5, gym: 0.5, adults: 0.1, other: 0.4,   // with nobody around
  crowd: 0.06, crowdReach: 2, crowdMost: 0.45,   // more for each student within reach (tiles)
  far: 0.4,       // this share of an adult's calm is left at the edge of their circle
  sure: 0.7,      // from this chance on, trouble that comes up always starts
};
const GUARD = { stay: 2.5, looks: 8 };   // minutes at one spot; how many spots they compare for the next one

Object.assign(SchoolScene.prototype, {

  // How well someone keeps order, 0 to 100: a teacher in class, anyone else around them.
  managementOf(p) {
    return clamp((p.management === undefined ? 50 : p.management) + (STAFF_TRAITS[p.trait].management || 0), 0, 100);
  },

  // The chance of trouble on every tile, 0 to 1 (-1: not in the school).
  troubleMap() {
    const key = Math.floor(this.minute * 4) + '-' + this.mapVersion + '-' + this.principal.tileX + '-' + this.principal.tileY;
    if (this.troubleFor === key) {
      return this.troubleNow;
    }
    this.troubleFor = key;
    const size = MAP_WIDTH * MAP_HEIGHT;
    const crowd = new Float32Array(size);
    for (const s of this.students) {
      if (s.here) {
        const r = RISK.crowdReach;
        const mine = this.roomIdAt[this.tileIndex(s.tileX, s.tileY)];
        for (const i of this.boxTiles(s.tileX - r, s.tileY - r, s.tileX + r, s.tileY + r)) {
          if (this.roomIdAt[i] === mine) {
            crowd[i] += RISK.crowd;
          }
        }
      }
    }
    const map = new Float32Array(size).fill(-1);
    for (const room of Object.values(this.rooms)) {
      const type = ROOM_TYPES[room.use] || {};
      const base = !room.use ? RISK.hall : type.adults ? RISK.adults : type.restroom ? RISK.restroom : RISK[room.use] || RISK.other;
      for (const i of room.tiles) {
        map[i] = base + Math.min(RISK.crowdMost, crowd[i]);
      }
    }
    for (const adult of [this.principal].concat(this.workers())) {
      if (adult.here) {
        this.calmAround(adult, map);
      }
    }
    this.troubleNow = map;
    return map;
  },

  // One adult: spread over the floor from where they stand. Walls and doors stop it.
  calmAround(adult, map) {
    const watch = WATCH[adult.isPrincipal ? 'principal' : adult.role];
    const calm = watch.best ? watch.calm + (watch.best - watch.calm) * this.managementOf(adult) / 100 : watch.calm;
    const start = this.tileIndex(adult.tileX, adult.tileY);
    const seen = new Set([start]);
    const queue = [start];
    for (let n = 0; n < queue.length; n++) {
      const i = queue[n];
      const far = Math.hypot(this.tileX(i) - adult.tileX, this.tileY(i) - adult.tileY) / watch.radius;
      if (map[i] >= 0) {
        map[i] *= 1 - calm * (1 - (1 - RISK.far) * far);
      }
      for (const next of this.around4(i)) {
        if (!seen.has(next) && this.roomIdAt[next] && (this.roomIdAt[next] === this.roomIdAt[i] || i === start) &&
            Math.hypot(this.tileX(next) - adult.tileX, this.tileY(next) - adult.tileY) <= watch.radius) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
  },

  // Trouble comes up on this tile: does it really start?
  troubleStarts(i) {
    const risk = this.troubleMap()[i];
    return chance((risk < 0 ? RISK.other : risk) / RISK.sure);
  },

  // ----- THE GUARD -----

  // The next spot on their round: the worst of a few in the hallways.
  guardPlace(p) {
    const here = p.post !== undefined && p.place === 'spot-' + p.post && this.hasArrived(p);
    if (here && !p.postUntil) {
      p.postUntil = this.minute + GUARD.stay;
    }
    if (p.post === undefined || !this.isWalkable(this.tileX(p.post), this.tileY(p.post)) || p.stuck || p.lost || (p.postUntil && this.minute >= p.postUntil) || (p.postUntil || 0) > this.minute + GUARD.stay) {
      const map = this.troubleMap();
      const tiles = Object.values(this.rooms).filter((r) => !r.use && r.tiles.length >= HALL.least && !this.isRoomClosed(r) && this.canReachRoom(r))
        .flatMap((r) => r.tiles.filter((i) => !this.buildings[i]));
      if (tiles.length === 0) {
        return 'hall';
      }
      let best = null;
      for (let n = 0; n < GUARD.looks; n++) {
        const i = pick(tiles);
        if (best === null || map[i] > map[best]) {
          best = i;
        }
      }
      p.post = best;
      p.postUntil = null;
    }
    return 'spot-' + p.post;
  },
});

OVERLAYS.trouble = { label: 'Supervision', order: 1, low: 'Well watched', high: 'No adult near',
  begin: (school) => school.troubleMap(),
  value: (school, i, map) => (map[i] < 0 ? null : (map[i] - 0.05) / 0.75),
  note: (school) => (school.phase !== 'school' ? 'Shows how well adults watch each place. Green is good.'
    : 'Fewer issues start in green places. Every adult makes the space around them greener. How much depends on the person.') };
