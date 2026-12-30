// build-panel.js - part of the school game (index.html lists every file).
//  The Construction tab: a tab for each kind of room (BUILD_TABS in
//  data/rooms.js) with its tools (TOOLS in data/buildings.js) as cards, undo
//  and redo, and the ways to the plans (project-panel.js) and the building's
//  condition (building-window.js). And the checklist for opening day.

const TOOL_CARD = { width: 82, height: 78, gap: 4 };

PANELS.build = {
  bottom: true,
  width: 1010,
  still: true,
  closed: (school) => school.setTool(null),
  draw(page, args, school) {
    const planning = school.phase === 'planning';
    const ui = page.ui;
    // Undo and redo, at the right.
    let right = page.width - 36;
    for (const [label, can, action] of [['Redo', school.canRedo(), () => school.redo()], ['Undo', school.canUndo(), () => school.undo()]]) {
      const b = page.button(right, 7, label, action, { size: 'normal', locked: !can, origin: [1, 0] });
      right -= b.width + THEME.gap;
    }
    // The parts of the Construction tab. (Before opening day there's only building.)
    let x = 8;
    if (!planning) {
      const part = (label, action, picked) => {
        const b = page.button(x, 7, label, action, { size: 'normal', picked: picked });
        x += b.width + THEME.gap;
      };
      part('Build', () => {}, true);
      const jobs = school.projects.length + (school.draft ? 1 : 0);
      part('Plans' + (jobs ? ' (' + jobs + ')' : ''), () => ui.togglePanel('project'), ui.isPanelOpen('project'));
      part('Condition', () => ui.openWindow('building'), false);
    }
    // The groups, and under them the rooms of the picked group.
    const group = BUILD_TABS.find((g) => g.key === args.group) || BUILD_TABS[0];
    const pad = { x: 9, y: 3 };
    const wide = !planning && page.width < 960;   // (a narrow screen: a row of their own)
    let y = page.buttons(wide || planning ? 8 : x + 14, wide ? 38 : 9, wide ? page.width - 16 : right - x - 20, BUILD_TABS.map((g) => ({
      label: g.label, action: () => { args.group = g.key; school.setTool(null); }, opts: { picked: g === group, pad: pad },
    }))) + 3;
    y = Math.max(y, 37);
    let tools = group.tools;
    let about = planning ? 'Everything can be undone for free until opening day.' : 'What you draw goes into a plan first. Nothing costs money until you start the work.';
    if (group.rooms) {
      args.rooms = args.rooms || {};
      const use = args.rooms[group.key] || group.rooms[0];
      page.add(ui.add.rectangle(8, y - 2, page.width - 16, 1, 0x625565).setOrigin(0, 0));
      y = page.buttons(8, y + 2, page.width - 16, group.rooms.map((key) => ({
        label: key === 'hall' ? HALL.label : ROOM_TYPES[key].label, action: () => { args.rooms[group.key] = key; school.setTool(null); }, opts: { picked: key === use, pad: { x: 7, y: 2 } },
      }))) + 3;
      tools = ['room-' + use].concat(use === 'hall' ? [] : ['furnish'], roomItems(use));
      about = use === 'hall' ? 'Every closed-in space without another use is a hallway, whatever its shape.' : roomNeedsText(use);
    }
    tools = tools.filter((key) => !(planning && key === 'tempwall'));
    const perRow = Math.max(1, Math.floor((page.width - 16 + TOOL_CARD.gap) / (TOOL_CARD.width + TOOL_CARD.gap)));
    tools.forEach((key, n) => {
      toolCard(page, 8 + (n % perRow) * (TOOL_CARD.width + TOOL_CARD.gap), y + Math.floor(n / perRow) * (TOOL_CARD.height + TOOL_CARD.gap), key, TOOLS[key], school);
    });
    y += Math.ceil(tools.length / perRow) * (TOOL_CARD.height + TOOL_CARD.gap);
    return y + page.words(8, y, page.width - 16, about, 'small', { color: THEME.color.dim }).height + 5;
  },
};

// What a kind of room needs, in one sentence.
function roomNeedsText(use) {
  const t = ROOM_TYPES[use];
  const needs = Object.entries(t.needs).map(([kind, n]) => n + ' × ' + needName(kind));
  return t.text + ' Needs at least ' + t.minSize + ' tiles, ' + (t.doors ? t.doors + ' doors (one of them to the outside)' : 'a door') + (needs.length ? ', ' : '') + needs.join(', ') + '.' +
    (t.goodSize ? ' Under ' + t.goodSize + ' tiles it feels cramped, and people like it less.' : '');
}

// One tool: a picture, its name and its price.
function toolCard(page, x, y, key, tool, school) {
  const picked = school.tool === key;
  const card = page.add(page.ui.add.rectangle(x, y, TOOL_CARD.width, TOOL_CARD.height, picked ? 0x6e5a1c : 0x45384a)
    .setOrigin(0, 0).setStrokeStyle(picked ? 2 : 1, picked ? THEME.color.windowEdge : 0x625565).setInteractive({ useHandCursor: true }));
  card.name = tool.label;
  card.paintState = picked ? 'picked' : 'normal';
  card.on('pointerdown', () => { school.setTool(key); page.ui.pageOld = true; });
  const g = page.add(page.ui.add.graphics({ x: x + TOOL_CARD.width / 2, y: y + 17 }));
  drawToolIcon(g, key, tool);
  const middle = x + TOOL_CARD.width / 2;
  const label = page.text(middle, y + 47, tool.act === 'room' ? 'Zone This Room' : tool.label, 'small', { color: '#ffffff', align: 'center', lineSpacing: -4, wordWrap: { width: TOOL_CARD.width - 2 } }).setOrigin(0.5, 0.5);
  label.setScale(Math.min(1, (TOOL_CARD.width - 4) / label.width));
  page.plain(middle, y + TOOL_CARD.height - 15, toolPrice(tool), 'small', { color: MONEY_COLORS.good }).setOrigin(0.5, 0);
}

// The picture of a tool, around the middle (0, 0), at most 30 high.
function drawToolIcon(g, key, tool) {
  const none = () => null;
  const small = (scale, dx, dy, draw) => {   // draw it smaller
    g.save();
    g.translateCanvas(dx, dy);
    g.scaleCanvas(scale, scale);
    draw();
    g.restore();
  };
  if (tool.act === 'room') {
    // A closed-in room, in the colour it has on the map.
    artBox(g, 0xc7dcd0, -17, -13, 34, 27);
    artBox(g, tool.use ? ROOM_COLORS[tool.use] : 0x9babb2, -14, -10, 28, 21);
    artBox(g, 0x9e4539, -4, 11, 8, 3);
  } else if (tool.act === 'furnish') {
    small(0.8, -17, -14, () => BUILDING_ART.desk(g, 0, 0, none));
    small(0.8, 0, -8, () => BUILDING_ART.plant(g, 0, 0, none));
  } else if (tool.cover) {
    const [a, b] = COVERS[tool.cover].colors;
    [[-1, -1], [0, 0]].forEach(([cx, cy]) => artBox(g, a, cx * 14, cy * 14, 14, 14));
    [[0, -1], [-1, 0]].forEach(([cx, cy]) => artBox(g, b, cx * 14, cy * 14, 14, 14));
  } else if (tool.act === 'wing' || tool.act === 'portable') {
    const w = tool.act === 'wing' ? 40 : 28;
    artBox(g, tool.act === 'wing' ? 0xc7dcd0 : 0xe6904e, -w / 2, -13, w, 26);
    artBox(g, 0x625565, -w / 2 + 4, -9, w - 8, 18);
    artBox(g, 0x9babb2, -w / 2 + 5, -8, w - 10, 16);
    if (tool.act === 'portable') artBox(g, 0x9e4539, -4, 9, 8, 4);
  } else if (tool.act === 'remove') {
    g.lineStyle(5, 0xe83b3b).lineBetween(-10, -10, 10, 10).lineBetween(10, -10, -10, 10);
  } else if (tool.act === 'lunchtable') {
    small(0.36, -35, -17, () => {
      LUNCH_TABLE.rows.forEach((kind, y) => {
        for (let x = 0; x < LUNCH_TABLE.width; x++) {
          BUILDING_ART[kind](g, x * TILE_SIZE, y * TILE_SIZE, (dx, dy) => (x + dx < 0 || x + dx >= LUNCH_TABLE.width ? null : LUNCH_TABLE.rows[y + dy] || null));
        }
      });
    });
  } else if (tool.act === 'board') {
    small(0.7, -22, -5, () => ['board', 'boardend'].forEach((kind, n) => BUILDING_ART[kind](g, n * TILE_SIZE, 0, () => 'boardend')));
  } else {
    small(0.95, -15, -15, () => BUILDING_ART[tool.build || tool.act](g, 0, 0, none));
  }
}

function toolPrice(tool) {
  if (tool.act === 'wing') {
    return moneyText(PRICES.shell) + '/tile';
  }
  if (tool.act === 'portable') {
    return moneyText(PRICES.portable);
  }
  if (tool.act === 'room') {
    return tool.use && ROOM_TYPES[tool.use].water ? moneyText(PRICES.pipes) : 'Free';   // (the water pipes)
  }
  if (BUILDINGS[tool.act]) {
    return moneyText(BUILDINGS[tool.act].cost);   // (temporary walls and fences)
  }
  if (tool.act === 'lunchtable') {
    return moneyText(LUNCH_TABLE.rows.reduce((sum, kind) => sum + BUILDINGS[kind].cost * LUNCH_TABLE.width, 0));
  }
  if (tool.cover) {
    return moneyText(COVERS[tool.cover].cost) + '/tile';
  }
  return tool.build ? moneyText(BUILDINGS[tool.build].cost) : '';
}

Object.assign(UIScene.prototype, {

  // The Construction tab at the right place: a group (a key of BUILD_TABS), or the
  // tab of a kind of room.
  openBuildAt(where) {
    const group = BUILD_TABS.find((g) => g.key === where || (g.rooms && g.rooms.includes(where)));
    this.openPanel('build', { group: group.key, rooms: group.key === where ? {} : { [group.key]: where } });
  },

  // The Construction tab: the tools, and after opening day the plans next to them.
  toggleConstruction() {
    const open = this.isPanelOpen('build');
    if (open) {
      this.closePanel('bottom');
      if (this.isPanelOpen('project')) {
        this.closePanel('side');
      }
      return;
    }
    this.openPanel('build');
    if (this.school.phase !== 'planning') {
      this.openPanel('project');
    }
  },
});

// ----- THE CHECKLIST -----

PANELS.checklist = {
  noClose: true,
  draw(page, args, school) {
    if (school.phase !== 'planning') {
      return null;
    }
    page.text(10, 7, 'Before the First Day of School', 'panelTitle');
    const tools = page.ui.panels.bottom;
    const room = VIEW_HEIGHT - TOP_BAR.height - BOTTOM_BAR.height - (tools ? tools.height : 0) - 96;
    // What's still to do comes first.
    const checks = school.openingChecklist();
    const labels = checks.filter((c) => !c.ok).concat(checks.filter((c) => c.ok)).map((check) => ({ check: check,
      text: page.words(26, 0, page.width - 36, check.text, 'small', { color: check.ok ? THEME.color.dim : THEME.color.text }) }));
    const gap = 4;
    const height = (list) => list.reduce((sum, l) => sum + l.text.height + gap, 0);
    // Too long for the space above the tools: the mouse wheel scrolls it.
    const scrolls = height(labels) > room;
    const space = scrolls ? room - 17 : room;
    let last = 0;   // (the furthest it scrolls: the end of the list shows)
    while (last < labels.length - 1 && height(labels.slice(last)) > space) {
      last++;
    }
    args.first = clamp(args.first || 0, 0, last);
    let end = args.first + 1;
    while (end < labels.length && height(labels.slice(args.first, end + 1)) <= space) {
      end++;
    }
    let y = 27;
    labels.forEach(({ check, text }, n) => {
      if (n < args.first || n >= end) {
        text.destroy();
        return;
      }
      // A click opens the menu where you can do it.
      const row = page.add(page.ui.add.rectangle(4, y - 1, page.width - 8, text.height + 2, 0xffffff, check.ok ? 0.001 : 0.07).setOrigin(0, 0));
      if (!check.ok && check.open) {
        row.name = 'task';
        row.setInteractive({ useHandCursor: true }).on('pointerdown', () => { check.open(page.ui); page.ui.pageOld = true; });
      }
      page.plain(10, y, check.ok ? '✔' : '✘', 'small', { color: check.ok ? '#91db69' : '#fca790' });
      text.setY(y);
      y += text.height + gap;
    });
    if (scrolls) {
      page.onWheel = (d) => { args.first = clamp(args.first + d, 0, last); page.ui.pageOld = true; };
      page.plain(10, y, (args.first + 1) + '-' + end + ' of ' + labels.length + ' (mouse wheel to scroll)', 'small', { color: THEME.color.dim });
      y += 17;
    }
    page.button(page.width / 2, y + 4, 'Open school', () => school.openSchool(),
      { size: 'large', origin: [0.5, 0], locked: !school.canOpen(), paint: 'picked' });
    return y + 44;
  },
};
