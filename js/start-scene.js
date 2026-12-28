// start-scene.js - part of the school game (index.html lists every file).
//  The start screen: a new school, going on with one, and the settings.

class StartScene extends Phaser.Scene {

  constructor() {
    super('Start');
  }

  preload() {
    loadSounds(this);
  }

  create() {
    useViewCamera(this);
    clickSounds(this);
    fullscreenOnFirstClick(this);
    this.args = { name: pick(SCHOOL_NAMES) };
    this.typing = { args: this.args, key: 'name', max: 26 };
    this.page = 'main';
    this.input.keyboard.on('keydown', (event) => {
      if (this.page === 'main' && event.key === 'Enter') {
        this.startNew();
      } else if (this.page === 'main' && typeKey(this.typing, event)) {
        this.draw();
      }
    });
    this.events.once('shutdown', () => this.input.keyboard.removeAllListeners('keydown'));
    this.drawBackground();
    this.draw();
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
    const plan = ['WWWWNWWWWNWWWWWWW', 'W b.pW.b..Wtttt.W', 'W.d.d.W.d.dW....W', 'W.....D....D....W', 'WWWWWWWWDWWWWWWWW'].map((r) => r.replace(/ /g, '.').slice(0, 17));
    const kinds = { W: 'wall', N: 'window', D: 'door', b: 'board', p: 'plant', d: 'desk', t: 'table' };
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
    const width = 400;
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
    const win = uiWindow(this, { x: cx - width / 2, y: Math.max(12, VIEW_HEIGHT / 2 - 235), width: width, height: load ? 330 : 296 });
    this.layer.add(win.container);
    const add = (thing) => { win.container.add(thing); return thing; };
    const button = (y, label, action, opts) => add(uiButton(this, width / 2, y, label, action,
      Object.assign({ size: 'large', pad: { x: 0, y: 7 }, width: 260, origin: [0.5, 0] }, opts)));

    add(uiText(this, width / 2, 14, load ? 'Load a school' : 'School Game', 'title').setOrigin(0.5, 0));
    if (load) {
      SAVE_SLOTS.forEach((slot, n) => {
        const save = openSlot(slot.key);
        const b = add(uiButton(this, 20, 56 + n * 42, slot.name + (save ? '' : ': empty'), () => save && this.goOn(save), { width: 110, paint: save ? 'normal' : 'locked' }));
        if (save) {
          add(uiText(this, 140, 56 + n * 42, save.info + '\n' + new Date(save.time).toLocaleString(), 'small', { plain: true, wordWrap: { width: 250 } }));
        }
        return b;
      });
      button(280, 'Back', () => { this.page = 'main'; this.draw(); }, { width: 140 });
      return;
    }
    add(uiText(this, width / 2, 52, 'Your school\'s name (just type)', 'small').setOrigin(0.5, 0));
    add(this.add.rectangle(width / 2, 84, 260, 28, 0x313638).setStrokeStyle(1, THEME.color.windowEdge));
    add(uiText(this, width / 2, 84, this.args.name + '|', 'heading', { plain: true }).setOrigin(0.5));
    button(108, 'New school', () => this.startNew(), { paint: 'picked' });
    button(152, 'Continue', () => newest && this.goOn(newest.save), { paint: newest ? 'normal' : 'locked' });
    if (newest) {
      add(uiText(this, width / 2, 188, newest.save.info, 'small', { plain: true, color: THEME.color.dim }).setOrigin(0.5, 0));
    }
    button(208, 'Load', () => { this.page = 'load'; this.draw(); }, { width: 128, paint: newest ? 'normal' : 'locked' }).setX(width / 2 - 66);
    button(208, 'Settings', () => { this.page = 'settings'; this.draw(); }, { width: 128 }).setX(width / 2 + 66);
    add(uiText(this, width / 2, 258, 'You are the principal. Build a school, and keep it running.', 'small', { color: THEME.color.dim }).setOrigin(0.5, 0));
  }

  startNew() {
    this.scene.start('School', { name: this.args.name.trim() || pick(SCHOOL_NAMES) });
  }

  goOn(save) {
    this.scene.start('School', { save: save });
  }
}
