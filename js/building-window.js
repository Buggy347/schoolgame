// building-window.js - part of the school game (index.html lists every file).
//  The Building window: every wing with its roof, heating, pipes and wiring.
//  Repairs, putting a replacement into the plan, and surveys.

WINDOWS.building = {
  width: 720,
  height: 500,
  title: 'Building condition',
  draw(page, args, school) {
    page.plain(230, 20, 'Under ' + WEAR.worn + ', things break down. A repair is cheap, but doesn\'t last.', 'small', { color: THEME.color.dim });
    const wings = school.ownWings().filter((w) => school.floors.includes(w.id)).sort((a, b) => worstOf(a) - worstOf(b));
    const perPage = Math.max(1, Math.floor((page.height - 110) / 92));
    args.first = clamp(args.first || 0, 0, Math.max(0, wings.length - perPage));
    let y = 48;
    for (const wing of wings.slice(args.first, args.first + perPage)) {
      const tiles = school.wingTiles(wing.id).length;
      page.line(y - 4);
      page.plain(16, y, wing.name, 'panelTitle');
      page.plain(16, y + 19, (wing.built < 1 ? 'from the 1960s' : 'from year ' + wing.built) + ', ' + tiles + ' tiles', 'small', { color: THEME.color.dim });
      if (school.year - wing.built >= 5) {
        const cost = school.surveyCost(wing.id);
        page.button(16, y + 40, wing.surveyed === school.year ? 'Surveyed' : 'Survey ' + moneyText(cost), () => school.surveyWing(wing.id),
          { locked: wing.surveyed === school.year || !school.canAfford('construction', cost) });
      }
      Object.entries(SYSTEMS).forEach(([key, system], n) => {
        const x = 176 + n * 134;
        const value = wing.systems[key];
        page.plain(x, y, system.label + (wing.broken[key] ? ' BROKEN' : ' ' + Math.round(value)), 'small', { color: wing.broken[key] ? '#fca790' : '#ffffff' });
        page.bar(x, y + 17, 122, value, wing.broken[key] ? 0xe83b3b : undefined, 8);
        const repair = school.repairCost(wing.id, key);
        const useful = wing.broken[key] || value < WEAR.repairedMost - 4;
        page.button(x, y + 30, 'Repair ' + shortMoney(repair), () => school.repairSystem(wing.id, key), { locked: !useful || !school.canAfford('running', repair) });
        const planned = !!school.draft && school.draft.phases.some((p) => p.systems.some((s) => s.wing === wing.id && s.key === key));
        const busy = school.projects.some((p) => p.phases.some((f) => f.state !== 'done' && f.systems.some((s) => s.wing === wing.id && s.key === key)));
        page.button(x, y + 55, busy ? 'Being replaced' : planned ? 'In the plan ✔' : 'Replace ' + shortMoney(school.systemCost(wing.id, key).price),
          () => school.planSystem(wing.id, key), { locked: busy || value > 95, picked: planned });
      });
      y += 92;
    }
    y = page.height - 58;
    page.line(y);
    page.button(16, y + 10, (school.policy.autoRepair ? '✔ ' : '') + 'Repair breakdowns at once', () => { school.policy.autoRepair = !school.policy.autoRepair; }, { picked: school.policy.autoRepair });
    page.plain(16, y + 36, 'Repairs come from the Operating Budget. Replacing comes from the New Construction Budget.', 'small', { color: THEME.color.dim });
    if (wings.length > perPage) {
      page.button(page.width - 150, y + 10, '▲', () => { args.first--; }, { locked: args.first === 0 });
      page.button(page.width - 110, y + 10, '▼', () => { args.first++; }, { locked: args.first + perPage >= wings.length });
    }
    if (school.draft) {
      page.button(page.width - 16, y + 34, 'To the plan', () => { page.ui.closeWindow(); page.ui.openPanel('project'); }, { origin: [1, 0], stay: true, paint: 'picked' });
    }
  },
};
function worstOf(wing) {
  return Math.min(...Object.keys(SYSTEMS).map((key) => (wing.broken[key] ? -1 : wing.systems[key])));
}

BOTTOM_BUTTONS.push({ label: 'Condition', key: 'G', keyOnly: true, action: (ui) => ui.toggleWindow('building'), show: (ui) => ui.school.phase !== 'planning' });

// On the left: what's broken.
SIDE_SOURCES.push((school) => (school.phase === 'planning' ? [] : school.ownWings().flatMap((w) => Object.keys(SYSTEMS).filter((key) => w.broken[key]).map((key) => ({
  text: SYSTEMS[key].broken + ' · ' + w.name, color: '#fca790', action: () => school.scene.get('UI').openWindow('building'),
})))));
