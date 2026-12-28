// map.js - part of the school game (index.html lists every file).
//  Drawing the map: the ground, floors and buildings, the names of the rooms,
//  and the overlay on top (plans, closed areas). What is on the tiles:
//  tiles.js. How buildings look: building-art.js. (Methods of the school scene.)

Object.assign(SchoolScene.prototype, {

  // How the map gets on screen:
  //  - mapGraphics is a drawing pen. It's NOT shown directly, because a big
  //    drawing gets redrawn every frame, and that's slow for 4,800 tiles.
  //  - mapPicture is like a photo. We draw with the pen once, take a photo of
  //    the result, and only the photo is shown. That's fast.
  makeMapPicture() {
    this.mapGraphics = this.make.graphics({}, false);   // false = not shown
    this.mapPicture = this.add.renderTexture(0, 0, MAP_WIDTH * TILE_SIZE, MAP_HEIGHT * TILE_SIZE)
      .setOrigin(0, 0);   // position it by its top-left corner
    // Sharp pixels when zoomed in, not blurred.
    this.mapPicture.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.overlay = this.add.graphics().setDepth(3);   // plans and closed areas
    this.overlayOld = true;                           // it needs drawing again
    this.roomLabels = {};                             // room id -> its name on the map
    this.redrawMap();
  },

  // Draw the whole map again.
  redrawMap() {
    const all = [];
    for (let i = 0; i < MAP_WIDTH * MAP_HEIGHT; i++) {
      all.push(i);
    }
    this.drawTiles(all);
  },

  // Draw these tiles again, and the ones around them (walls join up with
  // their neighbours).
  drawTiles(tiles) {
    if (!this.mapPicture) {
      return;
    }
    const wanted = new Set(tiles);
    if (tiles.length < MAP_WIDTH * MAP_HEIGHT) {
      for (const i of tiles) {
        this.around8(i).forEach((n) => wanted.add(n));
      }
    }
    // In small batches: one very long drawing would be slow to photograph.
    const g = this.mapGraphics;
    g.clear();
    let count = 0;
    for (const i of wanted) {
      this.drawTile(g, i);
      if (++count % 1200 === 0) {
        this.mapPicture.draw(g);
        g.clear();
      }
    }
    this.mapPicture.draw(g);
  },

  drawTile(g, i) {
    const x = this.tileX(i);
    const y = this.tileY(i);
    const px = x * TILE_SIZE;
    const py = y * TILE_SIZE;
    const odd = (x + y) % 2;
    if (this.floors[i]) {
      artBox(g, COVERS[this.covers[i] || 'vinyl'].colors[odd], px, py, TILE_SIZE, TILE_SIZE);
    } else {
      artBox(g, this.isSchoolPath(x, y) ? SCHOOL_PATH.color : GRASS_COLORS[odd], px, py, TILE_SIZE, TILE_SIZE);
    }
    const kind = this.buildings[i];
    if (!kind) {
      return;
    }
    if (this.isForeign(i) && BUILDINGS[kind].wall) {
      // The old building next door: brick, with its doors and windows boarded up.
      BUILDING_ART.wall(g, px, py, (dx, dy) => this.buildingAt(x + dx, y + dy), kind === 'wall' ? 0x9e4539 : 0x6e2727);
      return;
    }
    const wing = this.wings[this.floors[i]];
    if (kind === 'wall' && wing && wing.kind === 'old') {
      BUILDING_ART.wall(g, px, py, (dx, dy) => this.buildingAt(x + dx, y + dy), 0xcd683d, 0x6e2727);
      return;
    }
    BUILDING_ART[kind](g, px, py, (dx, dy) => this.buildingAt(x + dx, y + dy));
  },

  // The overlay: what is planned but not built yet, and what is closed.
  // Drawn again only when something about it changed.
  drawOverlay() {
    if (!this.overlayOld) {
      return;
    }
    this.overlayOld = false;
    const g = this.overlay;
    g.clear();
    const box = (i, color, alpha) => g.fillStyle(color, alpha)
      .fillRect(this.tileX(i) * TILE_SIZE, this.tileY(i) * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    // Closed for construction: a warning shade.
    this.closedAt.forEach((closed, i) => {
      if (closed) {
        box(i, 0xf79617, 0.18);
      }
    });
    // Rooms that are for something but don't work yet: a red shade.
    for (const room of Object.values(this.rooms)) {
      if (room.use && !room.works) {
        room.tiles.forEach((i) => box(i, 0xe83b3b, 0.1));
      }
    }
    if (this.drawPlans) {
      this.drawPlans(g, box);   // see plans.js
    }
    this.showRoomLabels();
  },

  // Each room's name, in its middle.
  showRoomLabels() {
    const seen = new Set();
    for (const room of Object.values(this.rooms)) {
      if (!room.use || room.foreign) {
        continue;
      }
      seen.add(String(room.id));
      let label = this.roomLabels[room.id];
      if (!label) {
        label = uiText(this, 0, 0, '', 'small', { color: '#ffffff', stroke: '#2e222f', strokeThickness: 4, align: 'center' })
          .setOrigin(0.5, 0.5).setDepth(6.5).setAlpha(0.85);
        this.roomLabels[room.id] = label;
      }
      label.setText(ROOM_TYPES[room.use].short + ' ' + room.number)
        .setColor(room.works ? '#ffffff' : '#fca790')
        .setPosition(this.tileCenter(room.middle.x), this.tileCenter(room.middle.y));
    }
    for (const [id, label] of Object.entries(this.roomLabels)) {
      if (!seen.has(id)) {
        label.destroy();
        delete this.roomLabels[id];
      }
    }
  },
});
