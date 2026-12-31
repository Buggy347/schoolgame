// overlays.js - part of the school game (index.html lists every file).
//  The Overlays button at the top left of the map, and what it can show on top
//  of the school: the names of the rooms, and one colouring at a time (trash,
//  noise, trouble...). Each colouring is an entry in OVERLAYS; trash.js,
//  supervision.js and zones.js bring their own.

// key -> { label, order, low, high (the texts at both ends of its scale),
//   value(school, i): how bad a tile is, 0 (green) to 1 (red), or null (not coloured),
//   begin(school): worked out once for all tiles, and given to value as a third thing (optional),
//   note(school): a sentence about it (optional) }
const OVERLAYS = {
  condition: { label: 'Building condition', order: 4, low: 'Like new', high: 'Worn out',
    value: (school, i) => {
      const wing = school.wings[school.floors[i]];
      if (!wing) {
        return null;
      }
      const systems = Object.keys(SYSTEMS);
      return systems.some((key) => wing.broken[key]) ? 1 : 1 - average(systems.map((key) => wing.systems[key])) / 100;
    },
    note: () => 'Roof, heating, pipes and wiring together. Red: something is broken.' },
  noise: { label: 'Noise', order: 3, low: 'Quiet', high: 'Loud',
    value: (school, i) => (school.floors[i] ? school.noiseAt(school.tileX(i), school.tileY(i)) / NOISE.nearAmount : null),
    note: (school) => (school.noisyProject() ? 'Classes in the yellow and red parts learn less.' : 'No noisy work right now.') },
};
const OVERLAY = { refresh: 600, alpha: 0.5, width: 214 };   // refresh: colour the map again this often, in ms

// Green, yellow, red for a value from 0 to 1.
function heatColor(value) {
  const [green, yellow, red] = [0x1ebc73, 0xf9c22b, 0xe83b3b].map((c) => Phaser.Display.Color.IntegerToColor(c));
  const v = clamp(value, 0, 1) * 2;
  const c = v < 1 ? Phaser.Display.Color.Interpolate.ColorWithColor(green, yellow, 100, Math.round(v * 100))
    : Phaser.Display.Color.Interpolate.ColorWithColor(yellow, red, 100, Math.round((v - 1) * 100));
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}
// A colour made light enough to read on a dark background.
function readableColor(color) {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const light = (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) / 255;
  const more = light < 0.68 ? (0.68 - light) / (1 - light) : 0;
  const mix = (v) => Math.round(v + (255 - v) * more);
  return Phaser.Display.Color.RGBToString(mix(c.r), mix(c.g), mix(c.b));
}

Object.assign(SchoolScene.prototype, {

  startOverlays() {
    this.mapOverlay = null;      // the colouring that shows: a key of OVERLAYS, or null
    this.showRoomNames = true;
    this.overlayPen = null;
    this.overlayNext = 0;
    this.namesFor = '';
  },

  pickOverlay(key) {
    this.mapOverlay = key === this.mapOverlay ? null : key;
    this.overlayNext = 0;
    this.zonesOld = true;
    const ui = this.scene.get('UI');
    if (ui.ready) {
      ui.showOverlayMenu(ui.overlayMenuOpen);
      ui.sideOld = true;
    }
  },

  // Every frame: the colours, made again now and then.
  showOverlay() {
    this.updateRoomNames();
    const def = OVERLAYS[this.mapOverlay];
    if (!this.overlayPen) {
      this.overlayPen = this.add.graphics().setDepth(4);
    }
    this.overlayPen.setVisible(!!def && !!def.value);
    if (!def || !def.value || performance.now() < this.overlayNext) {
      return;
    }
    this.overlayNext = performance.now() + OVERLAY.refresh;
    const g = this.overlayPen;
    g.clear();
    const shared = def.begin ? def.begin(this) : null;
    // (Tiles next to each other with the same colour are drawn as one bar.)
    for (let y = 0; y < MAP_HEIGHT; y++) {
      let from = 0;
      let last = null;
      for (let x = 0; x <= MAP_WIDTH; x++) {
        const value = x < MAP_WIDTH ? def.value(this, this.tileIndex(x, y), shared) : null;
        const step = value === null ? null : Math.round(clamp(value, 0, 1) * 20);
        if (step !== last) {
          if (last !== null) {
            g.fillStyle(heatColor(last / 20), OVERLAY.alpha).fillRect(from * TILE_SIZE, y * TILE_SIZE, (x - from) * TILE_SIZE, TILE_SIZE);
          }
          from = x;
          last = step;
        }
      }
    }
  },

  // ----- THE NAMES OF THE ROOMS -----

  // One name for each room with a use, in its colour (pink: it lacks something).
  showRoomLabels() {
    const zones = Object.values(this.sketches).map((z) => this.sketchRoom(z));   // (planned: see sketches.js)
    const rooms = Object.values(this.rooms).filter((r) => r.use).concat(zones);
    const many = {};
    rooms.forEach((r) => { if (!r.sketch) many[r.use] = (many[r.use] || 0) + 1; });
    for (const [id, label] of Object.entries(this.roomLabels)) {
      if (!rooms.some((r) => String(r.id) === id)) {
        label.destroy();
        delete this.roomLabels[id];
      }
    }
    for (const room of rooms) {
      const label = this.roomLabels[room.id] = this.roomLabels[room.id] ||
        uiText(this, 0, 0, '', 'body', { backgroundColor: '#2e222fd9', padding: { x: 5, y: 1 }, fontStyle: 'bold' }).setOrigin(0.5, 0.5).setDepth(6.5);
      const lacks = room.sketch ? this.sketchLacks(room.sketch) : [];
      label.setText(ROOM_TYPES[room.use].short + (room.sketch ? (lacks.length > 0 ? '\nneeds ' + lacks.map((t) => t.replace('a ', '')).join(', ') : ' (planned)') : many[room.use] > 1 ? ' ' + room.number : ''))
        .setAlign('center')
        .setColor(room.works ? readableColor(ROOM_COLORS[room.use]) : '#fca790')
        .setPosition(this.tileCenter(room.middle.x), this.tileCenter(room.middle.y));
      label.room = room;
    }
    this.namesFor = '';
  },
  // Always the same size on the screen. A name that would lie over another one
  // is left out (the bigger room keeps its name) until the player zooms in.
  updateRoomNames() {
    const key = this.viewZoom() + ' ' + this.showRoomNames;
    if (key === this.namesFor) {
      return;
    }
    this.namesFor = key;
    const placed = [];
    const labels = Object.values(this.roomLabels).sort((a, b) => b.room.tiles.length - a.room.tiles.length || a.room.id - b.room.id);
    for (const label of labels) {
      label.setScale(1 / this.viewZoom());
      const box = label.getBounds();
      const free = this.showRoomNames && !placed.some((b) => Phaser.Geom.Intersects.RectangleToRectangle(b, box));
      label.setVisible(free);
      if (free) {
        placed.push(box);
      }
    }
  },
});

Object.assign(UIScene.prototype, {

  makeOverlayButton() {
    this.overlayMenu = null;
    this.overlayMenuOpen = false;
    this.overlayButton = uiButton(this, 6, TOP_BAR.height + 7, 'Overlays ▾', () => this.showOverlayMenu(!this.overlayMenuOpen),
      { size: 'normal', pad: { x: 10, y: 5 } }).setDepth(91);
  },

  // The drop-down menu, and (when it's closed) the scale of the colouring that shows.
  showOverlayMenu(open) {
    const school = this.school;
    this.overlayMenuOpen = open;
    this.sideOld = true;
    if (this.overlayMenu) {
      this.overlayMenu.destroy();
      this.overlayMenu = null;
    }
    paintButton(this.overlayButton, open || school.mapOverlay ? 'picked' : 'normal');
    const def = OVERLAYS[school.mapOverlay];
    if (!open && !def) {
      return;
    }
    const width = OVERLAY.width;
    const menu = this.overlayMenu = this.add.container(6, this.overlayButton.y + this.overlayButton.height + 4).setDepth(open ? 160 : 91);
    const back = this.add.rectangle(0, 0, width, 10, THEME.color.panel, 0.95).setOrigin(0, 0).setStrokeStyle(1, open ? THEME.color.windowEdge : 0x625565).setInteractive();
    menu.add(back);
    let y = 7;
    if (open) {
      const row = (label, picked, action) => {
        const button = uiButton(this, 8, y, label, action, { size: 'normal', width: width - 16, align: 'left', pad: { x: 8, y: 2 }, paint: picked ? 'picked' : 'normal' });
        menu.add(button);
        y += button.height + 3;
      };
      row('Room names: ' + (school.showRoomNames ? 'On' : 'Off'), school.showRoomNames, () => {
        school.showRoomNames = !school.showRoomNames;
        this.showOverlayMenu(true);
      });
      menu.add(uiText(this, 8, y + 2, 'Color the map by', 'small'));
      y += 20;
      Object.entries(OVERLAYS).sort((a, b) => a[1].order - b[1].order).forEach(([key, o]) => {
        row(o.label, key === school.mapOverlay, () => school.pickOverlay(key));
      });
      y += 3;
    }
    if (def) {
      if (!open) {
        menu.add(uiText(this, 8, y, def.label, 'small', { color: '#ffffff', fontStyle: 'bold' }));
        y += 18;
      }
      if (def.low) {
        const pen = this.add.graphics();
        for (let k = 0; k < 20; k++) {
          pen.fillStyle(heatColor(k / 19)).fillRect(8 + k * (width - 16) / 20, y, (width - 16) / 20 + 0.5, 7);
        }
        const low = uiText(this, 8, y + 9, def.low, 'small');
        const high = uiText(this, width - 8, y + 9, def.high, 'small').setOrigin(1, 0);
        menu.add([pen, low, high]);
        y += 27;
      }
      const note = def.note ? def.note(school) : '';
      if (note) {
        const text = uiText(this, 8, y, note, 'small', { plain: true, color: THEME.color.dim, wordWrap: { width: width - 16 } });
        menu.add(text);
        y += text.height + 5;
      }
      menu.note = note;
    }
    back.setSize(width, y + 2);
    back.input.hitArea.setSize(width, y + 2);
    menu.height = y + 2;
  },
  // Now and then: a sentence that isn't right any more.
  updateOverlayMenu() {
    const def = OVERLAYS[this.school.mapOverlay];
    if (this.overlayMenu && def && def.note && def.note(this.school) !== this.overlayMenu.note) {
      this.showOverlayMenu(this.overlayMenuOpen);
    }
  },
  // Where the list on the left starts: under the buttons and the scale.
  sideTop() {
    const scale = this.overlayMenu && !this.overlayMenuOpen ? this.overlayMenu.height + 5 : 0;
    return this.overlayButton.y + this.overlayButton.height + 5 + scale;
  },
});

NEW_GAME_STEPS.push('startOverlays');
BOTTOM_BUTTONS.push({ label: 'Overlays', key: 'O', keyOnly: true, action: (ui) => !ui.window && ui.showOverlayMenu(!ui.overlayMenuOpen) });
CONTROLS.splice(7, 0, ['O', 'Overlays: room names, supervision...']);
