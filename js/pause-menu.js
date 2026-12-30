// pause-menu.js - part of the school game (index.html lists every file).
//  The pause menu (Esc, or the Menu button): Resume, Save, Controls, Settings, Quit. One
//  window (uiModal) with a page for each; the window fits the page showing.
//  (Methods of the UI scene.)

// The menu's layout, in pixels inside its window: its width, where pages
// start (under the title), the room under them, the gap between stacked
// things, and the width of the big buttons.
const MENU = { width: 460, top: 70, bottom: 24, gap: 14, buttonWidth: 210 };

const CONTROLS_ROW = 24;   // the height of one row of the Controls page (less when the view is low)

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
      button('Save', () => { this.fillSavePage(); this.showMenuPage('save'); }),
      button('Controls', () => this.showMenuPage('controls')),
      button('Settings', () => this.showMenuPage('settings')),
      button('Save and quit', () => { autosaveNow(this); this.school.toStartScreen(); }),
    ];
    const mainBottom = stackCentred(mainItems, cx, MENU.top + 10, MENU.gap);
    main.add(mainItems);

    // Page 2: the controls, one row per entry of CONTROLS (data/help.js).
    const controls = this.add.container(0, 0);
    const row = Math.min(CONTROLS_ROW, (VIEW_HEIGHT - MENU.top - 90) / CONTROLS.length);
    CONTROLS.forEach(([key, what], i) => {
      const y = MENU.top - 8 + i * row;
      controls.add([
        uiText(this, 60, y, key, 'panelTitle'),
        uiText(this, 200, y, what, 'body'),
      ]);
    });
    const controlsBack = button('Back', () => this.showMenuPage('main'));
    const controlsBottom = stackCentred([controlsBack], cx, MENU.top + CONTROLS.length * row, 0);
    controls.add(controlsBack);

    // Page 3: the settings (see settings-menu.js).
    const settings = makeSettingsPage(this, cx, MENU.top + 10, () => this.showMenuPage('main'));
    const settingsBottom = MENU.top + 10 + settings.pageHeight;

    // Page 4: the save slots (filled when it's opened).
    this.savePage = this.add.container(0, 0);

    // Each page: its title, its things, and where it ends (to fit the window).
    this.menuPages = {
      main:     { title: 'PAUSED',   page: main,     bottom: mainBottom },
      controls: { title: 'Controls', page: controls, bottom: controlsBottom },
      settings: { title: 'Settings', page: settings, bottom: settingsBottom },
      save:     { title: 'Save', page: this.savePage, bottom: MENU.top + 3 * 58 + 50 },
    };
    this.menuWindow.container.add([main, controls, settings, this.savePage]);
  },

  // The three slots of the player: a click saves over what's there.
  fillSavePage() {
    this.savePage.removeAll(true);
    SAVE_SLOTS.filter((s) => !s.auto).forEach((slot, n) => {
      const y = MENU.top + n * 58;
      const save = openSlot(slot.key);
      const button = uiButton(this, 30, y, save ? 'Save over' : 'Save here', () => {
        const done = this.school.saveTo(slot.key);
        this.fillSavePage();
        this.showNote(done ? 'Saved' : 'Saving didn\'t work: the browser\'s storage is full or turned off');
      }, { width: 100 });
      this.savePage.add([button, uiText(this, 144, y, slot.name + ': ' + (save ? save.info + '\n' + new Date(save.time).toLocaleString() : 'empty'), 'small',
        { plain: true, wordWrap: { width: MENU.width - 164 } })]);
    });
    this.savePage.add(uiButton(this, MENU.width / 2, MENU.top + 3 * 58 + 10, 'Back', () => this.showMenuPage('main'),
      { size: 'large', pad: { x: 0, y: 7 }, width: MENU.buttonWidth, origin: [0.5, 0] }));
  },

  // Show one page of the menu (a key of menuPages). The window fits it.
  showMenuPage(name) {
    this.menuPage = name;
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
