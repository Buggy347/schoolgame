// build-panel.js - part of the school game (index.html lists every file).
//  The Construction tab: everything that can be placed, grouped by what it is
//  (BUILD_TABS in data/rooms.js) in two rows: the building, and the furniture.
//  The tools (TOOLS in data/buildings.js) are cards. Next to them: undo and
//  redo, and the ways to the plans (project-panel.js) and the building's
//  condition (building-window.js). What a room is FOR: zones.js. And the
//  checklist for opening day.

const TOOL_CARD = { width: 74, least: 66, height: 78, gap: 4 };   // least: how narrow, to fit all in one row

PANELS.build = {
  bottom: true,
  width: 1010,
  still: true,
  closed: (school) => school.setTool(null),
  draw(page, args, school) {
    const planning = school.phase === 'planning';
    const ui = page.ui;
    const group = BUILD_TABS.find((g) => g.key === args.group) || BUILD_TABS[0];
    let right = undoButtons(page, school);
    if (!planning) {
      // (Before opening day there's only building.)
      const jobs = school.projects.length + (school.draft ? 1 : 0) + (school.hasOrders() ? 1 : 0);
      for (const [label, action, picked] of [['Condition', () => ui.openWindow('building'), false], ['Plans' + (jobs ? ' (' + jobs + ')' : ''), () => ui.togglePanel('project'), ui.isPanelOpen('project')]]) {
        right -= page.button(right, 7, label, action, { size: 'normal', picked: picked, origin: [1, 0] }).width + THEME.gap;
      }
    }
    // The two rows of tabs.
    let y = 9;
    for (const row of ['Building', 'Furniture']) {
      page.text(8, y + 4, row, 'small', { color: THEME.color.title });
      y = page.buttons(70, y, (row === 'Building' ? right : page.width) - 78, BUILD_TABS.filter((g) => g.row === row).map((g) => ({
        label: g.label, action: () => { args.group = g.key; school.setTool(null); }, opts: { picked: g === group, pad: { x: 7, y: 3 } },
      }))) + 2;
    }
    y = drawToolCards(page, y + 2, group.tools, school, Math.max(...BUILD_TABS.map((g) => g.tools.length)));
    const about = group.key === 'storage' ? school.lockerText()
      : planning ? 'Everything can be undone for free until opening day.'
        : group.row === 'Furniture' ? 'You pay now, and movers set it up after school. Nothing has to close. Until they come, you can take it back for free.'
          : 'What you draw goes into a plan first. Nothing costs money until you start the work. (Construction fences and temporary walls stand at once.)';
    page.words(8, y, page.width - 16, about, 'small', { color: THEME.color.dim });
    return y + 36;
  },
};

// Undo and redo, at the top right of a panel. Returns where they begin.
function undoButtons(page, school) {
  let right = page.width - 36;
  for (const [label, can, action] of [['Redo', school.canRedo(), () => school.redo()], ['Undo', school.canUndo(), () => school.undo()]]) {
    right -= page.button(right, 7, label, action, { size: 'normal', locked: !can, origin: [1, 0] }).width + THEME.gap;
  }
  return right;
}

// Tools as cards. most: the most cards any tab has, so the panel is as high for all of
// them. Returns the y under it.
function drawToolCards(page, y, tools, school, most) {
  const space = page.width - 16 + TOOL_CARD.gap;
  const wide = clamp(Math.floor(space / most), TOOL_CARD.least + TOOL_CARD.gap, TOOL_CARD.width + TOOL_CARD.gap);
  const high = TOOL_CARD.height + TOOL_CARD.gap;
  const perRow = Math.max(1, Math.floor(space / wide));
  tools.forEach((key, n) => toolCard(page, 8 + (n % perRow) * wide, y + Math.floor(n / perRow) * high, wide - TOOL_CARD.gap, key, TOOLS[key], school));
  return y + Math.ceil(most / perRow) * high;
}

// What a kind of room needs, in one sentence.
function roomNeedsText(use) {
  const t = ROOM_TYPES[use];
  const needs = Object.entries(t.needs).map(([kind, n]) => n + ' × ' + needName(kind));
  return t.text + ' Needs at least ' + t.minSize + ' tiles, ' + (t.doors ? t.doors + ' doors (one of them to the outside)' : 'a door') + (needs.length ? ', ' : '') + needs.join(', ') + '.' +
    (t.goodSize ? ' Under ' + t.goodSize + ' tiles it feels cramped, and people like it less.' : '');
}

// One tool: a picture, its name and its price.
function toolCard(page, x, y, width, key, tool, school) {
  const picked = school.tool === key;
  const card = page.add(page.ui.add.rectangle(x, y, width, TOOL_CARD.height, picked ? 0x6e5a1c : 0x45384a)
    .setOrigin(0, 0).setStrokeStyle(picked ? 2 : 1, picked ? THEME.color.windowEdge : 0x625565).setInteractive({ useHandCursor: true }));
  card.name = tool.label;
  card.paintState = picked ? 'picked' : 'normal';
  card.on('pointerdown', () => { school.setTool(key); page.ui.pageOld = true; });
  const g = page.add(page.ui.add.graphics({ x: x + width / 2, y: y + 17 }));
  drawToolIcon(g, key, tool);
  const middle = x + width / 2;
  const label = page.text(middle, y + 47, tool.act === 'room' ? (tool.use ? ROOM_TYPES[tool.use].label : HALL.label) : tool.label, 'small', { color: '#ffffff', align: 'center', lineSpacing: -4, wordWrap: { width: width - 2 } }).setOrigin(0.5, 0.5);
  label.setScale(Math.min(1, (width - 4) / label.width, 32 / label.height));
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
    // (What it takes away, crossed out.)
    if (tool.only === 'floor') {
      artBox(g, COVERS.vinyl.colors[0], -14, -14, 28, 28);
    } else if (tool.only) {
      small(0.95, -15, -15, () => BUILDING_ART[{ walls: 'wall', fences: 'metalfence', furniture: 'desk' }[tool.only]](g, 0, 0, none));
    }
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
  if (!tool.build && BUILDINGS[tool.act]) {
    return moneyText(BUILDINGS[tool.act].cost);   // (temporary walls and construction fences)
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

  // The right place to do something: a tab of the Construction panel (a key of BUILD_TABS),
  // or the zoning of a kind of room (a key of ROOM_TYPES), with its tool picked.
  openBuildAt(where) {
    if (BUILD_TABS.some((g) => g.key === where)) {
      this.openPanel('build', { group: where });
      return;
    }
    this.openPanel('zones', { tab: ROOM_GROUPS.find((g) => g.rooms.includes(where)).key });
    this.school.takeTool('room-' + where);
  },
  // The tab where a thing is (a key of TOOLS), with that thing picked.
  openItem(key) {
    this.openPanel('build', { group: BUILD_TABS.find((g) => g.tools.includes(key)).key });
    this.school.takeTool(key);
  },
  // The panel of the room at a tile.
  showRoom(tile) {
    this.openPanel('room', { tile: tile });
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

// The list is always as high, so nothing jumps: what doesn't fit scrolls.
// tools: how high the panel with the tools is; around: the title and the button
const CHECKLIST = { most: 330, least: 90, tools: 190, around: 78 };

PANELS.checklist = {
  noClose: true,
  ownScroll: true,
  draw(page, args, school) {
    if (school.phase !== 'planning') {
      return null;
    }
    const ui = page.ui;
    page.text(10, 7, 'Before the First Day of School', 'panelTitle');
    const checks = school.openingChecklist();
    const list = page.add(ui.add.container(0, 0));
    const inner = new Page(ui, list, page.width - SCROLL.width - 6, 0, args);
    let y = 0;
    // What's still to do comes first, then what's done.
    const part = (title, color, rows) => {
      if (rows.length === 0) {
        return;
      }
      inner.text(10, y, title + ' (' + rows.length + ')', 'small', { color: color, fontStyle: 'bold' });
      y += 19;
      for (const check of rows) {
        const text = inner.words(26, y, inner.width - 34, check.text, 'small', { color: check.ok ? THEME.color.dim : THEME.color.text });
        // A click opens the menu where you can do it.
        const row = inner.add(ui.add.rectangle(4, y - 1, inner.width - 6, text.height + 2, 0xffffff, check.ok ? 0.001 : 0.07).setOrigin(0, 0));
        list.sendToBack(row);
        if (!check.ok && check.open) {
          row.name = 'task';
          row.setInteractive({ useHandCursor: true }).on('pointerdown', () => { check.open(ui); ui.pageOld = true; });
        }
        inner.plain(10, y, check.ok ? '✔' : check.optional ? '○' : '✘', 'small', { color: check.ok ? '#91db69' : check.optional ? '#f9c22b' : '#fca790' });
        y += text.height + 5;
      }
      y += 5;
    };
    part('To do', THEME.color.title, checks.filter((c) => !c.ok));
    part('Done', '#91db69', checks.filter((c) => c.ok));
    const space = VIEW_HEIGHT - TOP_BAR.height - BOTTOM_BAR.height - 12 - CHECKLIST.around;
    const height = clamp(Math.min(space - CHECKLIST.tools, ui.sideRoom(page.width) - CHECKLIST.around), CHECKLIST.least, CHECKLIST.most);
    page.scroll(list, 29, height, y - 5);
    page.button(page.width / 2, 29 + height + 7, 'Open school', () => school.openSchool(),
      { size: 'large', origin: [0.5, 0], locked: !school.canOpen(), paint: 'picked' });
    return height + CHECKLIST.around;
  },
};
