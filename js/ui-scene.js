// ui-scene.js - part of the school game (index.html lists every file).
//  The UI scene: everything that stays put on screen. A see-through layer on
//  top of the school, with its own camera that never moves, like a sticker on
//  the camera lens. top-bar.js, build-bar.js and pause-menu.js add their
//  methods to it.

class UIScene extends Phaser.Scene {

  constructor() {
    super('UI');
  }

  create() {
    this.school = this.scene.get('School');   // the world, to ask and to steer

    useViewCamera(this);            // lay out in view pixels (see ui-kit.js)
    clickSounds(this);              // buttons click (see sound.js)
    fullscreenOnFirstClick(this);   // if the player keeps the game fullscreen

    this.makeTopBar();      // see top-bar.js
    this.makeBuildBar();    // see build-bar.js
    this.makePauseMenu();   // see pause-menu.js
  }

  // Every frame: show how things are now.
  update() {
    this.updateTopBar();
    this.updateBuildBar();
  }
}
