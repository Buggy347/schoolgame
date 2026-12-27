// pause-menu.js - part of the school game (index.html lists every file).
//  The pause menu (Esc, or the Menu button): Resume, Controls, Settings. One
//  window (uiModal) with a page for each; the window fits the page showing.
//  (Methods of the UI scene.)

// The menu's layout, in pixels inside its window: its width, where pages
// start (under the title), the room under them, the gap between stacked
// things, and the width of the big buttons.
const MENU = { width: 460, top: 70, bottom: 24, gap: 14, buttonWidth: 210 };

const CONTROLS_ROW = 24;   // the height of one row of the Controls page

// Put things one under the other, centred on cx, from y down, "gap" apart
// (their origin is set to their top centre). Returns the y under the last.
function stackCentred(items, cx, y, gap) {
  for (const item of items) {
    item.setOrigin(0.5, 0).setPosition(cx, y);
    y += item.height + gap;
  }
  return y - gap;
}

Object.assign(UIScene.prototype, {

  // Build the menu once (hidden). Its pages take turns: main, controls and
  // settings. A new page is one more entry in menuPages.
  makePauseMenu() {
    this.menuOpen = false;
    // A window in the middle over a dark layer that catches every click
    // (ui-kit.js), drawn on top of all other UI. Pages go in its container.
    this.menuWindow = uiModal(this, { width: MENU.width, title: '' });
    this.menuWindow.layer.setVisible(false);
    const cx = MENU.width / 2;
    // A menu button: the same width for all, text centred.
    const button = (label, action) => uiButton(this, 0, 0, label, action,
      { size: 'large', pad: { x: 0, y: 7 }, width: MENU.buttonWidth });

    // Page 1: the main buttons.
    const main = this.add.container(0, 0);
    const mainItems = [
      button('Resume', () => this.closeMenu()),
      button('Controls', () => this.showMenuPage('controls')),
      button('Settings', () => this.showMenuPage('settings')),
    ];
    const mainBottom = stackCentred(mainItems, cx, MENU.top + 10, MENU.gap);
    main.add(mainItems);

    // Page 2: the controls, one row per entry of CONTROLS (data/help.js).
    const controls = this.add.container(0, 0);
    CONTROLS.forEach(([key, what], i) => {
      const y = MENU.top + i * CONTROLS_ROW;
      controls.add([
        uiText(this, 60, y, key, 'panelTitle'),
        uiText(this, 200, y, what, 'body'),
      ]);
    });
    const controlsBack = button('Back', () => this.showMenuPage('main'));
    const controlsBottom = stackCentred([controlsBack], cx, MENU.top + CONTROLS.length * CONTROLS_ROW + 16, 0);
    controls.add(controlsBack);

    // Page 3: the settings (see settings-menu.js).
    const settings = makeSettingsPage(this, cx, MENU.top + 10, () => this.showMenuPage('main'));
    const settingsBottom = MENU.top + 10 + settings.pageHeight;

    // Each page: its title, its things, and where it ends (to fit the window).
    this.menuPages = {
      main:     { title: 'PAUSED',   page: main,     bottom: mainBottom },
      controls: { title: 'Controls', page: controls, bottom: controlsBottom },
      settings: { title: 'Settings', page: settings, bottom: settingsBottom },
    };
    this.menuWindow.container.add([main, controls, settings]);
  },

  // Show one page of the menu (a key of menuPages). The window fits it.
  showMenuPage(name) {
    for (const [key, entry] of Object.entries(this.menuPages)) {
      entry.page.setVisible(key === name);
    }
    this.menuWindow.title.setText(this.menuPages[name].title);
    this.menuWindow.fit(this.menuPages[name].bottom + MENU.bottom);
  },

  // Open the menu. The world stands still while menuOpen is true (see
  // update in school-scene.js).
  openMenu() {
    if (this.menuOpen) {
      return;
    }
    this.menuOpen = true;
    playSound(this, 'open');
    this.showMenuPage('main');
    this.menuWindow.layer.setVisible(true);
  },

  // Close the menu and carry on.
  closeMenu() {
    this.menuOpen = false;
    this.menuWindow.layer.setVisible(false);
  },
});
