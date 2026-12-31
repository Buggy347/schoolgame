// plans.js - part of the school game (index.html lists every file).
//  After opening day, everything the player builds goes into a PLAN first: a
//  drawing with a price. It becomes a project for the crews when the player
//  starts it (projects.js). (Methods of the school scene.)
//
//  this.draft = {
//    phases: [{ changes: { tile: change }, temps: [tiles that get a temporary
//      wall, or outside a fence], when: 'now' or 'summer', systems: [{ wing, key }] (see wings.js) }],
//    current: the phase being drawn, quiet: noisy work after school only,
//    big: a big crew }                                    ...or null: no plan
//
//  HEAVY work (walls, pipes, new wings) closes its work area: the tiles
//  themselves, and the rooms around the walls that change. In the school year
//  students must not be able to walk into it. LIGHT work (floors, paths, metal
//  fences) is done after school, and closes nothing. Furniture is only in a plan
//  when its room is: everywhere else the movers bring it (movers.js).

const PLAN = { bigPrice: 1.15 };

Object.assign(SchoolScene.prototype, {

  startPlans() {
    this.draft = null;
    this.draftVersion = 0;     // goes up with every change to the draft
    this.plannedWings = {};    // wings that are only planned: id -> kind
    this.draftFacts = null;    // what was worked out about the draft
    this.planArt = null;       // its picture
  },

  newPhase() {
    return { changes: {}, temps: [], when: 'now', systems: [] };
  },
  needDraft() {
    if (!this.draft) {
      this.draft = { phases: [this.newPhase()], current: 0, quiet: false, big: false };
    }
    return this.draft;
  },
  draftChanged() {
    this.draftVersion++;
    this.overlayOld = true;
    const ui = this.scene.get('UI');
    if (ui && ui.ready) {
      ui.pageOld = true;
    }
  },
  rememberDraft() {
    this.rememberStep(this.draftStep());   // see history.js
  },
  dropDraft() {
    this.rememberDraft();
    this.draft = null;
    this.draftChanged();
  },
  isDraftEmpty() {
    return !this.draft || this.draft.phases.every((p) => Object.keys(p.changes).length === 0 && p.systems.length === 0);
  },

  // What the plan does to a tile, or null.
  plannedChange(i) {
    if (!this.draft) {
      return null;
    }
    for (const phase of this.draft.phases) {
      if (phase.changes[i]) {
        return phase.changes[i];
      }
    }
    return null;
  },

  // ----- DRAWING THE PLAN -----

  // (Undo goes back to before it: placeLater in movers.js.)
  addToPlan(changes) {
    const draft = this.needDraft();
    const phase = draft.phases[draft.current];
    const wholePortables = new Set();   // a planned portable goes as a whole
    for (const [i, change] of changes) {
      const old = this.plannedChange(i);
      if (old && old.prefab && !change.prefab && ('building' in change || change.floor === 0)) {
        wholePortables.add(old.floor);
        continue;
      }
      const merged = this.trimChange(i, Object.assign({}, old, 'building' in change ? { turn: 0 } : {}, change));
      draft.phases.forEach((p) => { delete p.changes[i]; });
      if (merged) {
        phase.changes[i] = merged;
        if (merged.floor > 0) {
          this.nextWingId = Math.max(this.nextWingId, merged.floor + (merged.wingKind === 'portable' ? 1 : 0));
          this.plannedWings[merged.floor] = merged.wingKind;
        }
      }
    }
    for (const id of wholePortables) {
      for (const p of draft.phases) {
        Object.keys(p.changes).forEach((i) => { if (p.changes[i].floor === id) delete p.changes[i]; });
      }
    }
    this.draftChanged();
    playSound(this, 'click');
    const ui = this.scene.get('UI');
    if (ui && ui.ready && !ui.isPanelOpen('project') && !ui.isPanelOpen('room')) {
      ui.openPanel('project');
    }
    return true;
  },

  // Leave out of a change what's like that already. null if nothing is left.
  trimChange(i, change) {
    const c = Object.assign({}, change);
    if (c.floor === 0 && !this.floors[i]) {
      delete c.floor;     // (a planned floor that's taken back)
      delete c.wingKind;
      delete c.cover;
      delete c.pipes;
      delete c.use;
    }
    if (!c.building) delete c.turn;
    if ('building' in c && c.building === this.buildings[i] && (c.turn || 0) === (c.building ? this.turns[i] : 0)) {
      delete c.building;
      delete c.turn;
    }
    if ('floor' in c && c.floor === this.floors[i]) delete c.floor;
    if ('cover' in c && (c.cover || 'vinyl') === (this.covers[i] || 'vinyl')) delete c.cover;
    if ('pipes' in c && c.pipes === this.pipes[i]) delete c.pipes;
    if ('use' in c && c.use === this.useAt[i]) delete c.use;
    return Object.keys(c).some((k) => TILE_LAYERS[k]) ? c : null;
  },

  addPhase() {
    this.rememberDraft();
    this.needDraft().phases.push(this.newPhase());
    this.draft.current = this.draft.phases.length - 1;
    this.draftChanged();
  },
  removePhase(n) {
    this.rememberDraft();
    this.draft.phases.splice(n, 1);
    if (this.draft.phases.length === 0) {
      this.draft.phases.push(this.newPhase());
    }
    this.draft.current = Math.min(this.draft.current, this.draft.phases.length - 1);
    this.draftChanged();
  },
  // Give the phase its work in the building's systems, or take it back.
  planSystem(wingId, key) {
    this.rememberDraft();
    const draft = this.needDraft();
    const has = draft.phases.find((p) => p.systems.some((s) => s.wing === wingId && s.key === key));
    if (has) {
      has.systems = has.systems.filter((s) => !(s.wing === wingId && s.key === key));
    } else {
      draft.phases[draft.current].systems.push({ wing: wingId, key: key });
    }
    this.draftChanged();
  },

  // The Temporary wall tool: like a construction fence, but inside. They stand at once,
  // and stay until the player takes them away. Not in a room that's in use.
  tempWallChanges(tiles) {
    if (this.phase === 'planning') {
      return { changes: [], why: 'Temporary walls are for work after opening day' };
    }
    const inUse = (i) => {
      const room = this.rooms[this.roomIdAt[i]];
      return this.phase === 'school' && this.minute >= TIME.arrive && this.minute <= TIME.leave && !!room && !!room.use && !this.isRoomClosed(room);
    };
    const fits = tiles.filter((i) => this.floors[i] && !this.seenBuilding(i) && !this.isSomeoneAt(this.tileX(i), this.tileY(i)));
    const free = fits.filter((i) => !inUse(i));
    return { changes: free.map((i) => [i, { building: 'tempwall' }]), instant: true,
      why: free.length > 0 ? '' : fits.length > 0 ? 'This room is in use. Try again after school' : this.floors[tiles[0]] ? 'Something is in the way' : 'Temporary walls go inside. Outside, use a construction fence' };
  },
  placeTemps(changes) {
    this.rememberDraft();
    const draft = this.needDraft();
    const phase = draft.phases[draft.current];
    for (const [i, c] of changes) {
      phase.temps = phase.temps.filter((t) => t !== i);
      if (c.temp) {
        phase.temps.push(i);
      }
    }
    this.draftChanged();
    return true;
  },
  // What closes the work off on a tile: a fence outside, a temporary wall inside.
  tempKind(i) {
    return this.floors[i] ? 'tempwall' : 'fence';
  },
  tempsCost(tiles) {
    return tiles.reduce((sum, i) => sum + BUILDINGS[this.tempKind(i)].cost, 0);
  },
  // "Close off the work": where every phase of this year still needs it.
  addTempWalls() {
    this.rememberDraft();
    for (const phase of this.draft.phases) {
      phase.temps = this.withTempWalls(this.phaseArea(phase.changes), phase.temps);
    }
    this.draftChanged();
  },
  // These temporary walls, and the ones that are still missing.
  withTempWalls(area, temps) {
    let list = temps.slice();
    for (let tries = 0; tries < 4; tries++) {
      const gaps = this.findGaps(area, list);
      if (gaps.length === 0) {
        break;
      }
      list = list.concat(gaps);
    }
    return list;
  },

  // ----- WHAT KIND OF WORK IT IS -----

  isHeavy(i, c) {
    if (c.prefab) {
      return false;   // a portable is only put down
    }
    const now = this.buildings[i];
    return 'floor' in c || !!c.pipes || ('building' in c && ((now !== null && !!BUILDINGS[now].heavy) || (c.building !== null && !!BUILDINGS[c.building].heavy)));
  },
  isHeavyPhase(changes) {
    return Object.keys(changes).some((i) => this.isHeavy(+i, changes[i]));
  },

  // A hallway: people walk through it, so only the tiles that change close.
  isThroughRoom(room) {
    return !room.use && room.doors.length >= 3 && room.tiles.length > HALL.least;
  },

  // Everything that closes for these changes (a Set of tiles). Empty for
  // light work.
  phaseArea(changes) {
    const area = new Set();
    const done = new Set();   // rooms that are in it already
    if (!this.isHeavyPhase(changes)) {
      return area;
    }
    for (const key of Object.keys(changes)) {
      const i = +key;
      const c = changes[key];
      if (!this.isHeavy(i, c)) {
        if (c.cover && this.floors[i]) {
          area.add(i);   // (a floor inside. Paths, fences and furniture come after school)
        }
        continue;
      }
      area.add(i);
      for (const n of [i, ...this.around4(i)]) {
        const room = this.rooms[this.roomIdAt[n]];
        if (room && !done.has(room.id) && !this.isThroughRoom(room)) {
          done.add(room.id);
          room.tiles.forEach((t) => area.add(t));
        }
      }
    }
    return area;
  },

  // Where students could still walk into the area: the tiles right outside
  // it. Doors next to it get locked; temps are the temporary walls.
  findGaps(area, temps) {
    if (area.size === 0) {
      return [];
    }
    const blocked = new Set(temps);
    const gaps = new Set();
    const seen = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
    const stack = [];
    for (let x = 0; x < MAP_WIDTH; x++) {
      stack.push(this.tileIndex(x, MAP_HEIGHT - 1));   // the bottom edge of the map
    }
    while (stack.length > 0) {
      const i = stack.pop();
      if (seen[i] || blocked.has(i) || area.has(i)) {
        continue;
      }
      seen[i] = 1;
      const kind = this.buildings[i];
      if (kind !== null && !BUILDINGS[kind].walk) {
        continue;
      }
      const near = this.around4(i);
      if (near.some((n) => area.has(n))) {
        if (kind === 'door') {
          continue;   // locked
        }
        gaps.add(i);
      }
      stack.push(...near);
    }
    return [...gaps];
  },

  // ----- THE PRICE -----

  // { shell (new space), outside (paths and fences), inside (renovation, before the limit),
  //   saved (what's over a quarter of what it would cost new), asNew, temps, systems, total, work }
  phasePrice(phase, big) {
    const price = { shell: 0, outside: 0, inside: 0, asNew: 0, temps: 0, systems: 0, work: 0 };
    const newPipes = [];
    const oldPipes = [];
    const inside = new Set();
    for (const key of Object.keys(phase.changes)) {
      const i = +key;
      const c = phase.changes[key];
      const cost = this.changeCost(i, c);
      price.work += cost.work;
      if (c.floor !== undefined) {
        price.shell += cost.price;
      } else if (!this.floors[i]) {
        price.outside += cost.price;
      } else {
        price.inside += cost.price;
        if (cost.price > 0 || c.pipes) {
          inside.add(i);
        }
      }
      if (c.pipes && !this.pipes[i]) {
        (c.floor !== undefined ? newPipes : oldPipes).push(i);
      }
    }
    price.shell += this.countGroups(newPipes) * PRICES.pipes;
    price.inside += this.countGroups(oldPipes) * PRICES.pipes;
    price.work += (this.countGroups(newPipes) + this.countGroups(oldPipes)) * PRICES.pipesWork;
    if (price.inside > 0) {
      price.asNew = this.priceAsNew(inside, phase.changes);
      price.saved = Math.max(0, price.inside - price.asNew * PRICES.renovationCap);
    }
    price.temps = this.tempsCost(phase.temps);
    price.work += phase.temps.reduce((sum, i) => sum + BUILDINGS[this.tempKind(i)].work * 1.5, 0);
    for (const s of phase.systems) {
      const cost = this.systemCost ? this.systemCost(s.wing, s.key) : { price: 0, work: 0 };
      price.systems += cost.price;
      price.work += cost.work;
    }
    price.surprises = this.knownSurprisesCost ? this.knownSurprisesCost(phase.changes) : 0;
    price.total = Math.round((price.shell + price.outside + price.inside - (price.saved || 0) + price.systems) * (big ? PLAN.bigPrice : 1) + price.temps + price.surprises);
    return price;
  },

  // What it would cost to build the same rooms new: the whole rooms these
  // tiles are in, with everything they will have.
  priceAsNew(tiles, changes) {
    const all = new Set(tiles);
    for (const i of tiles) {
      for (const n of [i, ...this.around4(i)]) {
        const room = this.rooms[this.roomIdAt[n]];
        if (room && !this.isThroughRoom(room)) {
          room.tiles.forEach((t) => all.add(t));
          room.walls.forEach((t) => all.add(t));
        }
      }
    }
    let sum = 0;
    const piped = [];
    for (const i of all) {
      const c = changes[i] || {};
      const kind = 'building' in c ? c.building : this.buildings[i];
      const cover = c.cover || this.covers[i];
      sum += this.floors[i] ? PRICES.shell : 0;
      sum += kind && kind !== 'wall' ? BUILDINGS[kind].cost : 0;
      sum += cover ? COVERS[cover].cost : 0;
      if (c.pipes || this.pipes[i]) {
        piped.push(i);
      }
    }
    return sum + this.countGroups(piped) * PRICES.pipes;
  },

  // How many days the crew needs, about: { school, summer }.
  daysFor(phase, price, draft) {
    const crew = draft.big ? CREW.big : CREW.size;
    const day = CREW.end - CREW.start;
    const heavy = this.isHeavyPhase(phase.changes);
    const after = CREW.end - TIME.leave - 10;
    const walking = 1.15;   // some of the time goes to walking
    // In the school year (see whyNoWork): noisy work goes on all day unless it has to
    // wait, and the rest only where it's closed off.
    const jobs = this.makeSteps({ changes: Object.entries(phase.changes).map(([i, c]) => [+i, c]), systems: phase.systems, area: [], temps: [] });
    const amount = (steps) => steps.reduce((sum, s) => sum + s.jobs.reduce((a, j) => a + j.left, 0), 0);
    const noisy = amount(jobs) > 0 ? amount(jobs.filter((s) => s.noisy)) / amount(jobs) : 0;
    const perDay = noisy / (draft.quiet ? after : day) + (1 - noisy) / (heavy ? day : after);
    return { school: Math.max(0.2, price.work * walking / crew * perDay), summer: Math.max(0.1, price.work * walking / crew / CREW.summerSpeed / day) };
  },

  // ----- WHAT IT DOES TO THE SCHOOL -----

  // While this area is closed: { rooms (closed rooms that work now), moves:
  // [{ lesson, to: a room or null }], cutOff (rooms nobody can reach), only:
  // ['cafeteria'...] (kinds of room there are none left of) }.
  closingEffects(area, temps) {
    const closed = new Set();
    for (const i of area) {
      const room = this.rooms[this.roomIdAt[i]];
      if (room && room.works && !this.isThroughRoom(room)) {
        closed.add(room.id);
      }
    }
    // Walk through the school like a student would.
    const blocked = new Set(temps);
    const seen = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
    const stack = [this.tileIndex(SCHOOL_PATH.left, MAP_HEIGHT - 1)];
    while (stack.length > 0) {
      const i = stack.pop();
      if (seen[i] || blocked.has(i) || area.has(i) || this.closedAt[i] || (this.buildings[i] !== null && !BUILDINGS[this.buildings[i]].walk)) {
        continue;
      }
      seen[i] = 1;
      stack.push(...this.around4(i));
    }
    const used = Object.values(this.rooms).filter((r) => r.works && !this.isRoomClosed(r) && !closed.has(r.id));
    const cutOff = area.size > 0 ? used.filter((r) => !r.tiles.some((i) => seen[i])) : [];
    const left = used.filter((r) => !cutOff.includes(r));
    const moves = [];
    const taken = new Set(this.lessons.filter((l) => left.some((r) => r.id === l.room)).map((l) => l.room + '-' + l.period));
    for (const l of this.lessons.filter((o) => o.room && !left.some((r) => r.id === o.room))) {
      const size = this.studentsIn(l).length;
      const to = left.filter((r) => SUBJECTS[l.subject].rooms.includes(r.use) && !taken.has(r.id + '-' + l.period))
        .sort((a, b) => Math.max(0, size - a.seats.length) - Math.max(0, size - b.seats.length))[0] || null;
      if (to) {
        taken.add(to.id + '-' + l.period);
      }
      moves.push({ lesson: l, to: to });
    }
    // (A single-stall restroom can stand in for the boys' and the girls'.)
    const covered = (use) => left.some((r) => r.use === use || (ROOM_TYPES[use].restroom && r.use === 'single'));
    const only = [...RESTROOMS, 'cafeteria', 'kitchen', 'staffroom', 'office', 'assistantoffice', 'mainoffice', 'secure', 'security', 'custodian', 'mechanical'].filter((use) => this.roomsFor(use).length > 0 && !covered(use) &&
      !(use === 'single' && left.some((r) => r.use === 'boys') && left.some((r) => r.use === 'girls')));
    return { rooms: [...closed].map((id) => this.rooms[id]), moves: moves, cutOff: cutOff, only: only };
  },

  // Everything about the draft, worked out once for each change:
  // { phases: [{ price, days, heavy, area, gaps, effects }], total, gaps }.
  aboutDraft() {
    const key = this.draftVersion + '-' + this.mapVersion + '-' + this.phase;
    if (!this.draftFacts || this.draftFacts.key !== key) {
      const phases = this.draft.phases.map((phase) => {
        const price = this.phasePrice(phase, this.draft.big);
        const area = this.phaseArea(phase.changes);
        const now = phase.when === 'now' && this.phase === 'school';
        return {
          price: price, days: this.daysFor(phase, price, this.draft), heavy: area.size > 0, area: area,
          gaps: now ? this.findGaps(area, phase.temps) : [],
          effects: now ? this.closingEffects(area, phase.temps) : { rooms: [], moves: [], cutOff: [], only: [] },
        };
      });
      this.draftFacts = { key: key, phases: phases, total: phases.reduce((sum, p) => sum + p.price.total, 0), gaps: phases.reduce((sum, p) => sum + p.gaps.length, 0) };
    }
    return this.draftFacts;
  },

  // ----- PLANNED ROOMS -----

  // The room around a tile as it will be, with the plan and what the movers bring. (If
  // nothing about it changes, or outside rooms: null.) The same fields as a real room, see
  // rooms.js. crewOnly: only if the plan has work for a crew in it.
  plannedRoomAt(start, crewOnly) {
    if ((!this.draft && (crewOnly || !this.hasOrders())) || !this.seen(start, 'floor') || this.isWallKind(this.seenBuilding(start))) {
      return null;
    }
    const seen = new Set([start]);
    const stack = [start];
    const room = { tiles: [], doors: new Set(), walls: new Set() };
    let touched = false;
    const changes = (i) => {
      const c = this.plannedChange(i);
      return crewOnly ? !!c && ['floor', 'building', 'pipes', 'use'].some((k) => k in c) : c !== null || !!this.orders[i];
    };
    while (stack.length > 0) {
      const i = stack.pop();
      room.tiles.push(i);
      touched = touched || changes(i);
      for (const n of this.around4(i)) {
        if (this.isWallKind(this.seenBuilding(n))) {
          (this.seenBuilding(n) === 'door' ? room.doors : room.walls).add(n);
          touched = touched || changes(n);
        } else if (!this.seen(n, 'floor')) {
          return null;
        } else if (!seen.has(n)) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    if (!touched) {
      return null;
    }
    const real = this.rooms[mostCommon(room.tiles.map((i) => this.roomIdAt[i]))];
    const planned = {
      planned: true, id: real ? real.id : 0, number: real ? real.number : 0, dirt: real ? real.dirt : 0,
      tiles: room.tiles.sort((a, b) => a - b), doors: [...room.doors], walls: [...room.walls],
      use: mostCommon(room.tiles.map((i) => this.seen(i, 'use'))),
    };
    this.checkRoom(planned, (i, key) => this.seen(i, key));
    return planned;
  },

  // ----- ON THE MAP -----

  // The plan, drawn over the map. (g: the overlay's pen; box: fills a tile)
  drawPlans(g, box) {
    if (!this.planArt) {
      this.planArt = this.add.graphics().setDepth(3.1).setAlpha(0.65);
    }
    const art = this.planArt;
    art.clear();
    const drawChange = (i, c, color) => {
      const px = this.tileX(i) * TILE_SIZE;
      const py = this.tileY(i) * TILE_SIZE;
      if (c.floor > 0 || c.cover || c.pipes) {
        art.fillStyle(c.cover ? COVERS[c.cover].colors[0] : color, 0.6).fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
      if ('building' in c) {
        if (c.building) {
          art.fillStyle(color, 0.5).fillRect(px, py, TILE_SIZE, TILE_SIZE);
          drawBuilding(art, c.building, px, py, (dx, dy) => {
            const n = this.tileIndex(this.tileX(i) + dx, this.tileY(i) + dy);
            return this.isOnMap(this.tileX(i) + dx, this.tileY(i) + dy) ? this.seenBuilding(n) : null;
          }, c.turn);
        } else {
          g.lineStyle(3, 0xe83b3b, 0.9).lineBetween(px + 7, py + 7, px + 25, py + 25).lineBetween(px + 25, py + 7, px + 7, py + 25);
        }
      }
      if (c.floor === 0) {
        box(i, 0xe83b3b, 0.3);
      }
      g.lineStyle(1, color, 0.8).strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    };
    for (const project of this.projects || []) {
      for (const phase of project.phases) {
        if (phase.state !== 'done') {
          (phase.steps ? this.changesLeft(phase) : phase.changes).forEach(([i, c]) => drawChange(i, c, phase.steps ? 0xf79617 : 0x7f8fd0));
        }
      }
    }
    Object.keys(this.orders).forEach((i) => drawChange(+i, this.orders[i], 0x91db69));
    if (this.draft) {
      const facts = this.aboutDraft();
      this.draft.phases.forEach((phase, n) => {
        const color = n === this.draft.current ? 0x8fd3ff : 0x7f8fd0;
        facts.phases[n].area.forEach((i) => box(i, 0xf79617, 0.16));
        Object.keys(phase.changes).forEach((i) => drawChange(+i, phase.changes[i], color));
        phase.temps.forEach((i) => BUILDING_ART[this.tempKind(i)](art, this.tileX(i) * TILE_SIZE, this.tileY(i) * TILE_SIZE, (dx, dy) => { const n = i + dx + dy * MAP_WIDTH; return phase.temps.includes(n) ? this.tempKind(n) : null; }));
        for (const i of facts.phases[n].gaps) {
          box(i, 0xe83b3b, 0.55);
        }
      });
    }
  },
});

NEW_GAME_STEPS.push('startPlans');
SAVED.push('draft', 'plannedWings');
