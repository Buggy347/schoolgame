// room-panel.js - part of the school game (index.html lists every file).
//  The room panel: click a room to see what it's for, a list of what it needs
//  (a click on something goes to its place in the Construction tab) and how
//  good it is, and to change that. It also opens when a room is zoned.
//  The panel is an entry in PANELS.

PANELS.room = {
  draw(page, args, school) {
    // (With the plan, if the room is part of one.)
    const room = school.plannedRoomAt(args.tile) || school.rooms[school.roomIdAt[args.tile]];
    const sketch = (!room || !room.use) && school.sketchAt(args.tile);
    if (sketch) {
      return drawSketchPanel(page, args, school, sketch);   // (it's only planned: see sketches.js)
    }
    if (!room) {
      return null;
    }
    const planning = school.phase === 'planning';
    const width = page.width - 20;
    const title = page.text(10, 7, room.planned ? (room.use ? ROOM_TYPES[room.use].label : HALL.label) + ' (Planned)' : school.roomName(room), 'panelTitle');
    title.setScale(Math.min(1, (page.width - 40) / title.width));
    let y = 26;
    const put = (text, extra) => {
      const label = page.words(10, y, width, text, 'small', extra);
      y += label.height + 3;
    };
    const use = room.use;
    const seats = room.seats.length;
    put(room.tiles.length + ' tiles' + (seats ? ' · room for ' + seats + ' students' : '') + ' · ' + (school.wings[room.wing] || { name: 'new building' }).name);
    if (room.use === 'cafeteria' && seats) {
      put('Seats are used in turns: enough lunch places for about ' + seats * LUNCH_RULES.turns + ' students');
    }
    if (room.use) {
      put(ROOM_TYPES[room.use].text, { color: THEME.color.dim });
      if (room.works) {
        if (!room.planned && !school.isRoomClosed(room) && !school.canReachRoom(room)) {
          put('But nobody can walk here: it needs a door, or a way to the hallway.', { color: '#fca790' });
        }
        put(room.planned ? 'Will work when it\'s ready' : school.isRoomClosed(room) ? 'Closed' : 'Works', { color: room.planned ? '#8fd3ff' : school.isRoomClosed(room) ? '#f79617' : '#91db69' });
      } else {
        put('Doesn\'t work yet. Click what\'s missing to get it:', { color: '#fca790' });
      }
      y = drawNeeds(page, y, school.roomNeeds(room));
      const extras = roomExtras(room.use).filter((key) => !room.count[key]);
      if (extras.length > 0) {
        page.plain(10, y + 1, 'Nice to have', 'small', { color: THEME.color.title });
        y = page.buttons(10, y + 18, width, extras.map((key) => ({ label: TOOLS[key].label, action: () => page.ui.openItem(key) }))) + 2;
      }
      if (ROOM_TYPES[room.use].teaching && !planning && !room.planned) {
        const lessons = school.lessonsIn(room.id);
        put(lessons.length ? lessons.map((l) => 'Period ' + (l.period + 1) + ': ' + courseName(l)).join('\n') : 'No classes here');
      }
      const zone = room.planned ? null : school.zoneOfRoom(room);
      if (zone) {
        put('Part of: ' + zone.name);
      }
      if (ROOM_TYPES[room.use].teaching && !room.planned && school.phase === 'school' && school.principalRoom() === room.id) {
        put('You\'re here: less trouble in class', { color: '#91db69' });
      }
      if (room.tiles.length < (ROOM_TYPES[room.use].goodSize || 0)) {
        put('Cramped: from ' + ROOM_TYPES[room.use].goodSize + ' tiles on, people like it better.', { color: '#f9c22b' });
      }
      page.text(10, y, 'Quality ' + signed(school.roomQuality(room)), 'small', { color: THEME.color.title });
      y = page.causes(10, y + 16, width, school.roomQualityCauses(room), 6) + 4;
    } else {
      put('Every space without a use is a hallway. Give it one here, or under Room and Wing Zoning.', { color: THEME.color.dim });
    }

    // What it's for.
    if (room.tiles.some((i) => school.isBusyTile(i))) {
      put('A crew works here.', { color: '#f79617' });
      return y + 6;
    }
    if (args.choosing) {
      page.text(10, y, 'Use it as', 'small', { color: THEME.color.title });
      const choices = Object.entries(ROOM_TYPES).map(([key, t]) => ({
        label: t.short, action: () => { school.setRoomUse(room, key); args.choosing = false; }, opts: { picked: use === key },
      }));
      choices.push({ label: 'Hallway', action: () => { school.setRoomUse(room, null); args.choosing = false; }, opts: { picked: !use } });
      return page.buttons(10, y + 17, width, choices) + 6;
    }
    const list = [{ label: use ? 'Change use' : 'Pick a use', action: () => { args.choosing = true; }, opts: {} }];
    if (use) {
      const changes = school.furnishChanges(room, use);
      list.push({
        label: 'Auto Furnish ' + (changes.length ? moneyText(school.changesPrice(changes)) : '(done)'),
        action: () => school.placeChanges(changes, {}),
        opts: { locked: changes.length === 0, paint: room.works ? 'normal' : 'picked' },
      });
    }
    if (!planning && (!school.isDraftEmpty() || school.hasOrders())) {
      list.push({ label: 'See the plans', action: () => page.ui.openPanel('project'), opts: { stay: true } });
    }
    return page.buttons(10, y + 2, width, list) + 6;
  },
};

// The list of what it needs (see roomNeeds). Returns where it ends.
function drawNeeds(page, y, needs) {
  for (const need of needs) {
    const label = page.words(27, y, page.width - 37, need.text, 'small', { color: need.ok ? THEME.color.soft : THEME.color.text });
    const row = page.add(page.ui.add.rectangle(4, y - 1, page.width - 14, label.height + 2, 0xffffff, need.ok ? 0.03 : 0.12).setOrigin(0, 0));
    page.container.moveBelow(row, label);
    row.name = 'need ' + need.key;
    row.setInteractive({ useHandCursor: true }).on('pointerdown', () => { need.open(page.ui); page.ui.pageOld = true; });
    page.plain(11, y, need.ok ? '✔' : '✘', 'small', { color: need.ok ? '#91db69' : '#fca790' });
    y += label.height + 4;
  }
  return y;
}

Object.assign(SchoolScene.prototype, {

  // What a room needs, one by one: [{ key, text, ok, open(ui): goes to where you get it }].
  // (A planned zone needs a floor and walls first.)
  roomNeeds(room) {
    const type = ROOM_TYPES[room.use];
    const lacksDoor = room.missing.some((m) => /door/.test(m));
    const list = [{ key: 'door', ok: !lacksDoor, open: (ui) => ui.openItem('door'),
      text: type.doors ? 'Doors: ' + room.doors.length + ' (needs ' + type.doors + '), one of them to the outside' : 'A door' }];
    if (room.sketch) {
      list.unshift({ key: 'floor', ok: room.floor >= room.tiles.length, text: 'Floor: ' + room.floor + ' of ' + room.tiles.length + ' tiles', open: (ui) => ui.openBuildAt('floors') },
        { key: 'walls', ok: room.closed, text: 'Walls all around it, or along its edge', open: (ui) => ui.openItem('wall') });
    }
    list.push({ key: 'space', ok: room.tiles.length >= type.minSize, text: 'Space: ' + room.tiles.length + ' tiles (needs ' + type.minSize + ')', open: (ui) => ui.openBuildAt('floors') });
    if (type.water && !room.sketch) {   // (a planned zone gets them by itself)
      list.push({ key: 'water', ok: room.water, text: room.water ? 'Water pipes' : 'Water pipes: zone the room again', open: (ui) => ui.openBuildAt(room.use) });
    }
    for (const [kind, count] of Object.entries(type.needs)) {
      const name = needName(kind);
      const have = (room.count[kind] || 0) + (room.count[BUILDINGS[kind].or] || 0);
      list.push({ key: kind, ok: have >= count, text: name[0].toUpperCase() + name.slice(1) + ': ' + have + ' (needs ' + count + ')', open: (ui) => ui.openItem(toolFor(kind)) });
    }
    return list;
  },

  // Change what a room is for. Pipes are laid when it needs water.
  setRoomUse(room, use) {
    return this.placeChanges(this.useChanges(room, use), {});
  },
  useChanges(room, use) {
    const pipes = use && ROOM_TYPES[use].water && !room.water;
    const planning = this.phase === 'planning';
    const water = use && ROOM_TYPES[use].water;
    return room.tiles.map((i) => {
      const change = { use: use };
      if (pipes) {
        change.pipes = 1;
      } else if (!water && (planning ? room.water : this.seen(i, 'pipes') && !this.pipes[i])) {
        change.pipes = 0;   // (they're not there yet: the pipes are taken back)
      }
      return [i, change];
    });
  },
});
