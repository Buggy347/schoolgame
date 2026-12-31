// wings.js - part of the school game (index.html lists every file).
//  The parts of the building: each remembers the year it was built, and how
//  its roof, heating, pipes and wiring are doing (SYSTEMS in data/systems.js).
//  (Methods of the school scene.)
//
//  In the code such a part is a "wing"; the player reads "Section A". What the
//  player calls a wing (a freshman wing...) is a zone: see zones.js.
//
//  this.wings[id] = { id, name, kind: 'new' | 'portable', built (year),
//    systems: { roof: 100... }, broken: { roof: true }, speed (some
//    wear faster), surveyed (the year of the last survey) }

Object.assign(SchoolScene.prototype, {

  startWings() {
    this.wings = {};
    this.nextWingId = 1;
  },

  // Changes may bring slabs of a wing that doesn't exist yet: make it.
  makeWings(changes) {
    for (const [, c] of changes) {
      if (c.floor > 0 && !this.wings[c.floor]) {
        this.addWing(c.floor, c.wingKind || 'new');
      }
    }
  },

  addWing(id, kind) {
    const names = Object.values(this.wings).map((w) => w.name);
    let n = 0;
    const name = () => (kind === 'portable' ? 'Portable ' + (n + 1) : 'Section ' + String.fromCharCode(65 + n % 26) + (n >= 26 ? '2' : ''));
    while (names.includes(name())) {
      n++;
    }
    this.wings[id] = {
      id: id, kind: kind, name: name(), built: this.year,
      systems: Object.fromEntries(Object.keys(SYSTEMS).map((key) => [key, 100])), broken: {},
      speed: Math.round((0.88 + Math.random() * 0.24) * 100) / 100, surveyed: 0,
    };
    this.nextWingId = Math.max(this.nextWingId, id + 1);
    return this.wings[id];
  },

  wingTiles(id) {
    const tiles = [];
    for (let i = 0; i < this.floors.length; i++) {
      if (this.floors[i] === id) {
        tiles.push(i);
      }
    }
    return tiles;
  },
  ownWings() {
    return Object.values(this.wings);
  },
  // Wings that were torn down completely are forgotten.
  forgetEmptyWings() {
    const used = new Set(this.floors);
    for (const id of Object.keys(this.wings)) {
      if (!used.has(+id)) {
        delete this.wings[id];
      }
    }
  },

  // ----- WEAR -----

  wearWings() {
    const slower = (this.staff.some((p) => p.role === 'maintenance' && !(p.off > 0)) ? WEAR.maintenance : 1) *
      (this.roomsFor('mechanical').length > 0 ? 1 : WEAR.noMechanical);
    for (const wing of this.ownWings()) {
      for (const [key, system] of Object.entries(SYSTEMS)) {
        const faster = wing.speed * (wing.kind === 'portable' ? WEAR.portable : 1);
        wing.systems[key] = Math.max(0, wing.systems[key] - 100 / (system.years * YEAR.days) * faster * slower);
        const worn = (WEAR.worn - wing.systems[key]) / WEAR.worn;
        if (!wing.broken[key] && worn > 0 && chance(worn * WEAR.breakChance)) {
          this.breakSystem(wing, key);
        }
        if (wing.broken.roof && key === 'roof') {
          Object.values(this.rooms).filter((r) => r.wing === wing.id).forEach((r) => this.addDirt(r, 10, 'puddle'));
        }
      }
    }
  },

  breakSystem(wing, key) {
    wing.broken[key] = true;
    this.waterChanged(key);
    this.count('breakdowns');
    const tiles = this.wingTiles(wing.id);
    const i = tiles[Math.floor(tiles.length / 2)];
    this.addNews(SYSTEMS[key].broken + ' in ' + wing.name + '.' + (key === 'pipes' ? ' Its restrooms and kitchen are closed until it\'s repaired.' : ''), 'bad', { x: this.tileX(i), y: this.tileY(i) });
  },

  // A burst pipe closes the restrooms and the kitchen of its wing until it's repaired.
  hasNoWater(room) {
    const wing = this.wings[room.wing];
    return !!wing && wing.broken.pipes === true && (RESTROOMS.includes(room.use) || room.use === 'kitchen');
  },
  // Pipes burst or work again: people look for their way anew.
  waterChanged(key) {
    if (key === 'pipes') {
      this.mapVersion++;
      this.overlayOld = true;
    }
  },

  // Every morning: repairs, if the player wants them done at once.
  wingsMorning() {
    for (const wing of this.ownWings()) {
      for (const key of Object.keys(SYSTEMS)) {
        if (wing.broken[key] && this.policy.autoRepair && this.canAfford('running', this.repairCost(wing.id, key))) {
          this.repairSystem(wing.id, key);
          this.addNews('Repaired: ' + SYSTEMS[key].label.toLowerCase() + ' of ' + wing.name + '.', 'plain');
        }
      }
    }
  },

  // A repair: running money, now. It helps for a while.
  repairCost(id, key) {
    const own = this.staff.some((p) => p.role === 'maintenance') ? WEAR.ownRepairs : 1;
    return Math.round((600 + this.wingTiles(id).length * SYSTEMS[key].repair) * own / 100) * 100;
  },
  repairSystem(id, key) {
    const wing = this.wings[id];
    this.spend('running', this.repairCost(id, key));
    wing.broken[key] = false;
    this.waterChanged(key);
    wing.systems[key] = Math.max(wing.systems[key], Math.min(WEAR.repairedMost, wing.systems[key] + WEAR.repaired));
    this.count('repairs');
  },
  // Replacing it: construction money and a crew (see projects.js).
  systemCost(id, key) {
    const tiles = this.wingTiles(id).length;
    return { price: Math.round(tiles * SYSTEMS[key].price / 100) * 100, work: tiles * SYSTEMS[key].work };
  },
  renewSystem(id, key) {
    if (this.wings[id]) {
      this.wings[id].systems[key] = 100;
      this.wings[id].broken[key] = false;
      this.waterChanged(key);
    }
  },

  // Everything that's worn: [{ wing, key }].
  wornSystems() {
    return this.ownWings().flatMap((w) => Object.keys(SYSTEMS).filter((key) => w.systems[key] < WEAR.worn).map((key) => ({ wing: w.id, key: key })));
  },
  // The chance that something of this kind goes wrong: 0 to 1.
  wearRisk(key) {
    const worst = Math.min(100, ...this.ownWings().map((w) => w.systems[key]));
    return clamp((55 - worst) / 55, 0, 1);
  },
  // What the state of its wing does to a room (see roomQualityCauses).
  wingCauses(id) {
    const wing = this.wings[id];
    if (!wing) {
      return [];
    }
    const portable = wing.kind === 'portable' ? [{ text: 'Thin walls of a portable', amount: WEAR.portableQuality }] : [];
    if (this.phase !== 'planning' && this.roomsFor('mechanical').length === 0) {
      portable.push({ text: 'Cold: no working mechanical room', amount: WEAR.coldQuality });
    }
    return Object.keys(SYSTEMS).filter((key) => wing.broken[key] || wing.systems[key] < WEAR.worn).map((key) => ({
      text: (wing.broken[key] ? 'Broken ' : 'Worn ') + SYSTEMS[key].label.toLowerCase(), amount: wing.broken[key] ? WEAR.brokenQuality : WEAR.wornQuality,
    })).concat(portable);
  },
});

EVENING.push('wearWings');
MORNING.push('wingsMorning');
YEAR_START.push('forgetEmptyWings');
SAVED.push('wings', 'nextWingId');
