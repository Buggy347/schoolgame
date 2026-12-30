// ui-scene.js - part of the school game (index.html lists every file).
//  The UI scene: everything that stays put on screen. A see-through layer on
//  top of the school, with its own camera that never moves, like a sticker on
//  the camera lens. The files after it in index.html add their methods to it.

class UIScene extends Phaser.Scene {

  constructor() {
    super('UI');
  }

  // keep: what was open before the window changed (see viewChanged).
  create(keep) {
    // (A scene that's started again keeps its fields: forget the old school's.)
    this.ready = false;
    this.newsLines = [];
    this.sideTexts = [];
    this.sideKey = '';
    this.noteTimer = null;
    this.hint = null;
    this.studentMenu = null;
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
    this.showOverlayMenu(false);   // see overlays.js
    if (keep && keep.panels) {
      keep.panels.forEach((p) => this.openPanel(p.name, p.args));
      if (keep.tool) {
        this.school.setTool(keep.tool);
      }
      if (keep.window) {
        this.openWindow(keep.window.name, keep.window.args);
      }
      if (keep.menu) {
        this.openMenu();
        this.showMenuPage(keep.menu);
      }
    } else if (this.school.phase === 'planning') {
      this.openPanel('checklist');
      this.openBuildAt(this.school.floors.some((f) => f) ? 'construction' : 'floors');   // (the first thing to do)
    }
  }

  // The browser window changed: lay everything out again, with the same
  // things open. (See refitGame in main.js.)
  viewChanged() {
    const open = (p) => p && { name: p.name, args: p.args };
    const keep = {
      panels: [open(this.panels.side), open(this.panels.bottom)].filter((p) => p), window: open(this.window),
      menu: this.menuOpen ? (this.menuPage === 'save' ? 'main' : this.menuPage) : null, tool: this.school.tool,
    };
    this.school.tool = null;   // (it's picked again: picking the same one twice puts it away)
    this.scene.restart(keep);
  }

  // Every frame: show how things are now.
  update() {
    this.updateTopBar();
    this.updateBottomBar();
    this.updateWindows();
    this.updateAlerts();
    this.updateOverlayMenu();
    this.updateStudentMenu();
    this.updateHints();
  }

  // Does something in front stop the game (the menu, a window)?
  isBlocking() {
    return this.menuOpen || this.window !== null;
  }
}
