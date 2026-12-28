// build-bar.js - part of the school game (index.html lists every file).
//  The bar at the bottom: one button per tool (TOOLS in data/buildings.js),
//  and a hint for the picked one. (Methods of the UI scene.)

const BUILD_BAR = { height: 42, pad: 8 };

Object.assign(UIScene.prototype, {

  makeBuildBar() {
    const top = VIEW_HEIGHT - BUILD_BAR.height;
    // (Clickable, so a click between the buttons doesn't reach the map.)
    const back = this.add.rectangle(VIEW_WIDTH / 2, top, 100, BUILD_BAR.height, THEME.color.panel, 0.9).setOrigin(0.5, 0);

    let x = 0;
    this.toolButtons = Object.entries(TOOLS).map(([key, tool]) => {
      const button = uiButton(this, x, top + BUILD_BAR.pad, tool.label, () => this.school.setTool(key));
      x += button.width + THEME.gap;
      return { button: button, key: key };
    });
    // Now that we know how wide the row is: put it in the middle.
    const width = x - THEME.gap;
    for (const t of this.toolButtons) {
      t.button.x += Math.round((VIEW_WIDTH - width) / 2);
    }
    back.setSize(width + BUILD_BAR.pad * 2, BUILD_BAR.height).setInteractive();

    this.toolHint = uiText(this, VIEW_WIDTH / 2, top - 6, '', 'body', { backgroundColor: '#2e222fe6', padding: { x: 10, y: 5 } })
      .setOrigin(0.5, 1);
  },

  // Every frame: light up the picked tool, and show its hint.
  updateBuildBar() {
    const tool = this.school.tool;
    for (const t of this.toolButtons) {
      paintButton(t.button, t.key === tool ? 'picked' : 'normal');
    }
    this.toolHint.setVisible(tool !== null);
    if (tool) {
      this.toolHint.setText(TOOLS[tool].hint + ' Right-click to stop.');
    }
  },
});
