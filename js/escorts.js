// escorts.js - part of the school game (index.html lists every file).
//  Where visitors may walk alone, and who walks with them anywhere else.
//  Alone: outside (but not through the gate of a metal fence), in a Secure Entrance, and in the offices joined to one by a
//  door (or to each other). Everywhere else somebody walks with them: a guard,
//  someone from an office, or the principal. (Methods of the school scene.)
//
//  A visitor (see visitors.js) has: state: 'in' (where they should be, or on the way
//    there alone) or 'wait' (they need someone), goal (the id of the room they
//    want to), escort (a staff id or 'principal', or null), fetched (true: they
//    walk together now)
//  Whoever walks with them has: leads (the visitor's id). Staff also has busy: 'visitor'

const VISITOR_ROOMS = ['secure', 'mainoffice', 'conference', 'office', 'assistantoffice', 'counseling', 'nurse', 'security'];
const ESCORTS = ['guard', 'secretary', 'assistant', 'counselor', 'nurse'];
// together: how far apart they get (tiles) before one waits for the other;
// lost: nobody came for this many minutes: they find the way out alone
const ESCORT = { together: 3, lost: 60 };

Object.assign(SchoolScene.prototype, {

  // The tiles where visitors may walk alone: a list with a 1 for each of them.
  visitorArea() {
    if (this.visitorTiles && this.visitorTiles.version === this.mapVersion) {
      return this.visitorTiles.open;
    }
    const open = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
    this.floors.forEach((floor, i) => { open[i] = floor || this.buildings[i] === 'gate' ? 0 : 1; });
    const rooms = VISITOR_ROOMS.flatMap((use) => this.roomsFor(use));
    const stack = this.roomsFor('secure');
    const done = new Set(stack);
    while (stack.length > 0) {
      const room = stack.pop();
      room.tiles.forEach((i) => { open[i] = 1; });
      for (const door of room.doors) {
        if (room.use === 'secure' && this.around4(door).some((n) => !this.floors[n])) {
          open[door] = 1;   // from outside: only here
        }
        for (const next of rooms.filter((r) => r !== room && r.doors.includes(door))) {
          open[door] = 1;
          if (!done.has(next)) {
            done.add(next);
            stack.push(next);
          }
        }
      }
    }
    // Where they get to from the street without anyone.
    const street = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
    const edge = [SCHOOL_PATH.left, SCHOOL_PATH.right].map((x) => this.tileIndex(x, MAP_HEIGHT - 1));
    while (edge.length > 0) {
      const i = edge.pop();
      if (!street[i] && open[i] && this.isWalkable(this.tileX(i), this.tileY(i))) {
        street[i] = 1;
        edge.push(...this.around4(i));
      }
    }
    this.visitorTiles = { version: this.mapVersion, open: open, street: street };
    return open;
  },
  // Can they get here from the street without anyone?
  isOnStreet(i) {
    this.visitorArea();
    return this.visitorTiles.street[i] === 1;
  },
  // The tiles outside the gates of a metal fence: where parents wait, and where they're brought back to.
  gateSpots() {
    return this.buildings.map((b, i) => (b === 'gate' ? i : -1)).filter((i) => i >= 0).flatMap((i) => this.around4(i)).filter((i) => this.isOnStreet(i));
  },
  mayBeAlone(v) {
    return this.visitorArea()[this.tileIndex(v.tileX, v.tileY)] === 1;
  },

  // ----- WALKING ALONE -----

  // Go to the nearest of these tiles without anyone. False if there's no way.
  walkAlone(v, tiles) {
    const path = this.findPathToAny(v.tileX, v.tileY, tiles.map((i) => ({ x: this.tileX(i), y: this.tileY(i) })), 'visitor');
    if (!path) {
      return false;
    }
    v.who = 'visitor';
    this.takePath(v, path);
    return true;
  },
  // Walk this way, and sit down if it ends on a chair.
  takePath(v, path) {
    this.leaveSeat(v);
    v.path = path;
    const end = path.length > 0 ? this.tileIndex(path[path.length - 1].x, path[path.length - 1].y) : this.tileIndex(v.tileX, v.tileY);
    if (this.buildings[end] && !BUILDINGS[this.buildings[end]].walk) {
      v.seat = end;
      this.taken[end] = v.id;
    }
  },
  // Where a visitor can be in a room: the free chairs, or else any free tile.
  visitorSpots(room) {
    const chairs = room.tiles.filter((i) => ['chair', 'table', 'sofa'].includes(this.buildings[i]) && !this.taken[i]);
    return chairs.length > 0 ? chairs : room.tiles.filter((i) => !this.buildings[i]);
  },

  // Where they wait: in the Secure Entrance closest to the room they want to,
  // or outside, next to the front door.
  waitingSpots(goal) {
    const map = goal ? this.distanceMap('room-' + goal.id, () => goal.tiles) : null;
    const far = (room) => (map ? Math.min(...room.tiles.map((i) => map[i])) : 0);
    const entrances = this.roomsFor('secure').filter((r) => this.canReachRoom(r)).sort((a, b) => far(a) - far(b));
    if (entrances.length > 0) {
      return this.visitorSpots(entrances[0]);
    }
    const doors = this.fireExits().slice().sort((a, b) => b.tiles.length - a.tiles.length).slice(0, 1).flatMap((b) => b.doors);
    const away = (i) => Math.abs(this.tileX(i) - SCHOOL_PATH.left) + Math.abs(this.tileY(i) - MAP_HEIGHT);
    const door = doors.sort((a, b) => away(a) - away(b))[0];
    if (door === undefined) {
      return [this.tileIndex(SCHOOL_PATH.left, SCHOOL_PATH.top)];
    }
    // (A little to the side, so nobody has to walk around them.)
    const near = this.boxTiles(this.tileX(door) - 4, this.tileY(door) - 4, this.tileX(door) + 4, this.tileY(door) + 4)
      .filter((i) => !this.floors[i] && !this.buildings[i] && this.isWalkable(this.tileX(i), this.tileY(i)));
    const beside = near.filter((i) => { const d = this.tilesApart(i, door); return d >= 2 && d <= 3.5; });
    return shuffled(beside.length > 0 ? beside : near).slice(0, 3);
  },

  // Come in, to the first of these rooms they can get to alone. If there's none, they
  // wait for someone. Returns the room, or null.
  comeIn(v, rooms) {
    v.state = 'in';
    for (const room of rooms) {
      if (this.visitorArea()[room.tiles[0]] && this.walkAlone(v, this.visitorSpots(room))) {
        v.goal = room.id;
        return room;
      }
    }
    v.goal = rooms.length > 0 ? rooms[0].id : null;
    v.state = rooms.length > 0 ? 'wait' : 'in';
    if (!this.walkAlone(v, this.waitingSpots(rooms[0]))) {
      this.walkAlone(v, this.gateSpots());   // (a fence around the school: at the gate)
    }
    return null;
  },
  // Leave: alone if they may, or else with someone.
  goOut(v) {
    v.leaving = true;
    v.waitedSince = this.minute;
    this.leaveSeat(v);
    v.state = this.walkAlone(v, [this.tileIndex(SCHOOL_PATH.left + v.id % 2, MAP_HEIGHT - 1)]) ? 'in' : 'wait';
    if (v.state === 'wait') {
      v.path = [];
      v.asked = null;
    }
  },

  // ----- WALKING TOGETHER -----

  // The nearest one who can walk with them now, or null.
  findEscort(v) {
    return ESCORTS.flatMap((role) => this.staffAtWork(role)).filter((p) => p.here && !p.busy && !p.inProblem && !p.rest)
      .sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0] || null;
  },
  // person: someone on the staff, or the principal.
  startEscort(v, person) {
    this.endEscort(v);
    v.escort = person.isPrincipal ? 'principal' : person.id;
    v.fetched = false;
    person.leads = v.id;
    person.path = [];
    person.lookAgain = 0;
    if (!person.isPrincipal) {
      this.leaveSeat(person);
      person.busy = 'visitor';
    }
  },
  endEscort(v) {
    const person = this.escortOf(v);
    v.escort = null;
    v.fetched = false;
    if (person && person.leads === v.id) {
      person.leads = null;
      if (!person.isPrincipal) {
        person.busy = null;
        person.place = null;   // back to where they should be
      }
    }
  },
  escortOf(v) {
    return !v.escort ? null : v.escort === 'principal' ? this.principal : this.personById(v.escort);
  },

  // Every step, for a visitor with someone.
  updateEscort(v) {
    const e = this.escortOf(v);
    if (!e || !e.here || e.leads !== v.id) {   // (called away)
      this.endEscort(v);
      v.state = 'wait';
      v.path = [];
      return;
    }
    if (!v.fetched) {
      // First to the visitor.
      const at = this.tileIndex(v.tileX, v.tileY);
      this.keepUp(e, at);
      if (e.path.length === 0 && this.hasArrived(e)) {
        if (Math.hypot(e.x - v.x, e.y - v.y) > (PROBLEM_RULES.reach + 0.6) * TILE_SIZE || !this.leadAway(v, e)) {
          this.endEscort(v);   // no way
          v.asked = Math.floor(this.minute);
        }
      }
      return;
    }
    if (this.hasArrived(e) && this.hasArrived(v)) {
      this.endEscort(v);
      v.state = 'in';
      if (v.leaving) {
        this.goOut(v);
      }
    }
  },
  // They start walking: to the room the visitor wants to, or to the way out.
  leadAway(v, e) {
    const tiles = (list) => list.map((i) => ({ x: this.tileX(i), y: this.tileY(i) }));
    const room = this.rooms[v.goal];
    const goals = !v.leaving ? (room ? this.visitorSpots(room) : [])
      : this.roomsFor('secure').flatMap((r) => r.tiles).concat(this.fireExits().flatMap((b) => b.doors).flatMap((d) => this.around4(d).filter((n) => !this.floors[n])))
        .filter((i) => this.isOnStreet(i)).concat(this.gateSpots());
    const path = this.findPathToAny(v.tileX, v.tileY, tiles(goals), 'school');
    if (!path) {
      return false;
    }
    const end = path[path.length - 1] || { x: v.tileX, y: v.tileY };
    const at = this.tileIndex(end.x, end.y);
    const beside = this.spotsBy(at).filter((t) => this.tileIndex(t.x, t.y) !== at);
    const own = this.findPathToAny(e.tileX, e.tileY, beside, e.isPrincipal ? 'principal' : 'school');
    if (!own) {
      return false;
    }
    v.who = 'school';
    this.takePath(v, path);
    e.path = own;
    v.fetched = true;
    return true;
  },
  // Too far ahead of the other one? Then they stop for a moment.
  waitsForOther(person) {
    const v = person.visitor ? person : person.leads && this.visitors.find((o) => o.id === person.leads);
    if (!v || !v.fetched) {
      return false;
    }
    const other = person === v ? this.escortOf(v) : v;
    return !!other && Math.hypot(other.x - person.x, other.y - person.y) > ESCORT.together * TILE_SIZE && person.path.length < other.path.length;
  },

  // Still on the way to the place where they talk?
  isBroughtIn(v) {
    return !!v && !!v.visitor && !v.leaving && (v.state === 'wait' || !!v.escort || !this.hasArrived(v));
  },
});
