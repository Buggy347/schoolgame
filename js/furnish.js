// furnish.js - part of the school game (index.html lists every file).
//  "Furnish" in the room window: fill a room with everything its kind needs,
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
    // One row, from its middle outward.
    const fillRow = (y, kinds) => {
      const row = [];
      for (let x = left; x <= right; x++) {
        row.push(x);
      }
      row.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
      for (const kind of kinds) {
        const x = row.find((c) => isFree(c, y));
        if (x === undefined) {
          return;
        }
        put(kind, x, y);
      }
    };

    fillRow(top, type.front || []);
    if (type.frontFill) {
      fillRow(top, new Array(right - left + 1).fill(type.frontFill));
    }
    if (type.desk) {
      const at = [Math.floor(middle) + 1, Math.floor(middle), Math.floor(middle) - 1].find((x) => isFree(x, top + 1));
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
          if ((x - left) % 3 !== 0 && isFree(x, y)) {
            put(type.fill, x, y);
          }
        }
      }
    }

    // Take out what nobody could walk to.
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
    for (const [i, kind] of [...placed]) {
      if (BUILDINGS[kind].use && !this.around4(i).some((n) => reached.has(n))) {
        placed.delete(i);
      }
    }
    return placed;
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
