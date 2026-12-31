// projects.js - part of the school game (index.html lists every file).
//  Projects: plans that were paid for and are being built (or wait for their
//  moment). A project has phases, done one after the other. A phase goes
//  through steps: temporary walls first, then clearing, demolition, slab,
//  pipes, walls, fences, floors, and the temporary walls come down. At the very end,
//  after school, the movers bring the furniture. Who does the work: crews.js.
//  (Methods of the school scene.)
//
//  this.projects = [{
//    id, name, quiet, big, paid, paused (true for the rest of the day),
//    trouble (a surprise that stopped the work, see surprises.js, or null),
//    phases: [{ changes: [[tile, change]...], temps, when, systems, price, heavy,
//      area: [tiles], state: 'waiting' | 'building' | 'ready' | 'done',
//      steps: [{ key, noisy, jobs: [{ i, left (worker-minutes), by (a worker) }] }],
//      at: the step it's in, work: worker-minutes in all }] }]

const CREW = { size: 4, big: 8, start: TIME.dayStart + 10, end: TIME.dayEnd - 10, summerSpeed: 2 };
const NOISE = { near: 8, far: 15, nearAmount: -4, farAmount: -1.5 };   // tiles from the work, and what it does to a class
const REFUND = 0.7;       // stopping a project: this much of the unbuilt part comes back

const STEP_NAMES = {
  temp: 'Closing it off', clear: 'Clearing', demolish: 'Demolition', unslab: 'Tearing down', slab: 'Slab and roof', pipes: 'Water pipes',
  walls: 'Walls, windows, doors', fence: 'Fences', use: 'Changing the use', cover: 'Floors', furnish: 'Furniture', untemp: 'Opening it up again',
};

Object.assign(SchoolScene.prototype, {

  startProjects() {
    this.projects = [];
    this.nextProjectId = 1;
    this.projectsDone = 0;
    this.busyTiles = null;
  },

  // Why the plan can't start now: a text, or ''.
  whyNotStart() {
    if (this.isDraftEmpty()) {
      return 'Draw something first, or pick work in the Building window';
    }
    const facts = this.aboutDraft();
    if (facts.gaps > 0) {
      return 'Students can walk into the work: close it off';
    }
    if (!this.canAfford('construction', facts.total)) {
      return 'It costs ' + moneyText(facts.total) + ', there is ' + moneyText(this.money.construction);
    }
    return '';
  },

  // The plan becomes a project: paid now, built as soon as it can.
  startProject() {
    if (this.whyNotStart()) {
      return null;
    }
    const facts = this.aboutDraft();
    const project = {
      id: this.nextProjectId++, name: this.nameProject(), quiet: this.draft.quiet, big: this.draft.big, paid: facts.total, paused: false, trouble: null,
      phases: this.draft.phases.map((p, n) => ({
        changes: Object.keys(p.changes).map((i) => [+i, p.changes[i]]), temps: p.temps, when: p.when, systems: p.systems,
        price: facts.phases[n].price.total, heavy: facts.phases[n].heavy, area: [], state: 'waiting', steps: null, at: 0, work: Math.max(1, facts.phases[n].price.work),
      })).filter((p) => p.changes.length > 0 || p.systems.length > 0),
    };
    this.spend('construction', facts.total);
    this.count('built', facts.total);
    this.projects.push(project);
    this.draft = null;
    this.clearHistory();
    this.draftChanged();
    this.projectsChanged();
    this.addNews('Work is planned: ' + project.name + '.', 'plain');
    return project;
  },

  // A name for a project, from what it does.
  nameProject() {
    const uses = new Set();
    let slabs = 0;
    let systems = 0;
    let portable = false;
    for (const phase of this.draft.phases) {
      systems += phase.systems.length;
      for (const c of Object.values(phase.changes)) {
        slabs += c.floor > 0 ? 1 : 0;
        portable = portable || !!c.prefab;
        if (c.use) uses.add(ROOM_TYPES[c.use].label.toLowerCase());
      }
    }
    const what = portable && slabs <= PORTABLE.width * PORTABLE.height ? 'portable classroom' : slabs > 0 ? 'new building' + (uses.size ? ' with ' + [...uses].slice(0, 2).join(' and ') : '')
      : uses.size ? [...uses].slice(0, 2).join(' and ') : systems ? 'new ' + this.draft.phases.flatMap((p) => p.systems).slice(0, 2).map((s) => SYSTEMS[s.key].label.toLowerCase()).join(' and ') : 'renovation';
    return what[0].toUpperCase() + what.slice(1);
  },

  projectsChanged() {
    this.busyTiles = null;
    this.overlayOld = true;
    const ui = this.scene.get('UI');
    if (ui && ui.ready) {
      ui.pageOld = true;
    }
  },

  activePhase(project) {
    return project.phases.find((p) => p.state !== 'done') || null;
  },
  // Is a project working on this tile (or about to)?
  isBusyTile(i) {
    if (!this.busyTiles) {
      this.busyTiles = new Set();
      for (const p of this.projects) {
        for (const phase of p.phases) {
          if (phase.state !== 'done') {
            phase.changes.forEach(([t]) => this.busyTiles.add(t));
            phase.area.forEach((t) => this.busyTiles.add(t));
          }
        }
      }
    }
    return this.busyTiles.has(i);
  },

  // Rooms only close and open while nobody has class: so nobody is in the
  // middle of a lesson when it moves.
  isQuietMoment() {
    return this.phase === 'summer' || (this.phase === 'school' && (this.minute < TIME.arrive || (this.minute > TIME.leave + 20 && !this.detentionOn())));
  },
  schoolPeopleIn(area) {
    const tiles = new Set(area);
    return [...this.students, ...this.staff].some((p) => p.here && tiles.has(this.tileIndex(p.tileX, p.tileY)));
  },

  // ----- FROM PHASE TO PHASE -----

  updateProjects() {
    if (this.projects.length === 0 || (this.phase !== 'school' && this.phase !== 'summer')) {
      return;
    }
    for (const project of this.projects.slice()) {
      const phase = this.activePhase(project);
      if (phase.state === 'waiting' && this.isQuietMoment() && (phase.when !== 'summer' || this.phase === 'summer')) {
        this.beginPhase(project, phase);
      } else if (phase.state === 'building') {
        const step = phase.steps[phase.at];
        if (step.jobs.length === 0) {
          this.endStep(project, phase, step);
        }
      } else if (phase.state === 'ready' && this.isQuietMoment()) {
        this.endPhase(project, phase);
      }
    }
  },

  beginPhase(project, phase) {
    const changes = Object.fromEntries(phase.changes);
    const area = this.phaseArea(changes);
    if (this.schoolPeopleIn(area)) {
      return;   // wait until everyone has left
    }
    if (phase.systems.length === 0 && !phase.changes.some(([i, c]) => this.isCrewWork(i, c))) {
      // Nothing for a crew: another use for a room, and furniture (see endPhase).
      this.applyChanges(phase.changes.filter(([, c]) => 'use' in c).map(([i, c]) => [i, { use: c.use }]));
      phase.state = 'ready';
      this.projectsChanged();
      return;
    }
    phase.heavy = area.size > 0;
    phase.area = [...area];
    // (The first phases may have changed the building: look at it again.)
    const temps = this.phase === 'school' ? this.withTempWalls(area, phase.temps) : [];
    const more = temps.filter((i) => !phase.temps.includes(i));
    if (this.phase === 'school' && more.length > 0) {
      this.spend('construction', this.tempsCost(more));
    }
    phase.temps = temps;
    phase.steps = this.makeSteps(phase);
    phase.work = Math.max(1, phase.steps.reduce((sum, s) => sum + s.jobs.reduce((a, j) => a + j.left, 0), 0));
    phase.at = 0;
    phase.state = 'building';
    this.fixKnownSurprises(phase);
    this.closeArea(phase, 1);
    this.projectsChanged();
    this.addNews('Crews start: ' + this.phaseName(project, phase) + '.', 'plain', this.phaseSpot(phase));
  },

  isTemp(i) {
    return this.buildings[i] === 'tempwall' || this.buildings[i] === 'fence';
  },
  // Put up by a crew, that still needs it?
  isProjectTemp(i) {
    return this.isTemp(i) && this.projects.some((p) => p.phases.some((ph) => (ph.state === 'building' || ph.state === 'ready') && ph.temps.includes(i)));
  },
  // Is there work for a crew in this change, or only for the movers?
  isCrewWork(i, c) {
    const now = this.buildings[i];
    return 'floor' in c || 'cover' in c || !!c.pipes || !!c.prefab || ('building' in c && ((!!c.building && !this.isFurniture(c.building)) || (!!now && !this.isFurniture(now))));
  },
  phaseName(project, phase) {
    return project.name + (project.phases.length > 1 ? ', phase ' + (project.phases.indexOf(phase) + 1) : '');
  },
  phaseSpot(phase) {
    const i = phase.changes.length > 0 ? phase.changes[Math.floor(phase.changes.length / 2)][0] : phase.steps ? (phase.steps.flatMap((s) => s.jobs)[0] || {}).i : undefined;
    return i === undefined ? null : { x: this.tileX(i), y: this.tileY(i) };
  },

  // Close the area (1), or open it again (0).
  closeArea(phase, closed) {
    if (phase.area.length === 0) {
      return;
    }
    const others = new Set(this.projects.flatMap((p) => p.phases).filter((p) => p !== phase && p.state !== 'done' && p.state !== 'waiting').flatMap((p) => p.area));
    for (const i of phase.area) {
      this.closedAt[i] = closed || others.has(i) ? 1 : 0;
    }
    this.mapChanged([]);
  },

  // The steps of a phase, each with its jobs.
  makeSteps(phase) {
    const steps = [];
    const add = (key, noisy, jobs) => {
      if (jobs.length > 0) {
        steps.push({ key: key, noisy: noisy, jobs: jobs.map(([i, work]) => ({ i: i, left: work, by: null })) });
      }
    };
    const list = phase.changes;
    const wall = (kind) => kind !== null && kind !== undefined && BUILDINGS[kind].wall === true;
    const now = (i) => this.buildings[i];
    const closed = new Set(phase.area);
    const fence = (kind) => !!kind && BUILDINGS[kind].outdoor === true;
    add('temp', false, phase.temps.filter((i) => now(i) === null).map((i) => [i, BUILDINGS[this.tempKind(i)].work]));
    // (Furniture that only makes place for other furniture, where nothing is closed: the movers do it.)
    add('clear', false, list.filter(([i, c]) => ('building' in c && now(i) !== null && !wall(now(i)) && (closed.has(i) || fence(now(i)) || wall(c.building) || c.floor === 0)) ||
      (c.cover === null && this.isPaved(i))).map(([i]) => [i, PRICES.clearWork]));
    add('demolish', true, list.filter(([i, c]) => 'building' in c && wall(now(i))).map(([i]) => [i, PRICES.demolishWork]));
    add('unslab', true, list.filter(([, c]) => c.floor === 0).map(([i]) => [i, PRICES.removeShellWork]));
    add('slab', true, list.filter(([, c]) => c.floor > 0).map(([i, c]) => [i, c.prefab ? PRICES.prefabWork : PRICES.shellWork]));
    const pipes = list.filter(([i, c]) => c.pipes && !this.pipes[i]);
    add('pipes', true, pipes.map(([i]) => [i, PRICES.pipesWork * this.countGroups(pipes.map(([t]) => t)) / pipes.length]));
    add('walls', true, list.filter(([, c]) => c.building && wall(c.building)).map(([i, c]) => [i, c.prefab ? 1 : BUILDINGS[c.building].work]));
    add('fence', false, list.filter(([, c]) => fence(c.building)).map(([i, c]) => [i, BUILDINGS[c.building].work]));
    add('use', false, list.filter(([, c]) => 'use' in c).slice(0, 1).map(([i]) => [i, 1]));
    add('cover', false, list.filter(([, c]) => c.cover).map(([i, c]) => [i, COVERS[c.cover].work]));
    add('furnish', false, list.filter(([, c]) => c.prefab && c.building && !wall(c.building)).map(([i]) => [i, 1]));   // (a portable comes with its furniture)
    for (const s of phase.systems) {
      const wing = this.wingTiles(s.wing);
      const spots = wing.filter((i, n) => n % 6 === 0);
      const work = this.systemCost(s.wing, s.key).work;
      add('system-' + s.key, !!SYSTEMS[s.key].noisy, spots.map((i) => [i, work / spots.length]));
    }
    steps.forEach((step) => {
      const system = step.key.startsWith('system-') && phase.systems.find((s) => 'system-' + s.key === step.key);
      if (system) {
        step.wing = system.wing;
      }
    });
    add('untemp', false, phase.temps.map((i) => [i, BUILDINGS[this.tempKind(i)].work / 2]));
    if (steps.length === 0) {
      add('use', false, [[list.length ? list[0][0] : 0, 0]]);
    }
    return steps;
  },

  // What's still to come of a phase's changes (for the map).
  changesLeft(phase) {
    return phase.changes.filter(([i, c]) => Object.keys(c).some((k) => TILE_LAYERS[k] && this[TILE_LAYERS[k]][i] !== c[k]))
      .map(([i, c]) => [i, Object.fromEntries(Object.entries(c).filter(([k]) => !TILE_LAYERS[k] || this[TILE_LAYERS[k]][i] !== c[k]))]);
  },

  stepName(step) {
    return step.key.startsWith('system-') ? 'New ' + SYSTEMS[step.key.slice(7)].label.toLowerCase() : STEP_NAMES[step.key];
  },
  // How far a phase is: 0 to 1.
  phaseShare(phase) {
    if (phase.state === 'done' || phase.state === 'ready') return 1;
    if (!phase.steps) return 0;
    const left = phase.steps.slice(phase.at).reduce((sum, s) => sum + s.jobs.reduce((a, j) => a + j.left, 0), 0);
    return clamp(1 - left / phase.work, 0, 1);
  },

  // One job is finished: the tile changes. False if something is in the way.
  finishJob(project, phase, step, job) {
    const i = job.i;
    const change = (phase.changes.find(([t]) => t === i) || [0, {}])[1];
    const solid = (kind) => kind && !BUILDINGS[kind].walk;
    const inTheWay = (kind) => solid(kind) && this.isSomeoneAt(this.tileX(i), this.tileY(i), true);
    let result = null;
    if (step.key === 'temp') {
      if (inTheWay('tempwall')) return false;
      result = { building: this.tempKind(i) };
    } else if (step.key === 'untemp') {
      result = this.isTemp(i) ? { building: null } : null;
    } else if (step.key === 'clear' || step.key === 'demolish') {
      if (step.key === 'demolish' && this.meetSurprise(project, i)) {
        return false;   // it waits: see surprises.js
      }
      result = 'building' in change ? { building: null } : {};
      if (change.cover === null && this.isPaved(i)) {
        result.cover = null;
      }
    } else if (step.key === 'unslab') {
      result = { floor: 0 };
    } else if (step.key === 'slab') {
      result = { floor: change.floor, wingKind: change.wingKind };
    } else if (step.key === 'pipes') {
      if (this.meetSurprise(project, i)) {
        return false;
      }
      result = { pipes: 1 };
    } else if (step.key === 'walls' || step.key === 'fence' || step.key === 'furnish') {
      if (inTheWay(change.building)) return false;
      result = { building: change.building, turn: change.turn || 0 };
    } else if (step.key === 'cover') {
      result = { cover: change.cover };
    } else if (step.key === 'use') {
      this.applyChanges(phase.changes.filter(([, c]) => 'use' in c).map(([t, c]) => [t, { use: c.use }]));
    }
    if (result) {
      this.makeWings([[i, result]]);
      this.applyChanges([[i, result]]);
    }
    return true;
  },

  endStep(project, phase, step) {
    if (step.key.startsWith('system-')) {
      this.renewSystem(step.wing, step.key.slice(7));
    }
    phase.at++;
    if (phase.at >= phase.steps.length) {
      phase.state = 'ready';   // it opens when nobody has class
    }
    this.projectsChanged();
  },

  endPhase(project, phase) {
    // Everyone has gone home: the movers bring the furniture. (Someone in the way: a bit later.)
    const pieces = phase.changes.filter(([i, c]) => 'building' in c && !c.prefab && (c.building === null || this.isFurniture(c.building)) &&
      this.floors[i] && (this.buildings[i] === null || this.isFurniture(this.buildings[i])) && (this.buildings[i] !== c.building || (c.building !== null && this.turns[i] !== (c.turn || 0))));
    if (pieces.some(([i, c]) => c.building && this.isSomeoneAt(this.tileX(i), this.tileY(i), true))) {
      return;
    }
    if (pieces.length > 0) {
      this.applyChanges(pieces.map(([i, c]) => [i, { building: c.building, turn: c.turn || 0 }]));
    }
    phase.state = 'done';
    this.closeArea(phase, 0);
    phase.area = [];
    phase.steps = null;
    this.projectsChanged();
    this.settleSketches();   // (a zone that was waiting for these walls, see sketches.js)
    this.addNews('Finished: ' + this.phaseName(project, phase) + '.', 'good', this.phaseSpot(phase));
    if (!this.activePhase(project)) {
      this.projects = this.projects.filter((p) => p !== project);
      this.projectsDone++;
      if (project.paid > 20000) {
        this.rememberTown('Finished: ' + project.name.toLowerCase(), Math.min(3, project.paid / 60000), 15);
      }
    }
  },

  // What comes back when a project is stopped now.
  refundOf(project) {
    let refund = 0;
    for (const phase of project.phases) {
      refund += phase.state === 'waiting' ? phase.price : phase.state === 'building' ? phase.price * (1 - this.phaseShare(phase)) * REFUND : 0;
    }
    return Math.round(refund / 100) * 100;
  },
  // Stop: what's built stays as it is.
  stopProject(project) {
    this.money.construction += this.refundOf(project);
    this.projects = this.projects.filter((p) => p !== project);
    for (const phase of project.phases) {
      if (phase.state === 'building' || phase.state === 'ready') {
        this.applyChanges(phase.temps.filter((i) => this.isTemp(i)).map((i) => [i, { building: null }]));
        this.closeArea(phase, 0);
      }
    }
    this.crew.forEach((w) => { if (w.project === project.id) w.job = null; });
    this.addNews('Stopped: ' + project.name + '. What was built stays.', 'plain');
    this.projectsChanged();
  },

  // ----- WHEN THEY MAY WORK -----

  // May the crew work on this now? '' = yes, or the reason.
  whyNoWork(project) {
    const phase = this.activePhase(project);
    if (project.trouble) return 'stopped: ' + (project.trouble.text || 'something was found');
    if (!phase || phase.state === 'waiting') {
      return phase && phase.when === 'summer' && this.phase !== 'summer' ? 'waits for summer' : 'starts when everyone has gone home';
    }
    if (phase.state === 'ready') return 'opens after school';
    if (this.minute < CREW.start || this.minute > CREW.end) return 'the crew is at home';
    if (this.phase === 'summer') return '';
    if (project.paused) return 'paused for today';
    const step = phase.steps[phase.at];
    const afterSchool = this.minute > TIME.leave + 10 || this.minute < TIME.arrive;
    if (!phase.heavy) {
      return afterSchool || (step.noisy && !project.quiet) ? '' : step.noisy ? 'noisy work waits until 3:00' : 'the crew comes after school';
    }
    if (step.key === 'temp' || step.key === 'untemp') return '';
    if (!this.isSealed(phase)) return 'waits until it\'s closed off';
    if (step.noisy && project.quiet && this.minute < TIME.leave) return 'noisy work waits until 3:00';
    return '';
  },

  // Can nobody walk into the work? If there's a gap (a summer project that
  // runs late, a wall another project took away), walls are added first.
  isSealed(phase) {
    if (phase.sealedAt === this.mapVersion) {
      return phase.sealed;
    }
    const gaps = this.findGaps(new Set(phase.area), []);
    phase.sealed = gaps.length === 0 && !this.schoolPeopleIn(phase.area);
    if (gaps.length > 0) {
      this.sealGaps(phase, gaps);
      phase.sealedAt = this.mapVersion;
    } else {
      phase.sealedAt = phase.sealed ? this.mapVersion : -1;   // (someone is still in there: look again)
    }
    return phase.sealed;
  },
  sealGaps(phase, gaps) {
    const more = gaps.filter((i) => !phase.temps.includes(i));
    this.spend('construction', this.tempsCost(more));
    phase.temps = phase.temps.concat(more);
    const job = (i, work) => ({ i: i, left: work, by: null });
    phase.steps.splice(phase.at, 0, { key: 'temp', noisy: false, jobs: gaps.filter((i) => this.buildings[i] === null).map((i) => job(i, BUILDINGS[this.tempKind(i)].work)) });
    let last = phase.steps[phase.steps.length - 1];
    if (last.key !== 'untemp') {
      last = { key: 'untemp', noisy: false, jobs: [] };
      phase.steps.push(last);
    }
    last.jobs.push(...more.map((i) => job(i, BUILDINGS[this.tempKind(i)].work / 2)));
  },

  // Every morning: a pause is over.
  projectsMorning() {
    this.projects.forEach((p) => { p.paused = false; });
  },
  // The school year starts, and something isn't finished.
  lateProjects() {
    for (const project of this.projects) {
      const phase = this.activePhase(project);
      if (phase && phase.state === 'building' && phase.heavy) {
        this.addNews(project.name + ' isn\'t finished: it goes on, closed off from the students.', 'bad', this.phaseSpot(phase));
      }
    }
  },

  // ----- NOISE -----

  // What construction noise does to a class in this room (0 or less).
  noiseIn(room) {
    return this.noiseAt(room.middle.x, room.middle.y);
  },
  noiseAt(x, y) {
    if (this.projects.length === 0 || this.phase !== 'school') {
      return 0;
    }
    let worst = 0;
    for (const project of this.projects) {
      const phase = this.activePhase(project);
      if (!phase || phase.state !== 'building' || project.quiet || project.paused || project.trouble || !phase.steps[phase.at] || !phase.steps[phase.at].noisy) {
        continue;
      }
      const spots = phase.steps[phase.at].jobs;
      let near = Infinity;
      for (const j of spots) {
        near = Math.min(near, Math.hypot(this.tileX(j.i) - x, this.tileY(j.i) - y));
      }
      worst = Math.min(worst, near <= NOISE.near ? NOISE.nearAmount : near <= NOISE.far ? NOISE.farAmount : 0);
    }
    return worst;
  },
  noisyProject() {
    return this.projects.find((p) => {
      const phase = this.activePhase(p);
      return phase && phase.state === 'building' && !p.quiet && !p.paused && !p.trouble && phase.steps[phase.at] && phase.steps[phase.at].noisy;
    }) || null;
  },
});

NEW_GAME_STEPS.push('startProjects');
TIME_STEPS.push('updateProjects');
MORNING.push('projectsMorning');
YEAR_START.push('lateProjects');
SAVED.push('projects', 'nextProjectId', 'projectsDone');
