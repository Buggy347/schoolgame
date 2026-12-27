// map.js - part of the school game (index.html lists every file).
//  The map: for now only grass. (Methods of the school scene.)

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
    this.drawMap();
  },

  // Draw the whole map again and retake the photo. Call it when a tile changes.
  drawMap() {
    const g = this.mapGraphics;
    g.clear();
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        g.fillStyle(GRASS_COLORS[(x + y) % 2]);
        g.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
    this.mapPicture.clear();
    this.mapPicture.draw(g);
  },
});
