// school-scene.js - part of the school game (index.html lists every file).
//  The school scene: the world. create() builds it, update() runs every
//  frame. Its other methods are added by the files after it in index.html,
//  with Object.assign(SchoolScene.prototype, { ... }): "add these functions,
//  as if they were written inside the class".

class SchoolScene extends Phaser.Scene {

  constructor() {
    super('School');   // the scene's name, so other code can refer to it
  }

  // Phaser calls this first: load the files the game needs.
  preload() {
    loadSounds(this);   // (shared by all scenes, see sound.js)
  }

  // Then this, once.
  create() {
    this.makeMapPicture();   // see map.js
    this.startClock();       // see clock.js
    this.makePrincipal();    // see principal.js
    this.makeStudents();     // see students.js
    this.setupBuilding();    // see build.js

    // Start in the middle of the map, at normal zoom (see camera.js).
    this.setViewZoom(1);
    this.cameras.main.centerOn(MAP_WIDTH * TILE_SIZE / 2, MAP_HEIGHT * TILE_SIZE / 2);

    this.setupControls();    // keyboard and mouse, see input.js

    // The UI scene: a see-through layer on top, for things that stay put on
    // screen (the top bar, the build bar, the pause menu).
    this.scene.launch('UI');
  }

  // And this every frame. "delta" is the time since the last frame, in ms
  // (about 16 at 60 frames a second).
  update(time, delta) {
    if (this.menuIsOpen()) {
      return;   // paused: the world stands still
    }
    // These work while the game is paused too.
    this.moveCamera(delta);
    this.updateBuilding();

    // Everything that takes time goes by game time: none while paused, more
    // at a higher speed.
    const gameMs = delta * this.speed;
    if (gameMs > 0) {
      this.advanceClock(gameMs);
      this.updateStudents(gameMs);
      this.updatePrincipal(gameMs);
    }
    this.drawPrincipalLine();
  }

  // Is the pause menu open?
  menuIsOpen() {
    return this.scene.get('UI').menuOpen;
  }
}
