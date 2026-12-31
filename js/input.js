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
      if (!this.menuIsOpen() && !this.scene.get('UI').isOverPanel(pointer)) {
        this.setViewZoom(this.viewZoom() - deltaY * 0.001);
      }
    });

    // The mouse buttons. (Clicks on the UI's buttons and panels don't get
    // here: Phaser gives them to the UI scene, which is on top.)
    this.input.mouse.disableContextMenu();   // no browser menu on a right-click
    this.input.on('pointerdown', (pointer) => {
      const tile = this.tileUnderPointer(pointer);
      const ui = this.scene.get('UI');
      const closed = ui.closeStudentMenu();   // (a click next to it)
      // A click on an issue: send the principal. With the right button: a menu.
      const problem = this.problemUnder(pointer);
      if (problem && pointer.button === 2) {
        ui.openIssueMenu(problem);
        return;
      }
      if (problem) {
        this.respondTo(problem, true);
        return;
      }
      if (pointer.button === 2) {
        // Right: put the tool away, or send the principal.
        if (this.tool) {
          this.setTool(null);
        } else {
          // A student: what can the principal do? (Or right next to an incident: that's what was meant.)
          const student = this.studentAt(this.cameras.main.getWorldPoint(pointer.x, pointer.y));
          const i = this.tileIndex(tile.x, tile.y);
          const near = this.problems.find((p) => p.at === i);
          if (student) {
            ui.openStudentMenu(student);
          } else if (near) {
            this.respondTo(near, true);
          } else {
            this.principal.queue = [];   // (walking somewhere else: nothing waits in line any more)
            this.sendPrincipal(tile.x, tile.y, true);
          }
        }
      } else if (pointer.button === 0 && this.tool) {
        this.drag = tile;   // left: start building (see updateBuilding in build.js)
      } else if (pointer.button === 0 && !closed) {
        this.clickMap(tile, pointer);
      }
    });

    // Space: pause or carry on. 1 to 4: the speeds (GAME_SPEEDS).
    // ('down' runs once per press.)
    const speedKey = (key, action) => key.on('down', () => {
      if (!this.menuIsOpen() && !this.scene.get('UI').typing) {
        action();
      }
    });
    speedKey(this.cursors.space, () => this.togglePause());
    for (const choice of GAME_SPEEDS) {
      if (choice.key) {
        speedKey(this.input.keyboard.addKey(choice.key), () => this.setSpeed(choice.speed));
      }
    }

    // Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z): undo and redo (see history.js).
    this.input.keyboard.on('keydown', (event) => {
      const ui = this.scene.get('UI');
      if (!(event.ctrlKey || event.metaKey) || ui.menuOpen || ui.window || ui.typing) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) {
          this.redo();
        } else {
          this.undo();
        }
      }
    });

    // ` (left of the 1): the dev tools (see dev-tools.js).
    this.input.keyboard.on('keydown', (event) => {
      const ui = this.scene.get('UI');
      if (event.code === 'Backquote' && !event.repeat && !ui.menuOpen && !ui.typing) {
        ui.toggleWindow('dev');
      }
    });

    // Esc: close the menu, or put the tool away, or else open the menu.
    this.input.keyboard.addKey('ESC').on('down', () => {
      const ui = this.scene.get('UI');
      if (ui.menuOpen) {
        ui.closeMenu();
      } else if (ui.window) {
        if (!WINDOWS[ui.window.name].mustAnswer) {
          ui.closeWindow();
        }
      } else if (ui.closeStudentMenu()) {
        return;
      } else if (ui.overlayMenuOpen) {
        ui.showOverlayMenu(false);
      } else if (this.tool) {
        this.setTool(null);
      } else if (ui.panels.bottom) {
        ui.closePanel('bottom');
      } else if (ui.panels.side && !PANELS[ui.panels.side.name].noClose) {
        ui.closePanel('side');
      } else {
        ui.openMenu();
      }
    });
  },

  // A left-click on the map without a tool: a person's page, or the room's.
  clickMap(tile, pointer) {
    const ui = this.scene.get('UI');
    const at = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    if (this.clickPerson && this.clickPerson(at)) {
      return;
    }
    const i = this.tileIndex(tile.x, tile.y);
    const room = this.plannedRoomAt(i) || this.roomAt(tile.x, tile.y);   // (with the plan, if there is one)
    if (room || this.sketchAt(i)) {
      ui.openPanel('room', { tile: i });
    } else if (ui.isPanelOpen('room')) {
      ui.closePanel('side');
    }
  },
});
