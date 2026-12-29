// room-panel.js - part of the school game (index.html lists every file).
//  The room panel: click a room to see what it's for, what it lacks and how
//  good it is, and to change that. The panel is an entry in PANELS.

PANELS.room = {
  draw(page, args, school) {
    // (With the plan, if the room is part of one.)
    const room = school.plannedRoomAt(args.tile) || school.rooms[school.roomIdAt[args.tile]];
    if (!room) {
      return null;
    }
    const planning = school.phase === 'planning';
    const width = page.width - 20;
    page.text(10, 7, room.planned ? (room.use ? ROOM_TYPES[room.use].label : 'Room') + ' (Planned)' : school.roomName(room), 'panelTitle');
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
        if (!room.planned && !planning && !school.isRoomClosed(room) && !school.canReachRoom(room)) {
          put('But nobody can walk here: it needs a door, or a way to the hallway.', { color: '#fca790' });
        }
        put(room.planned ? 'Will work' : school.isRoomClosed(room) ? 'Closed' : 'Works', { color: room.planned ? '#8fd3ff' : school.isRoomClosed(room) ? '#f79617' : '#91db69' });
      } else {
        put('Needs: ' + room.missing.join(', '), { color: '#fca790' });
      }
      if (ROOM_TYPES[room.use].teaching && !planning && !room.planned) {
        const lessons = school.lessonsIn(room.id);
        put(lessons.length ? lessons.map((l) => 'Period ' + (l.period + 1) + ': ' + l.subject + ' ' + l.group).join('\n') : 'No classes here this semester');
      }
      const zone = room.planned ? null : school.zoneOfRoom(room);
      if (zone) {
        put('Part of: ' + zone.name);
      }
      if (ROOM_TYPES[room.use].teaching && !room.planned && school.phase === 'school' && school.principalRoom() === room.id) {
        put('You\'re here: less trouble in class', { color: '#91db69' });
      }
      page.text(10, y, 'Quality ' + signed(school.roomQuality(room)), 'small', { color: THEME.color.title });
      y = page.causes(10, y + 16, width, school.roomQualityCauses(room), 6) + 4;
    } else {
      put(room.tiles.length > 30 ? 'A hallway, as long as you don\'t pick a use for it.' : 'Pick what this room is for.', { color: THEME.color.dim });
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
    const list = [{ label: use ? 'Change use' : 'Pick a use', action: () => { args.choosing = true; }, opts: { paint: use ? 'normal' : 'picked' } }];
    if (use) {
      const changes = school.furnishChanges(room, use);
      list.push({
        label: 'Furnish ' + (changes.length ? moneyText(school.changesPrice(changes)) : '(done)'),
        action: () => school.placeChanges(changes, {}),
        opts: { locked: changes.length === 0, paint: room.works ? 'normal' : 'picked' },
      });
    }
    return page.buttons(10, y + 2, width, list) + 6;
  },
};

Object.assign(SchoolScene.prototype, {

  // Change what a room is for. Pipes are laid when it needs water.
  setRoomUse(room, use) {
    const pipes = use && ROOM_TYPES[use].water && !room.water;
    const planning = this.phase === 'planning';
    const water = use && ROOM_TYPES[use].water;
    const changes = room.tiles.map((i) => {
      const change = { use: use };
      if (pipes) {
        change.pipes = 1;
      } else if (!water && (planning ? room.water : this.seen(i, 'pipes') && !this.pipes[i])) {
        change.pipes = 0;   // (they're not there yet: the pipes are taken back)
      }
      return [i, change];
    });
    return this.placeChanges(changes, {});
  },
});
