// camera.js - part of the school game (index.html lists every file).
//  The camera: moving, zooming, and staying on the map. (Methods of the
//  school scene.)

Object.assign(SchoolScene.prototype, {

  // Move the camera while arrow keys or WASD are held down.
  moveCamera(delta) {
    const cam = this.cameras.main;
    // Distance to move this frame. "delta / 1000" turns milliseconds into
    // seconds. We divide by the zoom so that, zoomed in or out, the camera
    // seems to move at the same speed on screen.
    const distance = CAMERA_SPEED * (delta / 1000) / this.viewZoom();

    // Following someone (Find on map): until the player moves the camera, or
    // they leave.
    const keys = [this.cursors.left, this.cursors.right, this.cursors.up, this.cursors.down, ...Object.values(this.wasd)];
    if (this.watching && (!this.watching.here || keys.some((k) => k.isDown))) {
      this.watching = null;
    }
    if (this.watching) {
      cam.centerOn(this.watching.x, this.watching.y);
    }
    if (this.scene.get('UI').typing) {
      return;   // (those keys are letters now)
    }

    if (this.cursors.left.isDown || this.wasd.A.isDown)  { cam.scrollX -= distance; }
    if (this.cursors.right.isDown || this.wasd.D.isDown) { cam.scrollX += distance; }
    if (this.cursors.up.isDown || this.wasd.W.isDown)    { cam.scrollY -= distance; }
    if (this.cursors.down.isDown || this.wasd.S.isDown)  { cam.scrollY += distance; }
    // (The camera's bounds stop it from going past the map edges.)
  },

  // The player's zoom (1 = a tile is TILE_SIZE view pixels; MIN_ZOOM to
  // MAX_ZOOM). The camera's own zoom is this times SCREEN_ZOOM, because the
  // canvas is drawn at the screen's real size (see settings.js).
  viewZoom() {
    return this.cameras.main.zoom / SCREEN_ZOOM;
  },
  setViewZoom(zoom) {
    const cam = this.cameras.main;
    // (Never so far out that the map doesn't fill the screen.)
    const least = Math.max(MIN_ZOOM, VIEW_WIDTH / (MAP_WIDTH * TILE_SIZE), VIEW_HEIGHT / (MAP_HEIGHT * TILE_SIZE));
    cam.setZoom(Phaser.Math.Clamp(zoom, least, Math.max(least, MAX_ZOOM)) * SCREEN_ZOOM);
    cam.setBounds(0, 0, MAP_WIDTH * TILE_SIZE, MAP_HEIGHT * TILE_SIZE);
    this.filterMap();   // see map.js
  },

  // The window changed (see refitGame in main.js): look at the same place.
  viewWillChange() {
    const middle = this.cameras.main.midPoint;
    this.viewBefore = { zoom: this.viewZoom(), x: middle.x, y: middle.y };
  },
  viewChanged() {
    this.setViewZoom(this.viewBefore.zoom);
    this.cameras.main.centerOn(this.viewBefore.x, this.viewBefore.y);
    sharpenTexts(this.children.list);
  },
});
