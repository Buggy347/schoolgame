// start-scene.js - part of the school game (index.html lists every file).
//  The start screen: a new school, going on with one, and the settings.

class StartScene extends Phaser.Scene {

  constructor() {
    super('Start');
  }

  preload() {
    loadSounds(this);
  }

  // keep: what was typed and which page was open, before the window changed.
  create(keep) {
    this.layer = null;   // (a scene that's started again keeps its fields)
    useViewCamera(this);
    clickSounds(this);
    fullscreenOnFirstClick(this);
    this.args = { name: keep && keep.name !== undefined ? keep.name : pick(SCHOOL_NAMES) };
    this.typing = { args: this.args, key: 'name', max: 26 };
    this.page = (keep && keep.page) || 'main';
    this.input.keyboard.on('keydown', (event) => {
      if (this.page === 'main' && event.key === 'Enter') {
        this.startNew();
      } else if (this.page === 'main' && typeKey(this.typing, event)) {
        this.draw();
      }
    });
    // The cursor in the name box blinks.
    this.time.addEvent({ delay: 530, loop: true, callback: () => { if (this.cursor && this.cursor.scene) this.cursor.setVisible(!this.cursor.visible); } });
    this.events.once('shutdown', () => this.input.keyboard.removeAllListeners('keydown'));
    this.drawBackground();
    this.draw();
  }

  // The window changed: everything again, for the new size (see main.js).
  viewWillChange() {}
  viewChanged() {
    this.scene.restart({ name: this.args.name, page: this.page });
  }

  // Grass, with a little school on it.
  drawBackground() {
    const g = this.add.graphics();
    const size = TILE_SIZE;
    for (let y = 0; y * size < VIEW_HEIGHT; y++) {
      for (let x = 0; x * size < VIEW_WIDTH; x++) {
        artBox(g, GRASS_COLORS[(x + y) % 2], x * size, y * size, size, size);
      }
    }
    const left = Math.floor(VIEW_WIDTH / size / 2) - 8;
    const top = Math.floor(VIEW_HEIGHT / size) - 5;
    const plan = ['WWWWNWWWWNWWWWWWW', 'W.bep.W.be.WttttW', 'Wd.d.dWd.d.W....W', 'W.....D....D....W', 'WWWWWWWWDWWWWWWWW'];
    const kinds = { W: 'wall', N: 'window', D: 'door', b: 'board', e: 'boardend', p: 'plant', d: 'desk', t: 'table' };
    plan.forEach((row, y) => [...row].forEach((c, x) => {
      const px = (left + x) * size;
      const py = (top + y) * size;
      artBox(g, COVERS.vinyl.colors[(x + y) % 2], px, py, size, size);
      if (kinds[c]) {
        BUILDING_ART[kinds[c]](g, px, py, (dx, dy) => kinds[(plan[y + dy] || '')[x + dx]] || null);
      }
    }));
  }

  // (Called again whenever something changes.)
  draw() {
    if (this.layer) {
      this.layer.destroy();
    }
    this.layer = this.add.container(0, 0);
    this.cursor = null;
    const width = 420;
    const cx = VIEW_WIDTH / 2;
    if (this.page === 'settings') {
      const settings = makeSettingsPage(this, width / 2 + 30, 60, () => { this.page = 'main'; this.draw(); });
      const win = uiWindow(this, { x: cx - width / 2 - 30, y: 60, width: width + 60, height: settings.pageHeight + 80, title: 'Settings' });
      win.container.add(settings);
      this.layer.add(win.container);
      return;
    }
    const newest = newestSave();
    const load = this.page === 'load';
    const win = uiWindow(this, { x: cx - width / 2, y: Math.max(12, VIEW_HEIGHT / 2 - 255), width: width, height: load ? 330 : 354 });
    this.layer.add(win.container);
    const add = (thing) => { win.container.add(thing); return thing; };
    const button = (y, label, action, opts) => add(uiButton(this, width / 2, y, label, action,
      Object.assign({ size: 'large', pad: { x: 0, y: 7 }, width: 260, origin: [0.5, 0] }, opts)));

    add(uiText(this, width / 2, 14, load ? 'Load a school' : 'Luke Huard\'s School Game', 'title').setOrigin(0.5, 0));
    if (load) {
      SAVE_SLOTS.forEach((slot, n) => {
        const save = openSlot(slot.key);
        const b = add(uiButton(this, 20, 56 + n * 42, slot.name + (save ? '' : ': empty'), () => save && this.goOn(save), { width: 124, paint: save ? 'normal' : 'locked' }));
        if (save) {
          add(uiText(this, 152, 56 + n * 42, save.info + '\n' + new Date(save.time).toLocaleString(), 'small', { plain: true, wordWrap: { width: 238 } }));
        }
        return b;
      });
      button(280, 'Back', () => { this.page = 'main'; this.draw(); }, { width: 140 });
      return;
    }
    // The name: a box with a pencil and a blinking cursor, like any box to type in.
    add(uiText(this, 70, 50, 'School name', 'small', { color: THEME.color.title }));
    const box = add(this.add.rectangle(70, 68, 260, 30, 0x1d1720).setOrigin(0, 0).setStrokeStyle(2, THEME.color.windowEdge).setInteractive({ cursor: 'text' }));
    box.name = 'School name';
    box.on('pointerdown', () => this.cursor && this.cursor.setVisible(true));
    const name = add(uiText(this, 79, 83, this.args.name || 'Type a name', 'heading', { plain: true, color: this.args.name ? '#ffffff' : THEME.color.dim }).setOrigin(0, 0.5));
    name.setScale(Math.min(1, 212 / name.width));
    this.cursor = add(this.add.rectangle(this.args.name ? 81 + name.displayWidth : 77, 74, 2, 18, 0xffffff).setOrigin(0, 0));
    const pencil = add(this.add.graphics({ x: 313, y: 83 }));
    pencil.fillStyle(0xf9c22b).fillPoints([{ x: -5, y: 2 }, { x: 4, y: -7 }, { x: 8, y: -3 }, { x: -1, y: 6 }], true);
    pencil.fillStyle(0xfdcbb0).fillTriangle(-5, 2, -1, 6, -7, 8);
    button(108, 'New school', () => this.startNew(), { paint: 'picked' });
    button(152, 'Continue', () => newest && this.goOn(newest.save), { paint: newest ? 'normal' : 'locked' });
    if (newest) {
      add(uiText(this, width / 2, 188, newest.save.info, 'small', { plain: true, color: THEME.color.dim }).setOrigin(0.5, 0));
    }
    button(208, 'Load', () => { this.page = 'load'; this.draw(); }, { width: 128, paint: newest ? 'normal' : 'locked' }).setX(width / 2 - 66);
    button(208, 'Settings', () => { this.page = 'settings'; this.draw(); }, { width: 128 }).setX(width / 2 + 66);
    add(uiText(this, width / 2, 256, 'Welcome! You have been recently hired to design our town\'s new school, and you will also serve as the school\'s very first Principal!\nGood luck... you are going to need it!', 'body',
      { plain: true, color: THEME.color.soft, align: 'center', wordWrap: { width: width - 40 } }).setOrigin(0.5, 0));
  }

  startNew() {
    this.scene.start('School', { name: (this.args.name || '').trim() || pick(SCHOOL_NAMES) });
  }

  goOn(save) {
    this.scene.start('School', { save: save });
  }
}
