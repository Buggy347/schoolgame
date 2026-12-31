// sketches.js - part of the school game (index.html lists every file).
//  Planned zones: a room that's zoned before it's there. The player drags a box
//  on the grass or an open floor and says what it will be. It's free. Its panel and
//  its name on the map say what's missing: a floor, walls, a door... Once it's closed
//  in, the room gets that use by itself, and the planned zone is gone.
//  (Methods of the school scene. In the code: "sketches", because "zones" are wings.)
//
//  this.sketches[id] = { id, use (a key of ROOM_TYPES), tiles }

const SKETCH = {
  least: 4,     // tiles
  fits: 0.7,    // the closed-in room is this one if so much of it lies in the zone
};

Object.assign(SchoolScene.prototype, {

  startSketches() {
    this.sketches = {};
    this.nextSketchId = 1;
  },

  // The planned zone on a tile, or null.
  sketchAt(i) {
    return Object.values(this.sketches).find((z) => z.tiles.includes(i)) || null;
  },
  // Is this tile in a room that's for something already (also with the plan)?
  hasUse(i) {
    const room = this.rooms[this.roomIdAt[i]];
    const planned = this.plannedChange(i);
    return !!(room && room.use) || !!(planned && planned.use);
  },

  // ----- THE ZONING TOOLS (see zoneChanges in build.js) -----

  // What a drag that isn't about closed-in rooms would plan: { changes: [], zone or why, show }.
  sketchChanges(tiles, use) {
    const old = this.sketchAt(tiles[0]);
    if (tiles.length < SKETCH.least && old) {
      // A click on a planned zone: all of it gets this use.
      return old.use === use ? { changes: [], show: old.tiles, why: 'It is that already' }
        : { changes: [], show: old.tiles, zone: { use: use, tiles: old.tiles }, note: 'Make it: ' + ROOM_TYPES[use].label };
    }
    const free = tiles.filter((i) => !this.isSchoolPath(this.tileX(i), this.tileY(i)) && !this.hasUse(i));
    const xs = new Set(free.map((i) => this.tileX(i)));
    const ys = new Set(free.map((i) => this.tileY(i)));
    if (free.length < SKETCH.least || xs.size < 2 || ys.size < 2) {
      return { changes: [], why: 'Drag a box to plan a room here' };
    }
    const lacks = this.sketchLacks({ id: 0, use: use, tiles: free });
    return { changes: [], show: free, zone: { use: use, tiles: free },
      note: xs.size + ' × ' + ys.size + (lacks.length > 0 ? ', needs ' + listText(lacks) : '') };
  },

  // Plan a zone, or take some away (ids). Free, also after opening day.
  placeSketch(zone) {
    this.rememberSketches();
    // (Where another one was, this one takes its place.)
    const mine = new Set(zone.tiles);
    for (const other of Object.values(this.sketches)) {
      const left = other.tiles.filter((i) => !mine.has(i));
      this.keepSketch(other, left, other.tiles.length);
    }
    this.makeSketch(zone.use, zone.tiles);
    this.sketchesChanged(zone.tiles);
    return true;
  },
  removeSketches(ids) {
    this.rememberSketches();
    const tiles = ids.flatMap((id) => this.sketches[id].tiles);
    ids.forEach((id) => { delete this.sketches[id]; });
    this.sketchesChanged(tiles);
    return true;
  },
  makeSketch(use, tiles) {
    const id = this.nextSketchId++;
    this.sketches[id] = { id: id, use: use, tiles: tiles.slice() };
  },
  // Only these tiles are left of it. Less than half: then it's gone.
  keepSketch(sketch, left, before) {
    if (left.length < SKETCH.least || left.length < before / 2) {
      delete this.sketches[sketch.id];
    } else {
      sketch.tiles = left;
    }
  },
  rememberSketches() {
    this.rememberStep(this.phase === 'planning' ? this.schoolStep() : this.draftStep());   // see history.js
  },
  sketchesChanged(tiles) {
    // (What an opened-up room was for is forgotten: the zone says it now.)
    tiles.forEach((i) => { if (!this.roomIdAt[i]) this.useAt[i] = null; });
    this.overlayOld = true;
    this.scene.get('UI').pageOld = true;
    playSound(this, 'click');
  },

  // ----- IS IT A ROOM YET? -----

  // The space it's in, as it will be with the plan: { tiles, closed: walls all around it,
  // and not a lot bigger than the zone }.
  sketchSpace(sketch) {
    const mine = new Set(sketch.tiles.filter((i) => !this.isWallKind(this.seenBuilding(i))));
    const most = sketch.tiles.length / SKETCH.fits;
    const seen = new Set();
    let best = { tiles: [], inside: 0, closed: false };
    for (const start of mine) {
      if (seen.has(start)) {
        continue;
      }
      // Fill it, up to the walls. (Too big: it's open somewhere.)
      const tiles = [start];
      seen.add(start);
      for (let n = 0; n < tiles.length && tiles.length <= most; n++) {
        for (const i of this.around4(tiles[n])) {
          if (!seen.has(i) && !this.isWallKind(this.seenBuilding(i))) {
            seen.add(i);
            tiles.push(i);
          }
        }
      }
      if (tiles.length > most) {
        return { tiles: [...mine], closed: false };
      }
      const inside = tiles.filter((i) => mine.has(i)).length;
      if (inside > best.inside) {
        best = { tiles: tiles, inside: inside, closed: inside / tiles.length >= SKETCH.fits };
      }
    }
    // (Two zones in one space: a wall between them is still missing.)
    const shared = Object.values(this.sketches).some((o) => o.id !== sketch.id && o.tiles.filter((i) => best.tiles.includes(i)).length > o.tiles.length / 2);
    return best.closed && !shared ? best : { tiles: [...mine], closed: false };
  },
  // The room it will be, with the same fields as a real one (see rooms.js), for its panel.
  sketchRoom(sketch) {
    const space = this.sketchSpace(sketch);
    const walls = new Set();
    for (const i of new Set(sketch.tiles.concat(space.tiles))) {
      [i, ...this.around4(i)].filter((n) => this.isWallKind(this.seenBuilding(n))).forEach((n) => walls.add(n));
    }
    const isDoor = (i) => this.seenBuilding(i) === 'door';
    const room = { sketch: sketch, id: 'zone' + sketch.id, use: sketch.use, dirt: 0, number: 0, closed: space.closed,
      tiles: space.tiles.length > 0 ? space.tiles : sketch.tiles, doors: [...walls].filter(isDoor), walls: [...walls].filter((i) => !isDoor(i)) };
    room.floor = room.tiles.filter((i) => this.seen(i, 'floor')).length;
    this.checkRoom(room, (i, key) => this.seen(i, key));
    room.works = false;
    return room;
  },
  // Is a crew building it already?
  isSketchBusy(sketch) {
    return sketch.tiles.some((i) => this.isBusyTile(i));
  },
  // What has to be built before it's a room: ['a floor', 'walls', 'a door'].
  sketchLacks(sketch) {
    if (this.isSketchBusy(sketch)) {
      return [];
    }
    const room = this.sketchRoom(sketch);
    return [room.floor < room.tiles.length && 'a floor', !room.closed && 'walls', room.doors.length === 0 && 'a door'].filter((t) => t);
  },

  // ----- WHEN THE MAP CHANGES -----

  // After the player built something: the zones that are closed in now give their
  // room its use. (Part of the same step for Undo.)
  settleSketches() {
    for (const sketch of Object.values(this.sketches)) {
      const space = this.sketchSpace(sketch);
      const i = space.tiles[0];
      if (!space.closed || space.tiles.some((t) => !this.seen(t, 'floor') || this.isBusyTile(t))) {
        continue;
      }
      const room = this.plannedRoomAt(i) || this.rooms[this.roomIdAt[i]];
      if (!room || room.use) {
        continue;
      }
      let changes = this.useChanges(room, sketch.use);
      if (this.phase !== 'planning') {
        const before = this.historyOff;
        this.historyOff = true;
        this.placeLater(changes);
        this.historyOff = before;
        continue;
      }
      if (!this.canAfford('construction', this.changesPrice(changes))) {
        changes = changes.map(([t, c]) => [t, { use: c.use }]);   // (no money for its water pipes: the panel tells)
      }
      this.applyChanges(changes);
      this.updatePlanningMoney();
    }
  },

  // Called when the rooms were found again (see rooms.js). old: the rooms before.
  tidySketches(old) {
    if (!this.sketches) {
      return;
    }
    for (const sketch of Object.values(this.sketches)) {
      const used = (i) => { const room = this.rooms[this.roomIdAt[i]]; return !!room && !!room.use; };
      const left = sketch.tiles.filter((i) => !used(i));
      if (left.length < sketch.tiles.length) {
        const inside = (list) => list.filter((i) => !this.isWallKind(this.buildings[i])).length;
        this.keepSketch(sketch, inside(left) < inside(sketch.tiles) / 2 ? [] : left, 0);
      }
    }
    // A room that was opened up while planning (a wall is gone) is a zone again.
    if (this.phase === 'planning') {
      for (const room of Object.values(old).filter((r) => r.use && r.tiles && !this.rooms[r.id])) {
        const open = room.tiles.filter((i) => this.floors[i] && !this.roomIdAt[i] && !this.sketchAt(i));
        if (open.filter((i) => !this.isWallKind(this.buildings[i])).length > room.tiles.length / 2) {
          this.makeSketch(room.use, open);
        }
      }
    }
  },

  // ----- ON THE MAP -----

  // Its colour, with a line around it. (g: the overlay's pen)
  drawSketches(g) {
    for (const sketch of Object.values(this.sketches)) {
      const color = ROOM_COLORS[sketch.use];
      const mine = new Set(sketch.tiles);
      for (const i of sketch.tiles) {
        const x = this.tileX(i);
        const y = this.tileY(i);
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        g.fillStyle(color, 0.28).fillRect(px, py, TILE_SIZE, TILE_SIZE);
        const edge = (dx, dy) => !this.isOnMap(x + dx, y + dy) || !mine.has(this.tileIndex(x + dx, y + dy));
        g.fillStyle(color, 1);
        if (edge(0, -1)) g.fillRect(px, py, TILE_SIZE, 3);
        if (edge(0, 1)) g.fillRect(px, py + TILE_SIZE - 3, TILE_SIZE, 3);
        if (edge(-1, 0)) g.fillRect(px, py, 3, TILE_SIZE);
        if (edge(1, 0)) g.fillRect(px + TILE_SIZE - 3, py, 3, TILE_SIZE);
      }
    }
  },
});

// "a floor, walls and a door"
function listText(list) {
  return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
}

// ----- ITS PANEL (the room panel shows it, see room-panel.js) -----

function drawSketchPanel(page, args, school, sketch) {
  const room = school.sketchRoom(sketch);
  const type = ROOM_TYPES[sketch.use];
  const width = page.width - 20;
  const title = page.text(10, 7, type.label + ' (Zone)', 'panelTitle');
  title.setScale(Math.min(1, (page.width - 40) / title.width));
  let y = 26;
  const put = (text, extra) => {
    y += page.words(10, y, width, text, 'small', extra).height + 3;
  };
  put(type.text, { color: THEME.color.dim });
  const lacks = school.sketchLacks(sketch);
  put(lacks.length > 0 ? 'Not a room yet: it needs ' + listText(lacks) + '. Build them and it becomes one by itself. Click what\'s missing to get it:'
    : 'It becomes a room when the plan is built.', { color: lacks.length > 0 ? '#fca790' : '#8fd3ff' });
  if (school.isSketchBusy(sketch)) {
    return y + 6;
  }
  y = drawNeeds(page, y, school.roomNeeds(room));
  if (args.choosing) {
    page.text(10, y, 'Use it as', 'small', { color: THEME.color.title });
    return page.buttons(10, y + 17, width, Object.entries(ROOM_TYPES).map(([key, t]) => ({
      label: t.short, action: () => { if (key !== sketch.use) school.placeSketch({ use: key, tiles: sketch.tiles }); args.choosing = false; }, opts: { picked: key === sketch.use },
    }))) + 6;
  }
  return page.buttons(10, y + 2, width, [
    { label: 'Change use', action: () => { args.choosing = true; }, opts: {} },
    { label: 'Remove this zone', action: () => school.removeSketches([sketch.id]), opts: {} },
  ]) + 6;
}

NEW_GAME_STEPS.push('startSketches');
SAVED.push('sketches', 'nextSketchId');
