// bottom-bar.js - part of the school game (index.html lists every file).
//  The bar at the bottom: a big tab with an icon for each part of the game
//  (BOTTOM_BUTTONS), and a hint for the picked tool. (Methods of the UI scene.)

const BOTTOM_BAR = { height: 58, tab: 124, tabHeight: 50 };   // tab: the widest a tab gets

// The tabs. Files add their own; "order" decides where:
//   key:    the key that does the same;  icon: a key of TAB_ICONS
//   action: what a click does;  on: is it picked now?;  show: is it there at all?
//   keyOnly: true: no tab, only the key;  gold: true: a tab that stands out
//   wide:   how much wider than the others (1.4), for a longer label
//   color:  its own colour;  badge: a function that gives a short yellow text ('' = none)
//   red:    a function that gives a number, shown in a red circle on the icon (0 = none)
const BOTTOM_BUTTONS = [
  { label: 'Construction', key: 'B', icon: 'build', order: 1, action: (ui) => ui.toggleConstruction(), on: (ui) => ui.isPanelOpen('build') },
];

// The icons: drawn with the pen "g", around the middle (0, 0), about 22 wide.
const TAB_ICONS = {
  // A crane.
  build(g) {
    artBox(g, 0xf9c22b, -7, -10, 4, 20);
    artBox(g, 0xf9c22b, -11, -10, 22, 4);
    artBox(g, 0xc7dcd0, 7, -6, 1.5, 7);
    artBox(g, 0xe6904e, 3, 1, 9, 7);
    artBox(g, 0xab947a, -11, 9, 12, 2.5);
  },
  // Three parts of a school in different colours.
  wings(g) {
    artBox(g, 0x4d9be6, -11, -9, 10, 18);
    artBox(g, 0x1ebc73, 1, -9, 10, 8);
    artBox(g, 0xf79617, 1, 1, 10, 8);
  },
  // PlusSchool: a screen with a white plus, and lines of records next to it.
  plus(g) {
    artBox(g, 0xffffff, -15, -11, 30, 21);
    artBox(g, 0x323353, -13, -9, 26, 17);
    artBox(g, 0xffffff, -4, 10, 8, 2);
    artBox(g, 0x8fd3ff, -7.5, -6, 3, 11);
    artBox(g, 0x8fd3ff, -11.5, -2, 11, 3);
    artBox(g, 0xf9c22b, 3, -6, 8, 2);
    artBox(g, 0xc7dcd0, 3, -2, 8, 2);
    artBox(g, 0xc7dcd0, 3, 2, 8, 2);
  },
  // Three bars.
  approval(g) {
    artBox(g, 0x1ebc73, -10, -9, 20, 5);
    artBox(g, 0xf9c22b, -10, -2, 14, 5);
    artBox(g, 0xe83b3b, -10, 5, 8, 5);
  },
  // A banknote.
  budget(g) {
    artBox(g, 0x239063, -12, -7, 24, 14);
    artBox(g, 0x91db69, -10, -5, 20, 10);
    g.fillStyle(0x239063).fillCircle(0, 0, 4);
  },
  // The sun, over an open door.
  start(g) {
    g.fillStyle(0xf79617).fillCircle(0, 0, 6.5);
    [[0, -11], [0, 9], [-11, 0], [9, 0], [-8, -8], [6, -8], [-8, 6], [6, 6]].forEach(([x, y]) => artBox(g, 0xf79617, x - (x ? 0 : 1), y - (y ? 0 : 1), 2.5, 2.5));
  },
};

Object.assign(UIScene.prototype, {

  makeBottomBar() {
    const top = this.bottomTop = VIEW_HEIGHT - BOTTOM_BAR.height;
    // (Clickable, so a click between the tabs doesn't reach the map.)
    this.add.rectangle(0, top, VIEW_WIDTH, BOTTOM_BAR.height, THEME.color.panel, 0.94).setOrigin(0, 0).setInteractive();
    this.add.rectangle(0, top, VIEW_WIDTH, 1, 0x625565).setOrigin(0, 0);
    this.bottomTabs = [];
    for (const def of BOTTOM_BUTTONS.slice().sort((a, b) => (a.order || 9) - (b.order || 9))) {
      // (No keys while typing in a box, or in the menu.)
      this.input.keyboard.addKey(def.key, false).on('down', (key, event) => {
        if (!(event && (event.ctrlKey || event.metaKey)) && !this.menuOpen && !this.typing && (!def.show || def.show(this))) {
          def.action(this);
        }
      });
      if (!def.keyOnly) {
        this.bottomTabs.push(this.makeTab(def));
      }
    }
    this.toolHint = uiText(this, VIEW_WIDTH / 2, top - 6, '', 'body', { backgroundColor: '#2e222fe6', padding: { x: 10, y: 4 } })
      .setOrigin(0.5, 1).setDepth(150);
  },

  makeTab(def) {
    const box = this.add.container(0, this.bottomTop + 4);
    const back = this.add.rectangle(0, 0, 10, BOTTOM_BAR.tabHeight, 0x625565).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    back.name = def.label;
    back.on('pointerdown', () => def.action(this));
    const icon = this.add.graphics();
    (TAB_ICONS[def.icon] || TAB_ICONS.plus)(icon);
    const label = uiText(this, 0, 29, def.label, 'panelTitle').setOrigin(0.5, 0);
    const key = uiText(this, 0, 2, def.key, 'small').setOrigin(1, 0);
    const badge = uiText(this, 3, -10, '', 'small', { plain: true, color: '#2e222f', backgroundColor: '#f9c22b', padding: { x: 4, y: 0 } }).setName('badge').setVisible(false);
    // (The red circle with a number, at the icon's top right.)
    const red = this.add.container(0, 7).setName('badge').setVisible(false);
    const redText = uiText(this, 0, 0, '', 'small', { plain: true, color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5, 0.5).setName('badge');
    red.add([this.add.circle(0, 0, 9, 0xe83b3b).setStrokeStyle(1.5, 0xffffff), redText]);
    box.add([back, icon, label, key, badge, red]);
    return { def: def, box: box, back: back, icon: icon, label: label, key: key, badge: badge, red: red, redText: redText, shown: null, look: null };
  },

  // Every frame: which tabs there are, and which are picked.
  updateBottomBar() {
    let changed = false;
    for (const t of this.bottomTabs) {
      const shown = !t.def.show || t.def.show(this);
      if (shown !== t.shown) {
        t.shown = shown;
        t.box.setVisible(shown);
        changed = true;
      }
      const look = t.def.gold ? 'gold' : t.def.on && t.def.on(this) ? 'picked' : 'normal';
      if (look !== t.look) {
        t.look = look;
        // (Picked: a gold edge. The gold tab is gold all over.)
        t.back.setFillStyle(look === 'gold' ? 0xf9c22b : look === 'picked' ? 0x6e5a1c : t.def.color || 0x45384a)
          .setStrokeStyle(look === 'picked' ? 2 : 1, look !== 'normal' ? 0xf9c22b : t.def.color ? 0x8fd3ff : 0x7f708a);
        t.back.paintState = look;
        t.label.setColor(look === 'gold' ? THEME.paint.picked.text : '#ffffff');
        t.key.setColor(look === 'gold' ? '#6e5a1c' : look === 'picked' || t.def.color ? '#ffffff' : THEME.color.dim);
      }
    }
    // (The badges: now and then is enough.)
    if (performance.now() > (this.badgesNext || 0)) {
      this.badgesNext = performance.now() + 900;
      for (const t of this.bottomTabs.filter((o) => o.def.badge)) {
        const text = t.def.badge(this);
        t.badge.setText(text).setVisible(text !== '');
      }
    }
    for (const t of this.bottomTabs.filter((o) => o.def.red && o.shown)) {
      const n = t.def.red(this);
      if (n !== t.redShown) {
        t.redShown = n;
        t.redText.setText(n > 9 ? '9+' : String(n));
        t.red.setVisible(n > 0);
      }
    }
    if (changed) {
      const row = this.bottomTabs.filter((t) => t.shown);
      const gap = 6;
      // (A gold tab has a longer label.)
      const share = (t) => (t.def.gold ? 1.5 : t.def.wide || 1);
      const shares = row.reduce((sum, t) => sum + share(t), 0);
      const width = Math.min(BOTTOM_BAR.tab, (VIEW_WIDTH - 12 - gap * (row.length - 1)) / shares);
      let x = (VIEW_WIDTH - width * shares - gap * (row.length - 1)) / 2;
      for (const t of row) {
        const w = width * share(t);
        t.box.setX(x);
        t.back.setSize(w, BOTTOM_BAR.tabHeight);
        t.back.input.hitArea.setSize(w, BOTTOM_BAR.tabHeight);
        t.icon.setPosition(w / 2, 17);
        t.red.setX(w / 2 + 15);
        t.label.setX(w / 2).setScale(1).setScale(Math.min(1, (w - 8) / t.label.width));
        t.key.setX(w - 5);
        x += w + gap;
      }
    }
    const tool = this.school.tool;
    if (tool !== this.hintTool) {
      this.hintTool = tool;
      this.sideOld = true;   // (the news on the left makes room for the line about the tool)
    }
    this.toolHint.setVisible(tool !== null);
    if (tool) {
      this.toolHint.setText(TOOLS[tool].hint + (this.school.canTurnTool() ? ' R turns it.' : '') + ' Right-click to stop.');
      this.toolHint.setY(this.bottomTop - 6 - this.bottomPanelHeight());
    }
  },

  // How much of the screen the panel above the bar takes.
  bottomPanelHeight() {
    return this.panels.bottom ? this.panels.bottom.height + 6 : 0;
  },
});
