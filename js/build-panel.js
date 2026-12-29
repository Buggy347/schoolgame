// build-panel.js - part of the school game (index.html lists every file).
//  The Construction tab: the build tools (TOOLS in data/buildings.js) as cards
//  with a picture and a price, and the ways to the plans (project-panel.js)
//  and the building's condition (building-window.js). And the checklist for
//  opening day.

const TOOL_CARD = { width: 76, height: 74, gap: 4 };

PANELS.build = {
  bottom: true,
  width: 1010,
  still: true,
  closed: (school) => school.setTool(null),
  draw(page, args, school) {
    const planning = school.phase === 'planning';
    args.group = args.group || 'structure';
    const ui = page.ui;
    // The parts of the tab. (Before opening day there's only building.)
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
      page.add(ui.add.rectangle(x + 5, 8, 1, 24, 0x625565).setOrigin(0, 0));
      x += 16;
    }
    page.buttons(x, 10, page.width - x - 34, TOOL_GROUPS.map((g) => ({
      label: g.label, action: () => { args.group = g.key; }, opts: { picked: args.group === g.key, pad: { x: 8, y: 3 } },
    })));
    const tools = Object.entries(TOOLS).filter(([, t]) => t.group === args.group && !(planning && t.act === 'tempwall'));
    const perRow = Math.max(1, Math.floor((page.width - 16 + TOOL_CARD.gap) / (TOOL_CARD.width + TOOL_CARD.gap)));
    tools.forEach(([key, tool], n) => {
      toolCard(page, 8 + (n % perRow) * (TOOL_CARD.width + TOOL_CARD.gap), 40 + Math.floor(n / perRow) * (TOOL_CARD.height + TOOL_CARD.gap), key, tool, school);
    });
    const y = 40 + Math.ceil(tools.length / perRow) * (TOOL_CARD.height + TOOL_CARD.gap);
    page.plain(8, y, planning ? 'Everything can be undone for free until opening day.'
      : 'What you draw goes into a plan first. Nothing costs money until you start the work.', 'small', { color: THEME.color.dim });
    return y + 21;
  },
};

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
  const label = page.text(middle, y + 45, tool.label, 'small', { color: '#ffffff', align: 'center', lineSpacing: -4, wordWrap: { width: TOOL_CARD.width - 2 } }).setOrigin(0.5, 0.5);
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
  if (tool.cover) {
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
  } else {
    small(0.95, -15, -15, () => BUILDING_ART[tool.act === 'tempwall' ? 'tempwall' : tool.build](g, 0, 0, none));
  }
}

function toolPrice(tool) {
  if (tool.act === 'wing') {
    return moneyText(PRICES.shell) + '/tile';
  }
  if (tool.act === 'portable') {
    return moneyText(PRICES.portable);
  }
  if (tool.act === 'tempwall') {
    return moneyText(BUILDINGS.tempwall.cost);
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
    page.text(10, 7, 'Before the first day', 'panelTitle');
    let y = 28;
    for (const check of school.openingChecklist()) {
      page.plain(10, y, check.ok ? '✔' : '✘', 'small', { color: check.ok ? '#91db69' : '#fca790' });
      const label = page.words(26, y, page.width - 36, check.text, 'small', { color: check.ok ? THEME.color.dim : THEME.color.text });
      y += label.height + 4;
    }
    page.button(page.width / 2, y + 6, 'Open school', () => school.openSchool(),
      { size: 'large', origin: [0.5, 0], locked: !school.canOpen(), paint: 'picked' });
    return y + 48;
  },
};
