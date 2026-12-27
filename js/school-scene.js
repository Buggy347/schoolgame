// school-scene.js - part of the school game (index.html lists every file).
//  The school scene: the world. create() builds it, update() runs every
//  frame. Its other methods are added by map.js, camera.js and input.js,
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

    // Start in the middle of the map, at normal zoom (see camera.js).
    this.setViewZoom(1);
    this.cameras.main.centerOn(MAP_WIDTH * TILE_SIZE / 2, MAP_HEIGHT * TILE_SIZE / 2);

    this.setupControls();    // keyboard and mouse, see input.js

    // The UI scene: a see-through layer on top, for things that stay put on
    // screen (the Menu button, the pause menu).
    this.scene.launch('UI');
  }

  // And this every frame. "delta" is the time since the last frame, in ms
  // (about 16 at 60 frames a second).
  update(time, delta) {
    if (this.menuIsOpen()) {
      return;   // paused: the world stands still
    }
    this.moveCamera(delta);
  }

  // Is the pause menu open?
  menuIsOpen() {
    return this.scene.get('UI').menuOpen;
  }
}
