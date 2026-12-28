// input.js - part of the school game (index.html lists every file).
//  The keyboard and mouse: what each key does (setupControls). A new key
//  also gets a line in CONTROLS (data/help.js). (Methods of the school scene.)

Object.assign(SchoolScene.prototype, {

  // Runs once, from create().
  setupControls() {
    // The arrow keys and W A S D move the camera (see moveCamera).
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');

    // Mouse wheel: zoom in and out. "deltaY" is how far the wheel turned:
    // positive when you roll it toward you (zoom out), negative away (zoom in).
    this.input.on('wheel', (pointer, objectsUnderPointer, deltaX, deltaY) => {
      if (!this.menuIsOpen()) {
        this.setViewZoom(this.viewZoom() - deltaY * 0.001);
      }
    });

    // The mouse buttons. (Clicks on the UI's buttons and panels don't get
    // here: Phaser gives them to the UI scene, which is on top.)
    this.input.mouse.disableContextMenu();   // no browser menu on a right-click
    this.input.on('pointerdown', (pointer) => {
      const tile = this.tileUnderPointer(pointer);
      if (pointer.button === 2) {
        // Right: put the tool away, or send the principal.
        if (this.tool) {
          this.setTool(null);
        } else {
          this.sendPrincipal(tile.x, tile.y);
        }
      } else if (pointer.button === 0 && this.tool) {
        this.drag = tile;   // left: start building (see updateBuilding in build.js)
      }
    });

    // Space: pause or carry on. 1, 2, 3: the speeds (GAME_SPEEDS).
    // ('down' runs once per press.)
    const speedKey = (key, action) => key.on('down', () => {
      if (!this.menuIsOpen()) {
        action();
      }
    });
    speedKey(this.cursors.space, () => this.togglePause());
    for (const choice of GAME_SPEEDS) {
      if (choice.key) {
        speedKey(this.input.keyboard.addKey(choice.key), () => this.setSpeed(choice.speed));
      }
    }

    // Esc: close the menu, or put the tool away, or else open the menu.
    this.input.keyboard.addKey('ESC').on('down', () => {
      const ui = this.scene.get('UI');
      if (ui.menuOpen) {
        ui.closeMenu();
      } else if (this.tool) {
        this.setTool(null);
      } else {
        ui.openMenu();
      }
    });
  },
});
