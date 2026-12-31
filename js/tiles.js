// tiles.js - part of the school game (index.html lists every file).
//  What is on every tile, and the ONE way to change it (applyChanges), used
//  by planning, crews and everything else. (Methods of the school scene.)
//
//  Each of these is one long list, row after row (see tileIndex):
//    buildings   what stands there: a key of BUILDINGS, or null
//    turns       which way it's turned: 0 to 3 quarter turns to the right (0: its
//                back is at the top)
//    floors      the number of the wing it belongs to (see wings.js), 0 = grass
//    covers      the floor covering: a key of COVERS, or null. Without a floor: 'paved' is
//                a path outside
//    pipes       1 = there are water pipes
//    useAt       what the player wants the room for: a key of ROOM_TYPES, or null
//    roomIdAt    the room it's in (see rooms.js), 0 = none
//    closedAt    1 = closed for construction: only crews and the principal go in
//
//  A CHANGE is an object with only what's new: { building: 'wall' },
//  { floor: 3 }, { cover: 'wood' }, { pipes: 1 }, { use: 'lab' }. A building
//  can come with a turn: { building: 'sofa', turn: 2 }.

const TILE_LAYERS = { building: 'buildings', turn: 'turns', floor: 'floors', cover: 'covers', pipes: 'pipes', use: 'useAt' };

Object.assign(SchoolScene.prototype, {

  makeTiles() {
    const size = MAP_WIDTH * MAP_HEIGHT;
    this.buildings = new Array(size).fill(null);
    this.turns = new Array(size).fill(0);
    this.floors = new Array(size).fill(0);
    this.covers = new Array(size).fill(null);
    this.pipes = new Array(size).fill(0);
    this.useAt = new Array(size).fill(null);
    this.roomIdAt = new Array(size).fill(0);
    this.closedAt = new Array(size).fill(0);
    this.rooms = {};
    this.pavedList = null;
    this.nextRoomId = 1;
    // Goes up by one each time something changes. People who couldn't get
    // somewhere try again, and distance maps are worked out again.
    this.mapVersion = 0;
  },

  // changes: a list of [tile number, change]. All of them at once, then the
  // rooms and the picture are brought up to date.
  applyChanges(changes) {
    for (const [i, change] of changes) {
      if ('building' in change) {
        this.turns[i] = 0;
      }
      if (change.floor > 0 && this.isPaved(i)) {
        this.covers[i] = null;   // (a building takes the place of a path)
      }
      for (const [key, value] of Object.entries(change)) {
        if (TILE_LAYERS[key]) {
          this[TILE_LAYERS[key]][i] = value;
        }
      }
      if (change.floor === 0) {
        this.covers[i] = null;
        this.pipes[i] = 0;
        this.useAt[i] = null;
        this.zoneAt[i] = 0;
        this.zonesOld = true;
      }
    }
    this.mapChanged(changes.map(([i]) => i));
  },

  // Tiles changed: count the version up, find the rooms again, and redraw.
  mapChanged(tiles) {
    this.mapVersion++;
    this.findRooms();
    this.drawTiles(tiles);
    this.overlayOld = true;
    if (this.phase === 'planning') {
      this.scheduleOld = true;   // (see hiring.js)
    } else if (this.phase === 'school' && this.lessons) {
      this.checkLessonRooms();
    }
  },

  // ----- ASKING ABOUT TILES -----

  isOnMap(x, y) {
    return x >= 0 && y >= 0 && x < MAP_WIDTH && y < MAP_HEIGHT;
  },

  // A tile's place in the long lists, and back.
  tileIndex(x, y) {
    return y * MAP_WIDTH + x;
  },
  tileX(i) {
    return i % MAP_WIDTH;
  },
  tileY(i) {
    return Math.floor(i / MAP_WIDTH);
  },

  // The tiles next to tile i: 4 (up, down, left, right) or all 8 around it.
  around4(i) {
    return this.aroundTile(i, 4);
  },
  around8(i) {
    return this.aroundTile(i, 8);
  },
  aroundTile(i, count) {
    const x = i % MAP_WIDTH;
    const y = (i - x) / MAP_WIDTH;
    const list = [];
    for (let k = 0; k < count; k++) {
      const nx = x + STEPS[k].dx;
      const ny = y + STEPS[k].dy;
      if (nx >= 0 && ny >= 0 && nx < MAP_WIDTH && ny < MAP_HEIGHT) {
        list.push(ny * MAP_WIDTH + nx);
      }
    }
    return list;
  },

  // Every tile of a box, corners included.
  boxTiles(x0, y0, x1, y1) {
    const tiles = [];
    for (let y = Math.max(0, Math.min(y0, y1)); y <= Math.min(MAP_HEIGHT - 1, Math.max(y0, y1)); y++) {
      for (let x = Math.max(0, Math.min(x0, x1)); x <= Math.min(MAP_WIDTH - 1, Math.max(x0, x1)); x++) {
        tiles.push(this.tileIndex(x, y));
      }
    }
    return tiles;
  },

  buildingAt(x, y) {
    return this.isOnMap(x, y) ? this.buildings[this.tileIndex(x, y)] : null;
  },

  // Does this building close in a room?
  isWallKind(kind) {
    return kind !== null && kind !== undefined && BUILDINGS[kind].wall === true;
  },

  // The step { dx, dy } in a turned building's own directions: which way is that on the map?
  turnStep(dx, dy, turn) {
    for (let n = 0; n < turn; n++) {
      [dx, dy] = [-dy, dx];
    }
    return { dx: dx, dy: dy };
  },
  // The tile behind a building that's turned this way.
  tileBehind(i, turn) {
    const step = this.turnStep(0, -1, turn);
    const x = this.tileX(i) + step.dx;
    const y = this.tileY(i) + step.dy;
    return this.isOnMap(x, y) ? this.tileIndex(x, y) : -1;
  },

  isSchoolPath(x, y) {
    return x >= SCHOOL_PATH.left && x <= SCHOOL_PATH.right && y >= SCHOOL_PATH.top;
  },

  // A path the player made, outside?
  isPaved(i) {
    return !this.floors[i] && this.covers[i] === 'paved';
  },
  // All of them (a list of tile numbers).
  pavedTiles() {
    if (!this.pavedList || this.pavedList.version !== this.mapVersion) {
      this.pavedList = { version: this.mapVersion, tiles: this.covers.map((c, i) => i).filter((i) => this.isPaved(i) && !this.buildings[i]) };
    }
    return this.pavedList.tiles;
  },

  // The middle of a tile, in pixels (for x and for y).
  tileCenter(tileNumber) {
    return tileNumber * TILE_SIZE + TILE_SIZE / 2;
  },

  // The tile under the mouse, kept inside the map.
  tileUnderPointer(pointer) {
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return {
      x: Phaser.Math.Clamp(Math.floor(world.x / TILE_SIZE), 0, MAP_WIDTH - 1),
      y: Phaser.Math.Clamp(Math.floor(world.y / TILE_SIZE), 0, MAP_HEIGHT - 1),
    };
  },
});

SAVED.push('buildings', 'turns', 'floors', 'covers', 'pipes', 'useAt', 'roomIdAt', 'closedAt', 'nextRoomId');
