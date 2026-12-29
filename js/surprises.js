// surprises.js - part of the school game (index.html lists every file).
//  What hides in old, badly kept walls (SURPRISES in data/surprises.js), and
//  surveys that find it beforehand. (Methods of the school scene.)
//
//  this.surprises: [{ id, kind, i (a tile number), known, done }]
//  this.murals: tiles with a restored mural

Object.assign(SchoolScene.prototype, {

  startSurprises() {
    this.surprises = [];
    this.murals = [];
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
          this.hideSurprise(pick(SURPRISE_RULES.kinds), pick(walls));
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
});

NEW_GAME_STEPS.push('startSurprises');
MORNING.push('surprisesMorning');
YEAR_START.push('ageSurprises');
SAVED.push('surprises', 'nextSurpriseId', 'murals');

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
      for (const [key, amount] of Object.entries(option.wear || {})) parts.push(SYSTEMS[key].label.toLowerCase() + ' of this section ' + signed(amount));
      return { label: option.label, text: parts.join(', ') + '.', safe: n === 0, can: n > 0 || school.canAfford('construction', option.cost), run: () => school.settleSurprise(project, s, option) };
    });
  },
};

