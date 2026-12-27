// ui-scene.js - part of the school game (index.html lists every file).
//  The UI scene: everything that stays put on screen. A see-through layer on
//  top of the school, with its own camera that never moves, like a sticker on
//  the camera lens. pause-menu.js adds its methods to it.

class UIScene extends Phaser.Scene {

  constructor() {
    super('UI');
  }

  create() {
    useViewCamera(this);            // lay out in view pixels (see ui-kit.js)
    clickSounds(this);              // buttons click (see sound.js)
    fullscreenOnFirstClick(this);   // if the player keeps the game fullscreen

    // The Menu button does the same as Esc. (In fullscreen the browser uses
    // Esc itself, to leave fullscreen.)
    uiButton(this, 8, 8, 'Menu', () => this.openMenu());

    this.makePauseMenu();   // see pause-menu.js
  }
}
