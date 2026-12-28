// bottom-bar.js - part of the school game (index.html lists every file).
//  The bar at the bottom: a button for each window and panel (BOTTOM_BUTTONS),
//  and a hint for the picked tool. (Methods of the UI scene.)

const BOTTOM_BAR = { height: 36 };

// The buttons, left to right:
//   key:    the key that does the same
//   action: what a click does;  on: is it picked now?;  show: is it there at all?
const BOTTOM_BUTTONS = [
  { label: 'Build', key: 'B', action: (ui) => ui.togglePanel('build'), on: (ui) => !!ui.panel && ui.panel.name === 'build' },
];

Object.assign(UIScene.prototype, {

  makeBottomBar() {
    const top = VIEW_HEIGHT - BOTTOM_BAR.height;
    // (Clickable, so a click between the buttons doesn't reach the map.)
    this.bottomBack = this.add.rectangle(VIEW_WIDTH / 2, top, 100, BOTTOM_BAR.height, THEME.color.panel, 0.92).setOrigin(0.5, 0).setInteractive();
    this.bottomButtons = BOTTOM_BUTTONS.map((def) => {
      const button = uiButton(this, 0, top + 6, def.label + ' (' + def.key + ')', () => def.action(this), { size: 'small', pad: { x: 7, y: 4 } });
      // (No keys while typing in a box, or in the menu.)
      this.input.keyboard.addKey(def.key, false).on('down', () => {
        if (!this.menuOpen && !this.typing && (!def.show || def.show(this))) {
          def.action(this);
        }
      });
      return { button: button, def: def, shown: null };
    });
    this.toolHint = uiText(this, VIEW_WIDTH / 2, top - 6, '', 'body', { backgroundColor: '#2e222fe6', padding: { x: 10, y: 4 } })
      .setOrigin(0.5, 1).setDepth(150);
  },

  // Every frame: which buttons there are, and which are picked.
  updateBottomBar() {
    let changed = false;
    for (const b of this.bottomButtons) {
      const shown = !b.def.show || b.def.show(this);
      if (shown !== b.shown) {
        b.shown = shown;
        b.button.setVisible(shown);
        changed = true;
      }
      paintButton(b.button, b.def.on && b.def.on(this) ? 'picked' : 'normal');
    }
    if (changed) {
      const row = this.bottomButtons.filter((b) => b.shown);
      const width = row.reduce((sum, b) => sum + b.button.width + THEME.gap, -THEME.gap);
      let x = Math.round((VIEW_WIDTH - width) / 2);
      for (const b of row) {
        b.button.setX(x);
        x += b.button.width + THEME.gap;
      }
      this.bottomBack.setSize(width + 14, BOTTOM_BAR.height);
      this.bottomBack.input.hitArea.setSize(width + 14, BOTTOM_BAR.height);
    }
    const tool = this.school.tool;
    this.toolHint.setVisible(tool !== null);
    if (tool) {
      this.toolHint.setText(TOOLS[tool].hint + ' Right-click to stop.');
      const panel = this.panel && PANELS[this.panel.name].bottom ? this.panel.height + 6 : 0;
      this.toolHint.setY(VIEW_HEIGHT - BOTTOM_BAR.height - 6 - panel);
    }
  },
});
