// school-scene.js - part of the school game (index.html lists every file).
//  The school scene: the world. create() builds it, update() runs every
//  frame. Its other methods are added by the files after it in index.html,
//  with Object.assign(SchoolScene.prototype, { ... }): "add these functions,
//  as if they were written inside the class".
//
//  Time only goes by in step(): the tests call it directly, to play days in
//  seconds. Everything that's drawn is brought up to date in update().

const LONGEST_STEP = 100;   // ms of game time: a longer time is done in several steps

// What a new game starts with, and what goes by with time: the methods to
// run, in order. Each file adds its own.
const NEW_GAME_STEPS = ['makeTiles', 'startWings', 'startClock', 'startMoney', 'makePrincipal'];
// The names of everything that goes into a save (see save.js).
const SAVED = [];
const TIME_STEPS = ['advanceClock', 'updatePrincipal'];

class SchoolScene extends Phaser.Scene {

  constructor() {
    super('School');   // the scene's name, so other code can refer to it
  }

  // Phaser calls this first: load the files the game needs.
  preload() {
    loadSounds(this);   // (shared by all scenes, see sound.js)
  }

  // Then this, once for every game. data: { save } to go on from a save.
  create(data) {
    this.newGame();
    if (data && data.name) {
      this.schoolName = data.name;
    }
    if (data && data.save) {
      this.restore(data.save);   // see save.js
    }
    this.makeMapPicture();   // see map.js
    this.setupBuilding();    // see build.js

    // Start above the school path, zoomed out a bit (see camera.js).
    this.setViewZoom(START_ZOOM);
    this.cameras.main.centerOn(this.tileCenter(PRINCIPAL_START.x), this.tileCenter(PRINCIPAL_START.y - 9));

    this.setupControls();    // keyboard and mouse, see input.js

    // The UI scene: a see-through layer on top, for things that stay put on
    // screen (the bars, the windows, the pause menu).
    this.scene.launch('UI');
  }

  newGame() {
    this.schoolName = null;
    this.distanceMaps = new Map();
    this.watching = null;
    this.problemPictures = null;
    this.problemTip = null;
    this.problemMarks = null;
    this.problemHand = false;
    this.principalLine = null;
    for (const method of NEW_GAME_STEPS) {
      this[method]();
    }
  }

  // And this every frame. "delta" is the time since the last frame, in ms
  // (about 16 at 60 frames a second).
  update(time, delta) {
    if (this.menuIsOpen()) {
      return;   // the world stands still
    }
    // These work while the game is paused too.
    this.moveCamera(delta);
    this.updateBuilding();

    // Everything that takes time goes by game time: none while paused, more
    // at a higher speed.
    let ms = Math.min(delta, 250) * this.speed;
    while (ms > 0 && !this.menuIsOpen() && !this.asking()) {
      this.step(Math.min(ms, LONGEST_STEP));
      ms -= LONGEST_STEP;
    }
    this.showTrash();
    this.showPeople();
    this.showPrincipal();
    this.showProblems();
    this.showZones();
    this.showOverlay();
    this.drawOverlay();
  }

  // Let some game time go by.
  step(ms) {
    for (const method of TIME_STEPS) {
      this[method](ms);
    }
  }

  // Is the pause menu or a window open?
  menuIsOpen() {
    return this.scene.get('UI').isBlocking();
  }

  // A short note on screen.
  note(text) {
    const ui = this.scene.get('UI');
    if (ui.ready) {
      ui.showNote(text);
    }
  }
}
