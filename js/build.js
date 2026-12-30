// build.js - part of the school game (index.html lists every file).
//  The build tools (TOOLS in data/buildings.js): picking one, dragging a line
//  or a box, and what that would change. Before opening day the change happens
//  at once; afterwards it goes into a plan for the crews (see plans.js).
//  (Methods of the school scene.)

const PREVIEW_COLORS = { good: 0x8fd3ff, bad: 0xe83b3b };

Object.assign(SchoolScene.prototype, {

  setupBuilding() {
    this.tool = null;   // the picked tool: a key of TOOLS, or null
    this.drag = null;   // the tile a drag started on: { x, y }, or null
    this.buildPreview = this.add.graphics().setDepth(7);
    this.priceTag = uiText(this, 0, 0, '', 'panelTitle', { backgroundColor: '#2e222fe6', padding: { x: 6, y: 3 } })
      .setDepth(8).setOrigin(0, 1).setVisible(false);
  },

  // Pick a tool, or put it away (null). Picking the same one again does too.
  setTool(tool) {
    const before = this.tool;
    this.tool = tool === this.tool ? null : tool;
    if (before !== this.tool && this.scene.get('UI').ready) {
      this.scene.get('UI').pageOld = true;   // (the picked one stands out)
    }
    this.drag = null;
  },

  // ----- WHAT THE PLAYER SEES -----
  // The tile as it will be: with the plan being drawn, if there is one.

  seen(i, key) {
    const planned = this.plannedChange(i);
    return planned && key in planned ? planned[key] : this[TILE_LAYERS[key]][i];
  },
  seenBuilding(i) {
    return this.seen(i, 'building');
  },

  // Every frame, with a tool picked: show what it would do, and do it once
  // the mouse button is let go (wherever the mouse is by then).
  updateBuilding() {
    this.buildPreview.clear();
    this.priceTag.setVisible(false);
    if (!this.tool) {
      return;
    }
    const pointer = this.input.activePointer;
    const end = this.tileUnderPointer(pointer);
    const tiles = this.toolTiles(end);
    if (TOOLS[this.tool].act === 'zone') {
      this.updateZoneTool(end, tiles, pointer);   // see zones.js
      return;
    }
    const result = this.toolChanges(this.tool, tiles);
    if (this.drag && !pointer.leftButtonDown()) {
      this.drag = null;
      this.useTool(result);
      return;
    }
    const price = result.temp ? (result.removes ? 0 : result.changes.length * BUILDINGS.tempwall.cost) : result.instant && result.removes ? 0 : this.changesPrice(result.changes);
    const planning = this.phase === 'planning';
    const refund = planning && result.removes;
    const tooMuch = !refund && !this.canAfford('construction', price);
    const good = new Set(result.changes.map(([i]) => i));
    // (The tools for whole rooms show those.)
    for (const i of result.show || tiles) {
      const fine = good.has(i) && !tooMuch;
      this.buildPreview.fillStyle(fine && !result.removes ? PREVIEW_COLORS.good : PREVIEW_COLORS.bad, good.has(i) ? 0.45 : 0.15)
        .fillRect(this.tileX(i) * TILE_SIZE + 1, this.tileY(i) * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    }
    const why = result.why || (tooMuch ? 'Too expensive: ' + moneyText(price) : '');
    if (why || result.changes.length > 0) {
      this.priceTag.setText(why || (refund ? 'Money back' : moneyText(price)))
        .setColor(why ? '#fca790' : THEME.color.title)
        .setScale(1 / this.viewZoom())
        .setPosition(end.x * TILE_SIZE + TILE_SIZE + 4, end.y * TILE_SIZE)
        .setVisible(true);
    }
  },

  // The tiles the tool covers, from where the drag started to "end" (only
  // "end" while nothing is dragged), as tile numbers.
  toolTiles(end) {
    const start = this.drag || end;
    const { shape, size } = TOOLS[this.tool];
    if (shape === 'stamp') {
      const x = clamp(end.x - Math.floor(size.width / 2), 0, MAP_WIDTH - size.width);
      const y = clamp(end.y - Math.floor(size.height / 2), 0, MAP_HEIGHT - size.height);
      return this.boxTiles(x, y, x + size.width - 1, y + size.height - 1);
    }
    let toX = end.x;
    let toY = end.y;
    if (shape === 'line') {
      // Straight across or straight down, whichever the mouse moved further.
      if (Math.abs(end.x - start.x) >= Math.abs(end.y - start.y)) {
        toY = start.y;
      } else {
        toX = start.x;
      }
    }
    return this.boxTiles(start.x, start.y, toX, toY);
  },

  // What a tool would do to these tiles: { changes: [[tile, change]...],
  // why: a text when it can't be done, removes: true for the Remove tool }.
  toolChanges(name, tiles) {
    const tool = TOOLS[name];
    if (tiles.some((i) => this.isBusyTile(i))) {
      return { changes: [], why: 'Another project is working here' };
    }
    if (tool.act === 'wing') {
      return this.wingChanges(tiles);
    }
    if (tool.act === 'portable') {
      return this.portableChanges(tiles);
    }
    if (tool.act === 'lunchtable') {
      return this.lunchTableChanges(tiles);
    }
    if (tool.act === 'remove') {
      return this.removeChanges(tiles);
    }
    if (tool.act === 'tempwall') {
      return this.tempWallChanges(tiles);
    }
    if (tool.act === 'fence') {
      return this.fenceChanges(tiles);
    }
    if (tool.act === 'room') {
      return this.zoneChanges(tiles, tool.use);
    }
    if (tool.act === 'furnish') {
      return this.furnishAllChanges(tiles);
    }
    const changes = [];
    for (const i of tiles) {
      const change = tool.cover ? this.coverChange(i, tool.cover) : this.placeChange(i, tool.build);
      if (change) {
        changes.push([i, change]);
      }
    }
    // (Floors on grass: they need a number, like a new building.)
    const slabs = changes.filter(([, c]) => c.floor === -1);
    if (slabs.length > 0) {
      this.withWing(slabs, 'new');
    }
    return { changes: changes, why: changes.length === 0 ? this.whyNot(tiles[0], tool) : '' };
  },

  whyNot(i, tool) {
    if (this.isSchoolPath(this.tileX(i), this.tileY(i))) {
      return 'The school path stays free';
    }
    if (tool.cover) {
      return 'It has this floor already';
    }
    if (!BUILDINGS[tool.build].wall) {
      return this.seen(i, 'floor') ? 'Something is in the way' : 'Needs a floor first (see Floors)';
    }
    return '';
  },

  // A floor: a new one on grass (with a roof over it), or another kind inside.
  coverChange(i, cover) {
    if (!this.seen(i, 'floor')) {
      if (this.isSchoolPath(this.tileX(i), this.tileY(i))) {
        return null;
      }
      const change = cover === 'vinyl' ? { floor: -1 } : { floor: -1, cover: cover };
      if (this.seenBuilding(i) === 'fence') {
        change.building = null;   // (a fence makes place)
      }
      return change;
    }
    const wall = this.seenBuilding(i) !== null && BUILDINGS[this.seenBuilding(i)].wall && this.seenBuilding(i) !== 'door';
    return !wall && (this.seen(i, 'cover') || 'vinyl') !== cover ? { cover: cover } : null;
  },

  // A cafeteria table with its benches: all of it, or nothing.
  lunchTableChanges(tiles) {
    const kindAt = (n) => LUNCH_TABLE.rows[Math.floor(n / LUNCH_TABLE.width)];
    if (tiles.some((i, n) => !this.placeChange(i, kindAt(n)))) {
      return { changes: [], why: 'Needs ' + LUNCH_TABLE.width + ' × ' + LUNCH_TABLE.height + ' free floor tiles' };
    }
    return { changes: tiles.map((i, n) => [i, { building: kindAt(n) }]) };
  },

  // ----- WHOLE ROOMS -----

  // The rooms a drag is about: the one it started in, and those that are
  // mostly inside the box. (So a hallway that's only touched stays one.)
  roomsUnder(tiles) {
    const box = new Set(tiles);
    const start = this.drag ? this.tileIndex(this.drag.x, this.drag.y) : tiles[0];
    const found = [];
    const seen = new Set();
    for (const i of tiles) {
      if (seen.has(i) || !this.seen(i, 'floor')) {
        continue;
      }
      const room = this.plannedRoomAt(i) || this.rooms[this.roomIdAt[i]];
      if (room) {
        room.tiles.forEach((t) => seen.add(t));
        if (room.tiles.includes(start) || room.tiles.filter((t) => box.has(t)).length > room.tiles.length / 2) {
          found.push(room);
        }
      }
    }
    return found;
  },

  // Make the rooms here into something (use: a key of ROOM_TYPES, null: a hallway).
  zoneChanges(tiles, use) {
    const rooms = this.roomsUnder(tiles);
    if (rooms.length === 0) {
      return { changes: [], why: tiles.some((i) => this.seen(i, 'floor')) ? 'Close it in with walls and a door first' : 'Lay a floor and draw walls first' };
    }
    const others = rooms.filter((r) => (r.use || null) !== use);
    if (others.some((r) => r.tiles.some((i) => this.isBusyTile(i)))) {
      return { changes: [], why: 'Another project is working here' };
    }
    return { changes: others.flatMap((r) => this.useChanges(r, use)), show: rooms.flatMap((r) => r.tiles),
      why: others.length === 0 ? (use ? 'It is that already' : 'It is a hallway already') : '' };
  },
  // Fill the rooms here with what they need.
  furnishAllChanges(tiles) {
    const rooms = this.roomsUnder(tiles).filter((r) => r.use);
    const changes = rooms.flatMap((r) => this.furnishChanges(r, r.use));
    return { changes: changes, show: rooms.flatMap((r) => r.tiles),
      why: rooms.length === 0 ? 'Say what this room is for first' : changes.length === 0 ? 'It has everything' : '' };
  },

  // ----- FENCES -----
  // Outside only. They stand at once, also after opening day.

  fenceChanges(tiles) {
    const free = tiles.filter((i) => !this.seen(i, 'floor') && !this.floors[i] && !this.seenBuilding(i) && !this.isSchoolPath(this.tileX(i), this.tileY(i)) &&
      !this.isSomeoneAt(this.tileX(i), this.tileY(i)));
    return { changes: free.map((i) => [i, { building: 'fence' }]), instant: true,
      why: free.length > 0 ? '' : this.floors[tiles[0]] ? 'A fence goes outside. Inside, use temporary walls' : this.whyNot(tiles[0], TOOLS.wall) || 'Something is in the way' };
  },
  placeFences(changes, removes) {
    const price = removes ? 0 : this.changesPrice(changes);
    if (!this.canAfford('construction', price)) {
      this.note('Too expensive');
      return false;
    }
    this.rememberStep(this.fenceStep(changes.map(([i]) => i), price));
    this.spend('construction', price);
    this.applyChanges(changes);
    playSound(this, 'click');
    this.scene.get('UI').pageOld = true;
    return true;
  },

  // Put a building on a tile: null if that's not possible.
  placeChange(i, kind) {
    const now = this.seenBuilding(i);
    const b = BUILDINGS[kind];
    if (now === kind || this.isSchoolPath(this.tileX(i), this.tileY(i))) {
      return null;
    }
    // Walls, windows and doors take each other's place. Nothing else does.
    if (now !== null && !(b.wall && BUILDINGS[now].wall)) {
      return null;
    }
    if (!b.wall && !this.seen(i, 'floor')) {
      return null;
    }
    // Not on top of someone, unless they can walk through it.
    if (this.phase === 'planning' && !b.walk && this.isSomeoneAt(this.tileX(i), this.tileY(i))) {
      return null;
    }
    return { building: kind };
  },

  // A new building, or a part added to one: a slab under the whole box, and
  // walls on its outline. Where there's a floor already, everything stays as it is.
  wingChanges(tiles) {
    const xs = tiles.map((i) => this.tileX(i));
    const ys = tiles.map((i) => this.tileY(i));
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    if (right - left + 1 < MIN_WING || bottom - top + 1 < MIN_WING) {
      return { changes: [], why: 'At least ' + MIN_WING + ' × ' + MIN_WING + ' tiles' };
    }
    if (tiles.some((i) => this.isSchoolPath(this.tileX(i), this.tileY(i)))) {
      return { changes: [], why: 'The school path stays free' };
    }
    const changes = [];
    for (const i of tiles) {
      if (this.seen(i, 'floor')) {
        continue;
      }
      const x = this.tileX(i);
      const y = this.tileY(i);
      const change = { floor: -1 };   // (-1: the wing gets its number when it's placed)
      // (No second wall where the wing leans against a wall that's there.)
      const open = (edge, dx, dy) => edge && !(this.isOnMap(x + dx, y + dy) && this.isWallKind(this.seenBuilding(this.tileIndex(x + dx, y + dy))) && this.seen(this.tileIndex(x + dx, y + dy), 'floor'));
      if (open(x === left, -1, 0) || open(x === right, 1, 0) || open(y === top, 0, -1) || open(y === bottom, 0, 1)) {
        if (this.phase === 'planning' && this.isSomeoneAt(x, y)) {
          return { changes: [], why: 'Someone is standing in the way' };
        }
        change.building = 'wall';
      }
      changes.push([i, change]);
    }
    return { changes: this.withWing(changes, 'new'), why: changes.length === 0 ? 'There is a floor here already' : '' };
  },

  // Give new slabs their number: that of the part next to them if it's from the same
  // year (it was built together), or a new number.
  withWing(changes, kind) {
    let wingId = 0;
    if (kind !== 'portable') {
      for (const [i] of changes) {
        const near = this.around4(i).map((n) => this.seen(n, 'floor')).find((id) => id && (this.wings[id]
          ? this.wings[id].kind === kind && this.wings[id].built === this.year : (this.plannedWings || {})[id] === kind));
        if (near) {
          wingId = near;
          break;
        }
      }
    }
    wingId = wingId || this.nextWingId;
    changes.forEach(([, c]) => {
      if (c.floor === -1) {
        c.floor = wingId;
        c.wingKind = kind;
      }
    });
    return changes;
  },

  // A ready-made classroom, with a door at the bottom.
  portableChanges(tiles) {
    if (tiles.some((i) => this.seen(i, 'floor') || this.seenBuilding(i) || this.isSchoolPath(this.tileX(i), this.tileY(i)) ||
        this.isSomeoneAt(this.tileX(i), this.tileY(i)))) {
      return { changes: [], why: 'Needs 9 × 8 tiles of open grass' };
    }
    const left = this.tileX(tiles[0]);
    const top = this.tileY(tiles[0]);
    const right = left + PORTABLE.width - 1;
    const bottom = top + PORTABLE.height - 1;
    const door = this.tileIndex(left + 4, bottom);
    const inside = tiles.filter((i) => this.tileX(i) > left && this.tileX(i) < right && this.tileY(i) > top && this.tileY(i) < bottom);
    const layout = this.furnishLayout(inside, [door], 'classroom');
    const changes = tiles.map((i) => {
      const isInside = inside.includes(i);
      const change = { floor: -1, prefab: true, building: i === door ? 'door' : isInside ? layout.get(i) || null : 'wall' };
      if (isInside) {
        change.use = 'classroom';
      }
      if (!isInside && this.tileY(i) === top && [2, 6].includes(this.tileX(i) - left)) {
        change.building = 'window';
      }
      return [i, change];
    });
    changes[0][1].cost = PRICES.portable;   // (the whole price is on its first tile)
    return { changes: this.withWing(changes, 'portable') };
  },

  // Remove: first what stands there; if nothing does, the floor itself.
  removeChanges(tiles) {
    const standing = tiles.filter((i) => this.seenBuilding(i));
    const fences = standing.filter((i) => this.buildings[i] === 'fence');
    if (fences.length > 0 && this.phase !== 'planning') {
      return { changes: fences.map((i) => [i, { building: null }]), removes: true, instant: true };   // (no crew needed)
    }
    if (standing.length > 0) {
      return { changes: standing.map((i) => [i, { building: null }]), removes: true };
    }
    const floor = tiles.filter((i) => this.seen(i, 'floor') && !this.isSomeoneAt(this.tileX(i), this.tileY(i)));
    return { changes: floor.map((i) => [i, { floor: 0 }]), removes: true };
  },

  // Do it. While planning: at once. Afterwards: into the plan.
  useTool(result) {
    if (result.changes.length === 0) {
      if (result.why) {
        this.note(result.why);
      }
      return false;
    }
    return this.placeChanges(result.changes, result);
  },

  // The one door every player's change goes through. opts: removes, temp, instant. Returns
  // true if it was done.
  placeChanges(changes, opts = {}) {
    if (this.phase !== 'planning' && opts.instant) {
      return this.placeFences(changes, opts.removes);
    }
    if (this.phase !== 'planning') {
      return opts.temp ? this.placeTemps(changes) : this.addToPlan(changes);
    }
    if (!opts.removes && !this.canAfford('construction', this.changesPrice(changes))) {
      this.note('Too expensive');
      return false;
    }
    this.rememberStep(this.schoolStep());   // see history.js
    this.makeWings(changes);
    this.applyChanges(changes);
    this.updatePlanningMoney();
    this.scene.get('UI').pageOld = true;
    playSound(this, 'click');
    return true;
  },
});
