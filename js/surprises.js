// surprises.js - part of the school game (index.html lists every file).
//  What hides in old walls (SURPRISES in data/surprises.js), surveys, and the
//  empty old building next door that the town offers. (Methods of the school
//  scene.)
//
//  this.surprises: [{ id, kind, i (a tile number), known, done }]
//  this.murals: tiles with a restored mural

Object.assign(SchoolScene.prototype, {

  // The old building stands on its lot from the start, not the school's yet.
  startSurprises() {
    this.surprises = [];
    this.murals = [];
    this.offer = { price: OLD_BUILDING.price, asked: 0 };
    this.surpriseMarks = null;
    const o = OLD_BUILDING;
    const wing = this.addWing(this.nextWingId, 'old');
    wing.owned = false;
    wing.built = -50;
    wing.systems = Object.assign({}, o.systems);
    const right = o.x + o.width - 1;
    const bottom = o.y + o.height - 1;
    const hall = [o.y + 6, o.y + 7];
    const inner = [];
    const put = (x, y, kind) => { this.buildings[this.tileIndex(x, y)] = kind; };
    for (let y = o.y; y <= bottom; y++) {
      for (let x = o.x; x <= right; x++) {
        const i = this.tileIndex(x, y);
        this.floors[i] = wing.id;
        const outside = x === o.x || x === right || y === o.y || y === bottom;
        const between = y === hall[0] - 1 || y === hall[1] + 1 || (!hall.includes(y) && (x === o.x + 6 || x === o.x + 13));
        if (outside || between) {
          this.buildings[i] = 'wall';
          if (!outside) inner.push(i);
        }
        this.covers[i] = hall.includes(y) ? 'tiles' : x > o.x + 13 ? 'vinyl' : 'wood';
      }
    }
    for (const x of [o.x + 3, o.x + 9, o.x + 16]) {
      put(x, hall[0] - 1, 'door');
      put(x, hall[1] + 1, 'door');
    }
    hall.forEach((y) => put(o.x, y, 'door'));
    for (const x of [2, 4, 8, 11, 15, 17]) {
      put(o.x + x, o.y, 'window');
      put(o.x + x, bottom, 'window');
    }
    // The old toilets still have their pipes. Some furniture was left behind.
    for (let y = hall[1] + 2; y < bottom; y++) {
      for (let x = o.x + 14; x < right; x++) {
        this.pipes[this.tileIndex(x, y)] = 1;
      }
    }
    [[15, 12, 'stall'], [17, 12, 'stall'], [2, 2, 'desk'], [4, 3, 'desk'], [8, 1, 'board'], [10, 3, 'desk'], [16, 2, 'bookshelf'], [3, 11, 'table']]
      .forEach(([x, y, kind]) => put(o.x + x, o.y + y, kind));
    for (const i of inner.filter((t) => this.buildings[t] === 'door')) {
      inner.splice(inner.indexOf(i), 1);
    }
    const spots = [];
    for (const i of shuffled(inner)) {
      // (Not too close together.)
      if (spots.length < SURPRISE_RULES.inOldBuilding.length && !spots.some((s) => this.tilesApart(s, i) < 4)) {
        spots.push(i);
      }
    }
    spots.forEach((i, n) => this.hideSurprise(SURPRISE_RULES.inOldBuilding[n], i));
    this.findRooms();
  },

  tilesApart(a, b) {
    return Math.hypot(this.tileX(a) - this.tileX(b), this.tileY(a) - this.tileY(b));
  },
  hideSurprise(kind, i) {
    this.surprises.push({ id: this.nextSurpriseId = (this.nextSurpriseId || 0) + 1, kind: kind, i: i, known: false, done: false });
  },

  // Old, badly kept wings of the school get their own surprises with time.
  ageSurprises() {
    for (const wing of this.ownWings()) {
      const worst = Math.min(...Object.values(wing.systems));
      if (wing.kind !== 'portable' && this.year - wing.built >= 6 && worst < WEAR.worn && chance(0.35)) {
        const walls = this.wingTiles(wing.id).filter((i) => this.buildings[i] === 'wall' && !this.isOutsideWall(i));
        if (walls.length > 0) {
          this.hideSurprise(pick(['water', 'water', 'wiring']), pick(walls));
        }
      }
    }
  },

  // ----- FINDING THEM -----

  surpriseNear(i) {
    return this.surprises.find((s) => !s.done && this.tilesApart(s.i, i) <= SURPRISE_RULES.reach) || null;
  },

  // A crew works on tile i. True if something turned up: the work stops.
  meetSurprise(project, i) {
    const s = this.surpriseNear(i);
    if (!s) {
      return false;
    }
    s.known = true;
    project.trouble = { id: s.id, text: SURPRISES[s.kind].label.toLowerCase(), until: null };
    this.addNews(SURPRISES[s.kind].label + ' found: ' + project.name + '.', SURPRISES[s.kind].nice ? 'good' : 'bad', { x: this.tileX(i), y: this.tileY(i) });
    this.count('surprises');
    this.ask('surprise', { project: project.id, id: s.id });
    this.projectsChanged();
    return true;
  },

  // The player chose what to do about it.
  settleSurprise(project, s, option) {
    s.done = true;
    this.spend('construction', option.cost);
    this.surpriseEffects(s, option);
    if (project && option.skip) {
      // This spot stays: its changes are left out.
      for (const phase of project.phases) {
        const stays = ([i]) => this.tilesApart(s.i, i) <= SURPRISE_RULES.reach && this.buildings[i] !== null;
        const out = new Set(phase.changes.filter(stays).map(([i]) => i));
        phase.changes = phase.changes.filter(([i]) => !out.has(i));
        (phase.steps || []).filter((step) => ['demolish', 'clear', 'walls', 'pipes'].includes(step.key)).forEach((step) => { step.jobs = step.jobs.filter((j) => !out.has(j.i)); });
      }
    }
    if (project) {
      const days = this.phase === 'summer' ? Math.ceil(option.days / 2) : option.days;
      project.trouble = days > 0 ? { id: s.id, text: SURPRISES[s.kind].label.toLowerCase(), until: this.dayNumber() + days } : null;
    }
    this.projectsChanged();
  },
  surpriseEffects(s, option) {
    const label = SURPRISES[s.kind].label;
    if (option.town) this.rememberTown(label, option.town, 15);
    if (option.students) this.students.forEach((x) => this.remember(x, label, option.students, 6));
    const wing = this.wings[this.floors[s.i]];
    for (const [key, amount] of Object.entries(option.wear || {})) {
      if (wing) wing.systems[key] = clamp(wing.systems[key] + amount, 0, 100);
    }
    if (option.mural) this.murals.push(s.i);
  },
  // Waiting for a special crew is over.
  surprisesMorning() {
    for (const p of this.projects) {
      if (p.trouble && p.trouble.until !== null && this.dayNumber() >= p.trouble.until) {
        p.trouble = null;
        this.addNews('The work goes on: ' + p.name + '.', 'plain');
      }
    }
  },

  // ----- KNOWN BEFOREHAND -----

  surveyCost(id) {
    return Math.max(SURPRISE_RULES.surveyLeast, this.wingTiles(id).length * SURPRISE_RULES.surveyPrice);
  },
  surveyWing(id) {
    this.spend('construction', this.surveyCost(id));
    const wing = this.wings[id];
    wing.surveyed = this.year;
    const found = this.surprises.filter((s) => !s.done && !s.known && this.floors[s.i] === id && chance(SURPRISE_RULES.surveyFinds));
    found.forEach((s) => { s.known = true; });
    this.overlayOld = true;
    this.addNews('The survey of ' + wing.name + ' found ' + (found.length ? found.map((s) => SURPRISES[s.kind].label.toLowerCase()).join(', ') : 'nothing') + '.', found.length ? 'plain' : 'good');
  },
  // Known surprises where a plan tears down walls or lays pipes: they're
  // solved the best way as part of it.
  knownIn(changes) {
    const heavy = Object.keys(changes).filter((i) => ('building' in changes[i] && this.buildings[i] !== null) || changes[i].pipes);
    return this.surprises.filter((s) => s.known && !s.done && heavy.some((i) => this.tilesApart(s.i, +i) <= SURPRISE_RULES.reach));
  },
  knownSurprisesCost(changes) {
    return this.surprises.some((s) => s.known && !s.done) ? this.knownIn(changes).reduce((sum, s) => sum + SURPRISES[s.kind].options[0].cost * SURPRISE_RULES.known, 0) : 0;
  },
  fixKnownSurprises(phase) {
    for (const s of this.knownIn(Object.fromEntries(phase.changes))) {
      s.done = true;
      this.surpriseEffects(s, SURPRISES[s.kind].options[0]);
    }
  },

  // Marks on the map, where the player knows of one.
  showSurprises() {
    if (!this.surpriseMarks) {
      this.surpriseMarks = new Map();
    }
    for (const s of this.surprises) {
      const wanted = s.known && !s.done;
      let mark = this.surpriseMarks.get(s.id);
      if (wanted && !mark) {
        mark = this.add.text(this.tileCenter(this.tileX(s.i)), this.tileCenter(this.tileY(s.i)), SURPRISES[s.kind].icon,
          uiStyle('heading', { color: '#2e222f', backgroundColor: SURPRISES[s.kind].nice ? '#91db69' : '#f9c22b', padding: { x: 5, y: 1 } })).setOrigin(0.5).setDepth(6.6);
        this.surpriseMarks.set(s.id, mark);
      } else if (!wanted && mark) {
        mark.destroy();
        this.surpriseMarks.delete(s.id);
      }
    }
  },

  // ----- THE OLD BUILDING -----

  oldBuilding() {
    return Object.values(this.wings).find((w) => w.kind === 'old' && !w.owned) || null;
  },
  offerOldBuilding() {
    if (this.year < OLD_BUILDING.year || !this.oldBuilding() || this.offer.asked === this.year) {
      return;
    }
    this.offer.asked = this.year;
    this.ask('oldBuilding');
  },
  buyOldBuilding() {
    const wing = this.oldBuilding();
    this.spend('construction', this.offer.price);
    wing.owned = true;
    this.mapChanged(this.wingTiles(wing.id));
    this.addNews('The old building next door is ours. A survey (Building window) shows what hides in its walls.', 'good', { x: OLD_BUILDING.x, y: OLD_BUILDING.y + 6 });
  },
});

NEW_GAME_STEPS.push('startSurprises');
MORNING.push('surprisesMorning');
YEAR_START.push('ageSurprises');
YEAR_DAYS.push({ day: OLD_BUILDING.day, text: 'From year ' + OLD_BUILDING.year + ': the town offers the empty building next door', run: (school) => school.offerOldBuilding() });
SAVED.push('surprises', 'nextSurpriseId', 'murals', 'offer');

QUESTIONS.surprise = {
  title: (school, args) => SURPRISES[school.surprises.find((s) => s.id === args.id).kind].label,
  text(school, args) {
    const project = school.projects.find((p) => p.id === args.project);
    return SURPRISES[school.surprises.find((s) => s.id === args.id).kind].text + (project ? '\nFound by the crew of: ' + project.name + '.' : '');
  },
  options(school, args) {
    const s = school.surprises.find((o) => o.id === args.id);
    const project = school.projects.find((p) => p.id === args.project) || null;
    return SURPRISES[s.kind].options.map((option, n) => {
      const parts = [option.cost ? 'Costs ' + moneyText(option.cost) : 'Free'];
      if (option.days) parts.push('the work stands still for ' + counted(option.days, 'day'));
      if (option.town) parts.push('the town ' + signed(option.town));
      if (option.students) parts.push('students ' + signed(option.students));
      for (const [key, amount] of Object.entries(option.wear || {})) parts.push(SYSTEMS[key].label.toLowerCase() + ' of the wing ' + signed(amount));
      return { label: option.label, text: parts.join(', ') + '.', safe: n === 0, can: n > 0 || school.canAfford('construction', option.cost), run: () => school.settleSurprise(project, s, option) };
    });
  },
};

QUESTIONS.oldBuilding = {
  title: () => 'The building next door',
  text: (school) => 'The town wants to sell the empty 1960s building beside the school: ' + OLD_BUILDING.width * OLD_BUILDING.height + ' tiles for ' + moneyText(school.offer.price) + '. Building that much new costs ' +
    moneyText(OLD_BUILDING.width * OLD_BUILDING.height * PRICES.shell) + '.\nIts roof, heating, pipes and wiring are worn out, and nobody knows what is inside the walls.',
  options: (school) => [
    { label: 'Buy it', text: school.canAfford('construction', school.offer.price) ? 'From the construction account (' + moneyText(school.money.construction) + ').' : 'There is only ' + moneyText(school.money.construction) + ' in the construction account.',
      can: school.canAfford('construction', school.offer.price), run: () => school.buyOldBuilding() },
    { label: 'Not now', text: 'The town will ask again next year, a little cheaper.', safe: true, run: () => { school.offer.price = Math.round(school.offer.price * OLD_BUILDING.cheaper / 1000) * 1000; } },
  ],
};
