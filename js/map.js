// map.js - part of the school game (index.html lists every file).
//  The map: what is built on each tile, and drawing it. (Methods of the
//  school scene.)

// How each building looks: a function that draws it with the pen "g", with
// the tile's top-left corner at (x, y). "near(dx, dy)" tells what is built on
// a neighbouring tile.
const BUILDING_ART = {
  // A wall: light on top, with a dark edge on the sides where the wall ends.
  wall(g, x, y, near) {
    const joins = (dx, dy) => near(dx, dy) === 'wall' || near(dx, dy) === 'door';
    const T = TILE_SIZE;
    g.fillStyle(0xc7dcd0).fillRect(x, y, T, T);
    g.fillStyle(0x625565);
    if (!joins(0, -1)) g.fillRect(x, y, T, 3);
    if (!joins(0, 1)) g.fillRect(x, y + T - 3, T, 3);
    if (!joins(-1, 0)) g.fillRect(x, y, 3, T);
    if (!joins(1, 0)) g.fillRect(x + T - 3, y, 3, T);
  },
  // A door: a wooden panel across the opening. It turns to follow the walls.
  door(g, x, y, near) {
    const T = TILE_SIZE;
    const upright = near(0, -1) === 'wall' || near(0, 1) === 'wall';
    const across = near(-1, 0) === 'wall' || near(1, 0) === 'wall';
    g.fillStyle(0xab947a).fillRect(x, y, T, T);
    g.fillStyle(0x9e4539);
    if (upright && !across) {
      g.fillRect(x + 11, y, 10, T);
      g.fillStyle(0xf9c22b).fillRect(x + 14, y + T - 9, 4, 4);   // the handle
    } else {
      g.fillRect(x, y + 11, T, 10);
      g.fillStyle(0xf9c22b).fillRect(x + T - 9, y + 14, 4, 4);
    }
  },
  // A student desk with its chair: the student sits on the lower half.
  desk(g, x, y) {
    g.fillStyle(0x484a77).fillRect(x + 9, y + 17, 14, 13);      // chair
    g.fillStyle(0x9e4539).fillRect(x + 3, y + 3, 26, 13);       // desk: edge...
    g.fillStyle(0xe6904e).fillRect(x + 3, y + 3, 26, 11);       // ...and top
    g.fillStyle(0xffffff).fillRect(x + 12, y + 5, 8, 7);        // a sheet of paper
  },
};

Object.assign(SchoolScene.prototype, {

  // How the map gets on screen:
  //  - mapGraphics is a drawing pen. It's NOT shown directly, because a big
  //    drawing gets redrawn every frame, and that's slow for 4,800 tiles.
  //  - mapPicture is like a photo. We draw with the pen once, take a photo of
  //    the result, and only the photo is shown. That's fast.
  makeMapPicture() {
    // What is built on each tile: a key of BUILDINGS, or null. One long list,
    // row after row (see tileIndex).
    this.buildings = new Array(MAP_WIDTH * MAP_HEIGHT).fill(null);
    // Goes up by one each time something is built or removed. People who
    // couldn't get somewhere try again when it changes.
    this.mapVersion = 0;

    this.mapGraphics = this.make.graphics({}, false);   // false = not shown
    this.mapPicture = this.add.renderTexture(0, 0, MAP_WIDTH * TILE_SIZE, MAP_HEIGHT * TILE_SIZE)
      .setOrigin(0, 0);   // position it by its top-left corner
    // Sharp pixels when zoomed in, not blurred.
    this.mapPicture.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.drawMap();
  },

  // Draw the whole map again and retake the photo. Call it when a tile changes.
  drawMap() {
    const g = this.mapGraphics;
    g.clear();
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        g.fillStyle(this.isSchoolPath(x, y) ? SCHOOL_PATH.color : GRASS_COLORS[(x + y) % 2]);
        g.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        const building = this.buildingAt(x, y);
        if (building) {
          BUILDING_ART[building](g, x * TILE_SIZE, y * TILE_SIZE, (dx, dy) => this.buildingAt(x + dx, y + dy));
        }
      }
    }
    this.mapPicture.clear();
    this.mapPicture.draw(g);
  },

  // ----- ASKING ABOUT TILES -----

  isOnMap(x, y) {
    return x >= 0 && y >= 0 && x < MAP_WIDTH && y < MAP_HEIGHT;
  },

  // A tile's place in the long list "buildings".
  tileIndex(x, y) {
    return y * MAP_WIDTH + x;
  },

  // What is built there: a key of BUILDINGS, or null.
  buildingAt(x, y) {
    return this.isOnMap(x, y) ? this.buildings[this.tileIndex(x, y)] : null;
  },

  // Can people walk through this tile?
  isWalkable(x, y) {
    if (!this.isOnMap(x, y)) {
      return false;
    }
    const building = this.buildingAt(x, y);
    return building === null || BUILDINGS[building].walk;
  },

  isSchoolPath(x, y) {
    return x >= SCHOOL_PATH.left && x <= SCHOOL_PATH.right && y >= SCHOOL_PATH.top;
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
