// build-panel.js - part of the school game (index.html lists every file).
//  The Build panel: the tools (TOOLS in data/buildings.js) in tabs, with
//  their prices. And the checklist for opening day.

PANELS.build = {
  bottom: true,
  width: 560,
  still: true,
  closed: (school) => school.setTool(null),
  draw(page, args, school) {
    args.group = args.group || 'structure';
    page.buttons(8, 6, page.width - 40, TOOL_GROUPS.map((g) => ({
      label: g.label, action: () => { args.group = g.key; }, opts: { picked: args.group === g.key },
    })));
    const tools = Object.entries(TOOLS).filter(([, t]) => t.group === args.group &&
      !(school.phase === 'planning' && t.act === 'tempwall'));
    const y = page.buttons(8, 34, page.width - 16, tools.map(([key, t]) => ({
      label: t.label + toolPrice(t),
      action: () => school.setTool(key),
      opts: { picked: school.tool === key },
    })));
    page.plain(8, y + 2, school.phase === 'planning' ? 'Everything can be undone for free until opening day.'
      : 'This goes into a plan first: see Projects.', 'small', { color: THEME.color.dim });
    return y + 22;
  },
};

function toolPrice(tool) {
  if (tool.act === 'wing') {
    return ' ' + moneyText(PRICES.shell) + '/tile';
  }
  if (tool.act === 'portable') {
    return ' ' + moneyText(PRICES.portable);
  }
  if (tool.act === 'tempwall') {
    return ' ' + moneyText(BUILDINGS.tempwall.cost);
  }
  const cost = tool.build ? BUILDINGS[tool.build].cost : tool.cover ? COVERS[tool.cover].cost : 0;
  return cost ? ' ' + moneyText(cost) : '';
}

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
    if (school.ownWings().length === 0) {
      page.button(page.width / 2, y + 2, 'Build an example school', () => school.buildExample(), { origin: [0.5, 0] });
      y += 26;
    }
    page.button(page.width / 2, y + 6, 'Open school', () => school.openSchool(),
      { size: 'large', origin: [0.5, 0], locked: !school.canOpen(), paint: 'picked' });
    return y + 48;
  },
};
