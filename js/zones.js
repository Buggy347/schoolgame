// zones.js - part of the school game (index.html lists every file).
//  Room and Wing Zoning: what each room is for (ROOM_GROUPS in data/rooms.js),
//  and wings, as the player means them: a freshman wing, a science wing... For a
//  wing: make one, say who or what it's for, and paint it over rooms.
//  It's free, and nobody has to use it. When the schedule is planned, a class
//  likes a room in its own wing (zoneLikes in schedule.js): a wish, not a rule.
//
//  In the code these are "zones", because a "wing" is a part of the building
//  that wears out (see wings.js).
//
//  this.zones[id] = { id, name, color, grade (9 to 12, or null), subject (or null) }
//  this.zoneAt: for every tile, the id of its zone (0 = none)

const ZONES = {
  colors: [0x4d9be6, 0x1ebc73, 0xf79617, 0xa884f3, 0xe83b3b, 0x0eaf9b, 0xf04f78, 0xf9c22b],
  most: 8,
  grades: { 9: 'Freshmen (9)', 10: 'Sophomores (10)', 11: 'Juniors (11)', 12: 'Seniors (12)' },
  names: { 9: 'Freshman Wing', 10: 'Sophomore Wing', 11: 'Junior Wing', 12: 'Senior Wing' },
};

// Two more tools, for the Wings part of the panel.
TOOLS.zone = { label: 'Paint a wing', act: 'zone', shape: 'box', hint: 'Click a room, or drag over several, to add them to this wing.' };
TOOLS.zoneErase = { label: 'Erase a wing', act: 'zone', erase: true, shape: 'box', hint: 'Click a room, or drag over several, to take them out of their wing.' };

Object.assign(SchoolScene.prototype, {

  startZones() {
    this.zones = {};
    this.zoneAt = new Array(MAP_WIDTH * MAP_HEIGHT).fill(0);
    this.nextZoneId = 1;
    this.zoneId = null;       // the one that's picked in the tab
    this.zoneOverlay = null;
    this.zoneLabels = {};
    this.zonesOld = true;
  },

  addZone() {
    if (Object.keys(this.zones).length >= ZONES.most) {
      return null;
    }
    const used = Object.values(this.zones);
    const id = this.nextZoneId++;
    let n = 1;
    while (used.some((z) => z.name === 'Wing ' + n)) {
      n++;
    }
    this.zones[id] = { id: id, name: 'Wing ' + n, color: ZONES.colors.find((c) => !used.some((z) => z.color === c)), grade: null, subject: null };
    this.zoneId = id;
    this.zonesChanged();
    return this.zones[id];
  },
  // Who or what it's for. A name the player didn't type changes with it.
  setZone(zone, change) {
    const auto = (z) => (z.subject ? z.subject + ' Wing' : z.grade ? ZONES.names[z.grade] : null);
    const own = zone.name !== auto(zone) && !/^Wing \d+$/.test(zone.name) && zone.name !== '';
    Object.assign(zone, change);
    if (!own && auto(zone)) {
      zone.name = auto(zone);
    }
    this.zonesChanged();
  },
  deleteZone(id) {
    delete this.zones[id];
    this.zoneAt = this.zoneAt.map((z) => (z === id ? 0 : z));
    this.zoneId = null;
    this.zonesChanged();
  },
  zonesChanged() {
    this.zonesOld = true;
    if (this.phase === 'planning' || this.phase === 'summer') {
      this.scheduleOld = true;   // (during the year: only when the player plans again)
    }
  },

  zoneOfRoom(room) {
    return this.zones[mostCommon(room.tiles.map((i) => this.zoneAt[i]))] || null;
  },
  zoneRooms(id) {
    return Object.values(this.rooms).filter((r) => r.use && this.zoneOfRoom(r) === this.zones[id]);
  },

  // The tiles a drag paints: all of every room it touches, and the parts of
  // the hallway under it.
  zoneTiles(tiles) {
    const found = new Set();
    for (const i of tiles) {
      if (!this.floors[i]) {
        continue;
      }
      found.add(i);
      const room = this.rooms[this.roomIdAt[i]];
      if (room && room.use) {
        room.tiles.forEach((t) => found.add(t));
      }
    }
    return [...found];
  },
  paintZone(tiles, id) {
    const found = this.zoneTiles(tiles);
    if (this.phase === 'planning' && found.some((i) => this.zoneAt[i] !== id)) {
      this.rememberStep(this.schoolStep());   // (a step of its own: see history.js)
    }
    found.forEach((i) => { this.zoneAt[i] = id; });
    if (found.length > 0) {
      playSound(this, 'click');
      this.zonesChanged();
      this.scene.get('UI').pageOld = true;
    }
    return found.length > 0;
  },

  // Every frame with one of the two tools picked (see updateBuilding).
  updateZoneTool(end, tiles, pointer) {
    const erase = TOOLS[this.tool].erase;
    const zone = this.zones[this.zoneId];
    if (!erase && !zone) {
      this.setTool(null);
      return;
    }
    if (this.drag && !pointer.leftButtonDown()) {
      this.drag = null;
      if (!this.paintZone(tiles, erase ? 0 : zone.id)) {
        this.note('Wings are painted over your building');
      }
      return;
    }
    const shown = this.zoneTiles(tiles);
    this.buildPreview.fillStyle(erase ? PREVIEW_COLORS.bad : zone.color, 0.45);
    (shown.length > 0 ? shown : tiles).forEach((i) => this.buildPreview.fillRect(this.tileX(i) * TILE_SIZE + 1, this.tileY(i) * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2));
  },

  // The colours and names on the map, while the Wings part is open.
  showZones() {
    const ui = this.scene.get('UI');
    const on = ui.ready && ((ui.isPanelOpen('zones') && ui.panels.bottom.args.tab === 'wings') || this.mapOverlay === 'wings');
    if (!this.zoneOverlay) {
      this.zoneOverlay = this.add.graphics().setDepth(4);
    }
    this.zoneOverlay.setVisible(on);
    Object.values(this.zoneLabels).forEach((l) => l.setVisible(on).setScale(1 / this.viewZoom()));
    if (!on || !this.zonesOld) {
      return;
    }
    this.zonesOld = false;
    this.zoneOverlay.clear();
    Object.values(this.zoneLabels).forEach((l) => l.destroy());
    this.zoneLabels = {};
    const sums = {};
    this.zoneAt.forEach((id, i) => {
      const zone = this.zones[id];
      if (!zone || !this.floors[i]) {
        return;
      }
      this.zoneOverlay.fillStyle(zone.color, 0.4).fillRect(this.tileX(i) * TILE_SIZE, this.tileY(i) * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      const s = sums[id] = sums[id] || { x: 0, y: 0, n: 0 };
      s.x += this.tileX(i);
      s.y += this.tileY(i);
      s.n++;
    });
    for (const [id, s] of Object.entries(sums)) {
      this.zoneLabels[id] = uiText(this, this.tileCenter(s.x / s.n), this.tileCenter(s.y / s.n) - 30, this.zones[id].name, 'heading', { plain: true, color: '#ffffff', stroke: '#2e222f', strokeThickness: 5 })
        .setOrigin(0.5).setDepth(6.7).setScale(1 / this.viewZoom());
    }
  },
});

// ----- THE ROOM AND WING ZONING TAB -----

PANELS.zones = {
  bottom: true,
  still: true,
  width: 1010,
  closed(school) {
    school.scene.get('UI').typing = null;
    school.setTool(null);
  },
  draw(page, args, school) {
    const ui = page.ui;
    args.tab = args.tab || ROOM_GROUPS[0].key;
    const right = undoButtons(page, school);
    let y = page.buttons(8, 9, right - 16, ROOM_GROUPS.concat({ key: 'wings', label: 'Wings (optional)' }).map((g) => ({
      label: g.label, action: () => { args.tab = g.key; ui.typing = null; school.setTool(null); school.zonesOld = true; }, opts: { picked: g.key === args.tab, pad: { x: 9, y: 3 } },
    }))) + 4;
    if (args.tab === 'wings') {
      const part = page.add(ui.add.container(0, y - 8));
      return drawWingsPart(new Page(ui, part, page.width, page.height, args), args, school) + y - 8;
    }
    const group = ROOM_GROUPS.find((g) => g.key === args.tab);
    const tools = (g) => g.rooms.map((use) => 'room-' + use).concat('room-hall', 'furnish');
    y = drawToolCards(page, y, tools(group), school, Math.max(...ROOM_GROUPS.map((g) => tools(g).length)));
    const tool = TOOLS[school.tool];
    page.words(8, y, page.width - 16, tool && tool.act === 'room' ? (tool.use ? roomNeedsText(tool.use) : 'Every closed-in space without another use is a hallway, whatever its shape.')
      : 'Pick what a room is for, then drag a box to plan it, or click a closed-in room. The room panel at the top right shows what it still needs. Auto Furnish fills a finished room.', 'small', { color: THEME.color.dim });
    return y + 38;
  },
};

function drawWingsPart(page, args, school) {
  const zones = Object.values(school.zones);
  page.plain(10, 12, 'Optional. Name a part of your school, and classes that fit get rooms there when they can.', 'small', { color: THEME.color.dim });
  // The list.
  let y = 38;
  zones.forEach((z) => {
    const picked = z.id === school.zoneId;
    const b = page.button(30, y, '', () => { school.zoneId = z.id; page.ui.typing = null; school.setTool(null); }, { width: 176, picked: picked });
    b.name = z.name;
    page.add(page.ui.add.rectangle(10, y + 2, 14, 14, z.color).setOrigin(0, 0));
    fitPlain(page.plain(36, y + 2, '', 'small', { color: picked ? '#2e222f' : '#ffffff' }), z.name || 'No name', 164);
    y += b.height + 4;
  });
  page.button(10, y, '+ New wing', () => {
    if (school.addZone()) {
      school.setTool('zone');
    }
  }, { paint: zones.length ? 'normal' : 'picked', locked: zones.length >= ZONES.most });
  y += 26;

  const zone = school.zones[school.zoneId];
  if (!zone) {
    page.words(230, 40, page.width - 250, zones.length ? 'Click a wing to change it.' : 'Try it: press "+ New wing", say it\'s for freshmen, and drag over some classrooms. You can also skip this: the schedule works without wings.', 'small');
    return Math.max(y, 90) + 4;
  }
  const left = 224;
  const width = page.width - left - 12;
  page.text(left, 41, 'Name', 'small', { color: THEME.color.title });
  args.name = page.ui.typing && page.ui.typing.key === 'name' && args.zone === zone.id ? args.name : zone.name;
  args.zone = zone.id;
  if (args.name !== zone.name) {
    zone.name = args.name;
    school.zonesOld = true;
  }
  page.input(left + 50, 38, 190, 'name', 'Type a name', 22);
  const rooms = school.zoneRooms(zone.id).length;
  page.plain(left + 252, 42, rooms ? counted(rooms, 'room') + ' in it' : 'No rooms yet: paint some', 'small', { color: rooms ? THEME.color.soft : '#f9c22b' });
  page.text(left, 68, 'For', 'small', { color: THEME.color.title });
  let at = page.buttons(left + 50, 66, width - 50, [{ label: 'Any grade', action: () => school.setZone(zone, { grade: null }), opts: { picked: !zone.grade } }]
    .concat(Object.entries(ZONES.grades).map(([g, label]) => ({ label: label, action: () => school.setZone(zone, { grade: +g }), opts: { picked: zone.grade === +g } }))));
  at = page.buttons(left + 50, at + 2, width - 50, [{ label: 'Any subject', action: () => school.setZone(zone, { subject: null }), opts: { picked: !zone.subject } }]
    .concat(Object.keys(SUBJECTS).map((s) => ({ label: s, action: () => school.setZone(zone, { subject: s }), opts: { picked: zone.subject === s } }))));
  const tool = (key) => () => school.setTool(key);
  at = page.buttons(left, at + 6, width, [
    { label: 'Paint rooms', action: tool('zone'), opts: { size: 'normal', picked: school.tool === 'zone' } },
    { label: 'Erase', action: tool('zoneErase'), opts: { size: 'normal', picked: school.tool === 'zoneErase' } },
    { label: 'Delete this wing', action: () => school.deleteZone(zone.id), opts: { size: 'normal' } },
    ...(school.phase === 'school' ? [{ label: 'Plan the schedule again', action: () => { school.lessons = school.lessons.filter((l) => l.locked); school.autoSchedule(); page.ui.showNote('The schedule is planned again'); }, opts: { size: 'normal' } }] : []),
  ]);
  return Math.max(y, at) + 4;
}

OVERLAYS.wings = { label: 'Wings', order: 5, note: (school) => (Object.keys(school.zones).length ? '' : 'You have no wings yet: see Room and Wing Zoning.') };
BOTTOM_BUTTONS.push({ label: 'Room and Wing Zoning', key: 'Z', icon: 'wings', order: 2, wide: 1.4, action: (ui) => ui.togglePanel('zones'), on: (ui) => ui.isPanelOpen('zones') });
NEW_GAME_STEPS.push('startZones');
SAVED.push('zones', 'zoneAt', 'nextZoneId');
