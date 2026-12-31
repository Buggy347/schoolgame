// rooms.js - part of the school game (index.html lists every file).
//  Rooms: areas closed in by walls and doors, with a floor. They're worked
//  out from the map every time it changes. What the player wants a room for is
//  kept on its tiles (useAt), so a room that's split or joined keeps it.
//  (Methods of the school scene.)
//
//  this.rooms[id] = {
//    id, use (a key of ROOM_TYPES, or null: a hallway), number (12),
//    dirt (0 to 100: what lies on its floor, see trash.js),
//    ...and worked out again each time: tiles, doors, count ({ desk: 12 }),
//    seats (tile numbers), missing (texts), works, wing, water, middle
//  }

// What a room needs, in words: "whiteboard or teacher's easel".
function needName(kind) {
  const b = BUILDINGS[kind];
  return b.label.toLowerCase() + (b.or ? ' or ' + BUILDINGS[b.or].label.toLowerCase() : '');
}

Object.assign(SchoolScene.prototype, {

  findRooms() {
    const size = MAP_WIDTH * MAP_HEIGHT;
    const group = new Int32Array(size).fill(-1);
    const found = [];
    for (let start = 0; start < size; start++) {
      if (group[start] !== -1 || !this.floors[start] || this.isWallKind(this.buildings[start])) {
        continue;
      }
      // Fill this group, like paint: a list of tiles still to look at.
      const area = { tiles: [], doors: new Set(), walls: new Set(), open: false };
      const stack = [start];
      group[start] = found.length;
      while (stack.length > 0) {
        const i = stack.pop();
        area.tiles.push(i);
        for (const n of this.around4(i)) {
          if (this.isWallKind(this.buildings[n])) {
            (this.buildings[n] === 'door' ? area.doors : area.walls).add(n);
          } else if (!this.floors[n]) {
            area.open = true;   // a side without a wall: not a room
          } else if (group[n] === -1) {
            group[n] = found.length;
            stack.push(n);
          }
        }
      }
      found.push(area);
    }

    // Give every room its old id back: the biggest rooms choose first, and
    // take the id that most of their tiles had.
    const old = this.rooms;
    const oldIds = this.roomIdAt;
    this.rooms = {};
    this.roomIdAt = new Array(size).fill(0);
    found.sort((a, b) => b.tiles.length - a.tiles.length);
    for (const area of found) {
      if (area.open) {
        continue;
      }
      const best = mostCommon(area.tiles.map((i) => oldIds[i]).filter((id) => id && !this.rooms[id]));
      const room = (best && old[best]) || { id: this.nextRoomId++, dirt: 0 };
      room.use = mostCommon(area.tiles.map((i) => this.useAt[i]));
      room.tiles = area.tiles.sort((a, b) => a - b);
      room.doors = [...area.doors];
      room.walls = [...area.walls];
      this.rooms[room.id] = room;
      for (const i of room.tiles) {
        this.roomIdAt[i] = room.id;
        this.useAt[i] = room.use;
      }
      this.checkRoom(room);
    }
    this.tidySketches(old);   // see sketches.js
    this.numberRooms();
    this.countDirt();   // see trash.js
  },

  // Work out what's in a room, and what it still needs. look(tile, layer):
  // what is on a tile (a plan looks at what it will be, see plans.js).
  checkRoom(room, look = (i, key) => this[TILE_LAYERS[key]][i]) {
    room.count = {};
    let sumX = 0;
    let sumY = 0;
    for (const i of room.tiles) {
      sumX += this.tileX(i);
      sumY += this.tileY(i);
      const kind = look(i, 'building');
      if (kind) {
        room.count[kind] = (room.count[kind] || 0) + 1;
      }
    }
    room.count.window = room.walls.filter((i) => look(i, 'building') === 'window').length;
    room.middle = { x: Math.round(sumX / room.tiles.length), y: Math.round(sumY / room.tiles.length) };
    room.wing = mostCommon(room.tiles.map((i) => look(i, 'floor')));
    room.water = room.tiles.some((i) => look(i, 'pipes'));
    room.missing = [];
    const type = ROOM_TYPES[room.use];
    room.seats = [];
    if (type) {
      if (room.doors.length < (type.doors || 1)) {
        room.missing.push(type.doors ? type.doors + ' doors' : 'a door');
      } else if (type.doors && !room.doors.some((d) => this.around4(d).some((n) => !look(n, 'floor')))) {
        room.missing.push('a door to the outside');
      }
      if (room.tiles.length < type.minSize) {
        room.missing.push('more space (' + room.tiles.length + ' of ' + type.minSize + ' tiles)');
      }
      if (type.water && !room.water) {
        room.missing.push('water pipes');
      }
      for (const [kind, count] of Object.entries(type.needs)) {
        const or = BUILDINGS[kind].or;
        const lacks = count - (room.count[kind] || 0) - (room.count[or] || 0);
        if (lacks > 0) {
          room.missing.push(lacks + ' × ' + needName(kind));
        }
      }
      if (type.seat === 'floor') {
        // Standing room: every third free tile.
        room.seats = room.tiles.filter((i) => !look(i, 'building')).filter((i, n) => n % 3 === 0);
      } else if (type.seat) {
        room.seats = room.tiles.filter((i) => look(i, 'building') === type.seat);
      }
    }
    room.works = !!type && room.missing.length === 0;
  },

  // Room numbers: each kind counts from 1 (Class 1, Class 2...), and a room
  // keeps its number while it keeps its use.
  numberRooms() {
    const taken = {};
    const rooms = Object.values(this.rooms).filter((r) => r.use);
    for (const room of rooms) {
      const list = taken[room.use] = taken[room.use] || new Set();
      if (room.numberedFor !== room.use || list.has(room.number)) {
        room.number = 0;
      } else {
        list.add(room.number);
      }
    }
    for (const room of rooms) {
      if (!room.number) {
        let n = 1;
        while (taken[room.use].has(n)) {
          n++;
        }
        taken[room.use].add(n);
        room.number = n;
        room.numberedFor = room.use;
      }
    }
  },

  // ----- ASKING ABOUT ROOMS -----

  roomAt(x, y) {
    return this.isOnMap(x, y) ? this.rooms[this.roomIdAt[this.tileIndex(x, y)]] || null : null;
  },

  // Every working room of one kind that isn't closed for construction.
  roomsFor(use) {
    return Object.values(this.rooms).filter((r) => r.use === use && r.works && !this.isRoomClosed(r));
  },

  isRoomClosed(room) {
    return this.closedAt[room.tiles[0]] === 1 || !!(this.brokenRooms && this.brokenRooms[room.id]) || this.hasNoWater(room);
  },

  roomName(room) {
    if (!room) {
      return 'nowhere';
    }
    return room.use ? ROOM_TYPES[room.use].label + ' ' + room.number : HALL.label;
  },

  // How good a room is, as a list of { text, amount } (see causes.js).
  roomQualityCauses(room) {
    const causes = [];
    const add = (text, amount) => amount && causes.push({ text: text, amount: amount });
    for (const [kind, b] of Object.entries(BUILDINGS)) {
      if (b.nice && room.count[kind]) {
        add(b.label + (kind === 'window' ? 's' : ''), Math.min(room.count[kind], b.niceMax) * b.nice);
      }
    }
    const suited = room.tiles.filter((i) => COVERS[this.covers[i] || 'vinyl'].suits.includes(room.use || 'hall')).length;
    add('The right floor', suited > room.tiles.length / 2 ? 0.8 : 0);
    const space = room.seats.length > 0 ? room.tiles.length / room.seats.length : 0;
    add('Plenty of space', space >= 3.5 ? 0.8 : 0);
    add('Cramped', this.crampedAmount(room));
    add('Temporary walls', -Math.min(3, room.walls.filter((i) => this.buildings[i] === 'tempwall').length) * 0.5);
    add('Dirty', room.dirt > 40 ? -Math.round((room.dirt - 40) / 12 * 10) / 10 : 0);
    const mural = this.murals && this.murals.some((i) => room.tiles.includes(i) || room.walls.includes(i));
    add('A restored mural', mural ? 2 : 0);
    if (this.wingCauses) {
      causes.push(...this.wingCauses(room.wing));   // old, worn or broken (see wings.js)
    }
    return causes;
  },
  // How cramped a room is: 0, or points of quality below it.
  crampedAmount(room) {
    const type = ROOM_TYPES[room.use];
    if (!type) {
      return 0;
    }
    const space = room.seats.length > 0 && type.seat !== 'floor' ? room.tiles.length / room.seats.length : CRAMPED.seat;
    // (How much is missing: of the floor, or of the floor for each seat.)
    const lacks = Math.max(type.goodSize ? 1 - room.tiles.length / type.goodSize : 0, 1 - space / CRAMPED.seat);
    return lacks > 0 ? Math.round((CRAMPED.least + (CRAMPED.most - CRAMPED.least) * Math.min(1, lacks * 1.5)) * 10) / 10 : 0;
  },
  // What a list of rooms does to the mood of the people in them.
  crampedMood(rooms, share) {
    return rooms.length > 0 ? average(rooms.map((r) => this.crampedAmount(r))) * share : 0;
  },
  roomQuality(room) {
    return Phaser.Math.Clamp(sumCauses(this.roomQualityCauses(room)), ROOM_QUALITY.min, ROOM_QUALITY.max);
  },
});
