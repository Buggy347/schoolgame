// ui-scene.js - part of the school game (index.html lists every file).
//  The UI scene: everything that stays put on screen. A see-through layer on
//  top of the school, with its own camera that never moves, like a sticker on
//  the camera lens. The files after it in index.html add their methods to it.

class UIScene extends Phaser.Scene {

  constructor() {
    super('UI');
  }

  create() {
    // (A scene that's started again keeps its fields: forget the old school's.)
    this.ready = false;
    this.newsLines = [];
    this.sideTexts = [];
    this.sideKey = '';
    this.noteTimer = null;
    this.hint = null;
    this.input.keyboard.removeAllKeys(true);
    this.input.keyboard.removeAllListeners();
    this.input.removeAllListeners();
    this.school = this.scene.get('School');   // the world, to ask and to steer

    useViewCamera(this);            // lay out in view pixels (see ui-kit.js)
    clickSounds(this);              // buttons click (see sound.js)
    fullscreenOnFirstClick(this);   // if the player keeps the game fullscreen

    this.setupWindows();    // see windows.js
    this.setupTyping();     // see plusschool.js
    this.makeTopBar();      // see top-bar.js
    this.makeBottomBar();   // see bottom-bar.js
    this.makePauseMenu();   // see pause-menu.js
    this.ready = true;
    if (this.school.phase === 'planning') {
      this.openPanel('checklist');
    }
  }

  // Every frame: show how things are now.
  update() {
    this.updateTopBar();
    this.updateBottomBar();
    this.updateWindows();
    this.updateAlerts();
    this.updateHints();
  }

  // Does something in front stop the game (the menu, a window)?
  isBlocking() {
    return this.menuOpen || this.window !== null;
  }
}
