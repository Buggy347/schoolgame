// furnish.js - part of the school game (index.html lists every file).
//  "Auto Furnish" in the room window: fill a room with everything its kind needs,
//  with walking space in between. How each kind is filled: front, desk, fill...
//  in ROOM_TYPES. (Methods of the school scene.)

Object.assign(SchoolScene.prototype, {

  // Where furniture goes in a room of these tiles: a Map of tile -> building.
  furnishLayout(tiles, doors, use) {
    const type = ROOM_TYPES[use];
    const inRoom = new Set(tiles);
    const placed = new Map();
    const xs = tiles.map((i) => this.tileX(i));
    const ys = tiles.map((i) => this.tileY(i));
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const middle = (left + right) / 2;
    // Keep the tiles right by a door free.
    const keep = new Set();
    for (const door of doors) {
      this.around4(door).forEach((i) => keep.add(i));
    }
    const isFree = (x, y) => {
      const i = this.tileIndex(x, y);
      return inRoom.has(i) && !keep.has(i) && !placed.has(i);
    };
    const put = (kind, x, y) => placed.set(this.tileIndex(x, y), kind);
    // A room with more doors is also a way through: would something here cut
    // the way from one door to another?
    const parts = () => {
      const seen = new Set();
      let count = 0;
      for (const start of [...keep].filter((i) => inRoom.has(i) && !seen.has(i))) {
        if (seen.has(start)) {
          continue;
        }
        count++;
        const stack = [start];
        while (stack.length > 0) {
          const i = stack.pop();
          if (!seen.has(i) && inRoom.has(i) && !placed.has(i)) {
            seen.add(i);
            stack.push(...this.around4(i));
          }
        }
      }
      return count;
    };
    const splits = (i) => {
      if (doors.length < 2) {
        return false;
      }
      const before = parts();
      placed.set(i, 'wall');
      const after = parts();
      placed.delete(i);
      return after > before;
    };
    // One row, from its middle outward.
    const fillRow = (y, kinds) => {
      const row = [];
      for (let x = left; x <= right; x++) {
        row.push(x);
      }
      row.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
      for (const kind of kinds) {
        const x = row.find((c) => isFree(c, y) && !splits(this.tileIndex(c, y)));
        if (x === undefined) {
          return;
        }
        put(kind, x, y);
      }
    };

    // Where people can walk, coming in through the doors.
    const reach = () => {
      const reached = new Set();
      const stack = [...keep].filter((i) => inRoom.has(i));
      while (stack.length > 0) {
        const i = stack.pop();
        if (reached.has(i) || !inRoom.has(i) || placed.has(i)) {
          continue;
        }
        reached.add(i);
        stack.push(...this.around4(i));
      }
      return reached;
    };
    // Would this cut off a part of the room?
    const blocks = (kind, i) => {
      const before = inRoom.size - placed.size - reach().size;
      const lost = lonely().length;
      if (splits(i)) {
        return true;
      }
      placed.set(i, kind);
      const bad = inRoom.size - placed.size - reach().size > before || lonely().length > lost;
      placed.delete(i);
      return bad;
    };
    // The furniture nobody can get at.
    const lonely = () => {
      const reached = reach();
      return [...placed.keys()].filter((i) => !this.around4(i).some((n) => reached.has(n)));
    };

    fillRow(top, type.front || []);
    if (type.frontFill) {
      fillRow(top, new Array(right - left + 1).fill(type.frontFill));
    }
    if (type.desk) {
      const at = [Math.floor(middle) + 1, Math.floor(middle), Math.floor(middle) - 1].find((x) => isFree(x, top + 1) && !blocks('teacherdesk', this.tileIndex(x, top + 1)));
      if (at !== undefined) {
        put('teacherdesk', at, top + 1);
      }
    }
    if (type.bottom && bottom > top + 1) {
      fillRow(bottom, type.bottom);
    }
    if (type.side) {
      const y = Math.floor((top + bottom) / 2);
      [left, right].forEach((x) => isFree(x, y) && put(type.side, x, y));
    }
    if (type.fill) {
      // Two seats, then a way through, and so on. The last row stays free.
      for (let y = top + 2; y < bottom; y++) {
        for (let x = left; x <= right; x++) {
          if ((x - left) % 3 !== 0 && isFree(x, y) && !splits(this.tileIndex(x, y))) {
            put(type.fill, x, y);
          }
        }
      }
    }

    if (type.tables) {
      this.lunchTables(left, right, top + 2, bottom, isFree).forEach(([x, y]) => {
        for (let dy = 0; dy < LUNCH_TABLE.height; dy++) {
          for (let dx = 0; dx < LUNCH_TABLE.width; dx++) {
            put(LUNCH_TABLE.rows[dy], x + dx, y + dy);
          }
        }
      });
    }

    // Take out what nobody could walk to.
    for (const i of lonely()) {
      if (BUILDINGS[placed.get(i)].use) {
        placed.delete(i);
      }
    }
    // A small or odd room: what it can't do without goes wherever there's a
    // place for it that blocks nothing.
    for (const [kind, count] of Object.entries(type.needs)) {
      const has = () => [...placed.values()].filter((k) => k === kind).length;
      const spots = tiles.filter((i) => !keep.has(i) && !placed.has(i))
        .sort((a, b) => this.around4(a).filter((n) => inRoom.has(n)).length - this.around4(b).filter((n) => inRoom.has(n)).length);
      for (const i of kind === 'bench' || kind === 'cafetable' ? [] : spots) {
        if (has() >= count) {
          break;
        }
        if (!blocks(kind, i)) {
          placed.set(i, kind);
        }
      }
    }
    return placed;
  },

  // The top left corners of as many cafeteria tables as fit between these
  // rows, with a way around them.
  lunchTables(left, right, top, bottom, isFree) {
    let best = [];
    for (let shift = 0; shift <= LUNCH_TABLE.width; shift++) {
      const found = [];
      for (let y = top; y + LUNCH_TABLE.height - 1 <= bottom; y += LUNCH_TABLE.height + 1) {
        for (let x = left + shift; x + LUNCH_TABLE.width - 1 <= right;) {
          let fits = true;
          for (let dy = 0; dy < LUNCH_TABLE.height && fits; dy++) {
            for (let dx = 0; dx < LUNCH_TABLE.width && fits; dx++) {
              fits = isFree(x + dx, y + dy);
            }
          }
          if (fits) {
            found.push([x, y]);
          }
          x += fits ? LUNCH_TABLE.width + 1 : 1;
        }
      }
      // (As many as possible. Then the most even space at the sides.)
      const side = (list) => (list.length === 0 ? 0 : -Math.abs((Math.min(...list.map((t) => t[0])) - left) - (right - Math.max(...list.map((t) => t[0])) - LUNCH_TABLE.width + 1)));
      if (found.length > best.length || (found.length === best.length && side(found) > side(best))) {
        best = found;
      }
    }
    return best;
  },

  // The changes that furnish a room for a use: what's there and doesn't fit
  // goes, what's there and fits stays.
  furnishChanges(room, use) {
    const layout = this.furnishLayout(room.tiles, room.doors, use);
    const changes = [];
    for (const i of room.tiles) {
      const now = this.seenBuilding(i);
      const wanted = layout.get(i) || null;
      if (now !== wanted) {
        changes.push([i, { building: wanted }]);
      }
    }
    return changes;
  },
});
