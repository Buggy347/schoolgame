// project-panel.js - part of the school game (index.html lists every file).
//  The Plans panel (part of the Construction tab): what the movers bring, the plan
//  being drawn (phases, price, what closes, what's still missing), and the
//  projects the crews work on.

function daysText(days) {
  return days < 0.75 ? 'half a day' : days < 1.5 ? 'a day' : Math.round(days) + ' days';
}

PANELS.project = {
  width: 262,
  draw(page, args, school) {
    if (school.phase === 'planning') {
      return null;
    }
    const width = page.width - 20;
    page.text(10, 7, 'Plans', 'panelTitle');
    let y = 28;
    const put = (text, color) => {
      y += page.words(10, y, width, text, 'small', { color: color || THEME.color.soft }).height + 3;
    };
    // The movers.
    if (school.hasOrders()) {
      const n = school.ordersCount();
      put('Movers: ' + (n > 0 ? counted(n, 'piece') + ' of furniture' : 'a new use for a room') + '. ' + (school.ordersPaid > 0 ? moneyText(school.ordersPaid) + ' paid. ' : '') +
        'They come ' + school.moversWhen() + ', and nothing closes.', '#91db69');
      y = page.buttons(10, y, width, [{ label: 'Cancel, money back', action: () => school.cancelOrders() }]) + 4;
      page.line(y);
      y += 6;
    }
    if (!school.draft) {
      put('No plan yet. Draw what should change: walls, floors, doors. Nothing costs money until you start the work. Furniture needs no plan: movers set it up after school.', THEME.color.dim);
    } else {
      y = drawDraft(page, args, school, y, put, width);
    }

    // The projects the crews work on.
    for (const project of school.projects) {
      if (y > page.height - 70) {
        put('...and more', THEME.color.dim);
        break;
      }
      page.line(y + 2);
      y += 8;
      const phase = school.activePhase(project);
      const why = school.whyNoWork(project);
      put(project.name + (project.phases.length > 1 ? ' · phase ' + (project.phases.indexOf(phase) + 1) + ' of ' + project.phases.length : ''), '#ffffff');
      page.bar(10, y + 1, width, school.phaseShare(phase) * 100, 0xf79617, 7);
      y += 12;
      put(phase.steps && phase.steps[phase.at] && !why ? school.stepName(phase.steps[phase.at]) : why[0].toUpperCase() + why.slice(1), why ? '#f9c22b' : THEME.color.soft);
      const buttons = [{ label: 'Show', action: () => page.ui.goTo(school.phaseSpot(phase)) }];
      if (school.phase === 'school' && phase.state === 'building') {
        buttons.push({ label: 'Pause today', action: () => { project.paused = !project.paused; }, opts: { picked: project.paused } });
      }
      buttons.push(args.stopping === project.id
        ? { label: 'Really stop? ' + moneyText(school.refundOf(project)) + ' back', action: () => { args.stopping = null; school.stopProject(project); }, opts: { paint: 'picked' } }
        : { label: 'Stop', action: () => { args.stopping = project.id; } });
      y = page.buttons(10, y, width, buttons);
    }
    return y + 4;
  },
};

function drawDraft(page, args, school, y, put, width) {
  const draft = school.draft;
  const facts = school.aboutDraft();
  const n = draft.current;
  const phase = draft.phases[n];
  const about = facts.phases[n];
  y = page.buttons(10, y, width, draft.phases.map((p, k) => ({
    label: 'Phase ' + (k + 1), action: () => { draft.current = k; school.draftChanged(); }, opts: { picked: k === n },
  })).concat([{ label: '+', action: () => school.addPhase() }]));
  const line = (text, color) => { y += page.words(10, y, width, text, 'small', { color: color || THEME.color.soft }).height + 3; };

  const price = about.price;
  if (Object.keys(phase.changes).length === 0 && phase.systems.length === 0) {
    line('Empty: what you draw now goes into this phase. Phases are done one after the other.', THEME.color.dim);
  }
  if (price.shell > 0) line('New space: ' + moneyText(price.shell));
  if (price.outside > 0) line('Paths and fences: ' + moneyText(price.outside));
  if (price.inside > 0) {
    line('Renovation: ' + moneyText(price.inside - (price.saved || 0)), '#91db69');
    line('Building this new would cost ' + moneyText(price.asNew), THEME.color.dim);
  }
  if (price.systems > 0) line(phase.systems.map((s) => 'New ' + SYSTEMS[s.key].label.toLowerCase() + ', ' + (school.wings[s.wing] || {}).name).join('\n') + ': ' + moneyText(price.systems));
  if (price.surprises > 0) line('Dealing with what the survey found: ' + moneyText(price.surprises), '#f9c22b');
  if (price.temps > 0) line('Fences and temporary walls: ' + moneyText(price.temps));
  if (price.work > 0) line('Takes about ' + (phase.when === 'summer' || school.phase === 'summer' ? daysText(about.days.summer) + ' of summer' : daysText(about.days.school)) +
    (school.phase === 'school' && phase.when === 'now' ? ' (summer: ' + daysText(about.days.summer) + ')' : ''));
  if (!about.heavy && price.work > 0) line('Light work: after school, nothing closes.', THEME.color.dim);

  // What it does to the school.
  const e = about.effects;
  if (e.rooms.length > 0) {
    line('Closed meanwhile: ' + e.rooms.slice(0, 4).map((r) => school.roomName(r)).join(', ') + (e.rooms.length > 4 ? '...' : ''), '#f9c22b');
  }
  if (e.cutOff.length > 0) line('Nobody can reach: ' + e.cutOff.slice(0, 4).map((r) => school.roomName(r)).join(', '), '#fca790');
  if (e.only.length > 0) line('No other ' + e.only.map((use) => ROOM_TYPES[use].label.toLowerCase()).join(', ') + ' in the meantime', '#fca790');
  if (e.moves.length > 0) {
    const homeless = e.moves.filter((m) => !m.to);
    if (e.moves.length > homeless.length) line(counted(e.moves.length - homeless.length, 'class moves', 'classes move') + ' to spare rooms', '#91db69');
    if (homeless.length > 0) {
      line(counted(homeless.length, 'class has', 'classes have') + ' no spare room: ' + homeless.slice(0, 3).map((m) => courseName(m.lesson)).join(', ') +
        (homeless.length > 3 ? '...' : '') + '. A portable classroom, or waiting for summer, helps.', '#fca790');
    }
  }
  if (about.gaps.length > 0) line('Students can walk in at ' + counted(about.gaps.length, 'red tile') + '.', '#fca790');

  const list = [{ label: phase.when === 'summer' ? 'When: next summer' : 'When: right away', action: () => { phase.when = phase.when === 'now' ? 'summer' : 'now'; school.draftChanged(); }, opts: { picked: phase.when === 'summer' } }];
  if (facts.gaps > 0) list.unshift({ label: 'Close off the work', action: () => school.addTempWalls(), opts: { paint: 'picked' } });
  if (draft.phases.length > 1) list.push({ label: 'Remove phase', action: () => school.removePhase(n) });
  y = page.buttons(10, y + 2, width, list);
  y = page.buttons(10, y, width, [
    { label: 'Noisy work after 3:00', action: () => { draft.quiet = !draft.quiet; school.draftChanged(); }, opts: { picked: draft.quiet } },
    { label: 'Big crew +15%', action: () => { draft.big = !draft.big; school.draftChanged(); }, opts: { picked: draft.big } },
  ]);
  const why = school.whyNotStart();
  page.plain(10, y + 2, 'Together ' + moneyText(facts.total), 'panelTitle');
  y += 24;
  if (why) line(why, '#fca790');
  return page.buttons(10, y, width, [
    { label: 'Start work', action: () => { if (school.startProject()) page.ui.closePanel('bottom'); }, opts: { size: 'normal', locked: !!why, paint: 'picked' } },
    { label: 'Drop', action: () => school.dropDraft(), opts: { size: 'normal' } },
  ]);
}

BOTTOM_BUTTONS.push({ label: 'Plans', key: 'J', keyOnly: true, action: (ui) => ui.togglePanel('project'), show: (ui) => ui.school.phase !== 'planning' });
