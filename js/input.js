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

    // Esc: open or close the pause menu. ('down' runs once per press.)
    this.input.keyboard.addKey('ESC').on('down', () => {
      const ui = this.scene.get('UI');
      if (ui.menuOpen) {
        ui.closeMenu();
      } else {
        ui.openMenu();
      }
    });
  },
});
