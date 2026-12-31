// save.js - part of the school game (index.html lists every file).
//  Saving and loading. A save is plain text: every field named in SAVED (each
//  file adds its own names), as JSON. People's pictures and everything that
//  can be worked out again stay out.

const SAVE_VERSION = 5;

// Old save version -> a function that brings a save to the next version.
// When what's saved changes: raise SAVE_VERSION, and add a step here.
const SAVE_UPGRADES = {
  // 2: five periods, boys' and girls' restrooms, benches in the cafeteria,
  // "sections". (What needs the game's own rules comes after: finishUpgrade.)
  1(data) {
    const rooms = [...new Set(data.useAt.map((use, i) => (use === 'toilets' ? data.roomIdAt[i] : 0)))].filter((id) => id);
    data.useAt = data.useAt.map((use, i) => {
      if (use !== 'toilets') {
        return use;
      }
      const n = rooms.indexOf(data.roomIdAt[i]);
      return rooms.length < 2 ? 'single' : n % 2 === 0 ? 'boys' : 'girls';
    });
    // (Plans and projects that make toilets.)
    const inPlan = (phases) => (phases || []).forEach((phase) => {
      for (const c of Array.isArray(phase.changes) ? phase.changes.map((entry) => entry[1]) : Object.values(phase.changes || {})) {
        if (c.use === 'toilets') c.use = 'single';
      }
    });
    inPlan(data.draft && data.draft.phases);
    (data.projects || []).forEach((p) => inPlan(p.phases));
    // The empty building next door is gone from the game. (Bought: it stays, as a part of the school.)
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    for (const [id, wing] of Object.entries(data.wings)) {
      if (wing.owned === false) {
        data.floors.forEach((floor, i) => {
          if (floor === +id) {
            data.floors[i] = data.pipes[i] = data.roomIdAt[i] = 0;
            data.buildings[i] = data.covers[i] = data.useAt[i] = null;
          }
        });
        delete data.wings[id];
        data.surprises = [];
      } else if (wing.kind === 'old') {
        wing.kind = 'new';
        wing.name = 'Section ' + letters.find((c) => !Object.values(data.wings).some((w) => w.name.endsWith(' ' + c)));
      }
    }
    data.surprises = (data.surprises || []).filter((s) => s.kind !== 'asbestos');
    (data.projects || []).forEach((p) => { p.trouble = null; });
    for (const wing of Object.values(data.wings)) {
      wing.name = wing.name.replace(/^Wing ([A-Z])/, 'Section $1');
    }
    for (const s of data.students) {
      s.gender = BOY_NAMES.includes(s.first) ? 'boy' : GIRL_NAMES.includes(s.first) ? 'girl' : s.id % 2 ? 'boy' : 'girl';
    }
    // What's going on right now starts over tomorrow.
    data.problems = [];
    data.questions = (data.questions || []).filter((q) => !['problem', 'oldBuilding', 'surprise'].includes(q.kind));
    data.lessons = [];
  },
  // 3: eight periods and a master schedule, trash that lies on the floor,
  // issues that go with students, classroom management.
  2(data) {
    data.lessons = [];
    data.problems = [];
    data.questions = (data.questions || []).filter((q) => q.kind !== 'problem');
    delete data.groups;
    for (const s of data.students) {
      delete s.group;
      s.schedule = null;
      s.picks = null;
    }
    for (const t of (data.staff || []).concat(data.applicants || []).filter((p) => p.role === 'teacher')) {
      t.management = Math.round(clamp(bell(t.skill, 12), 15, 97));
    }
    // What closes off the grass is a fence now.
    data.buildings = data.buildings.map((b, i) => (b === 'tempwall' && !data.floors[i] ? 'fence' : b));
    // (A room's dirt becomes trash in finishUpgrade: this is how much.)
    data.oldDirt = Object.values(data.rooms).map((r) => [r.id, r.dirt || 0]);
  },
  // 4: a kitchen, substitutes, families who move. An open school has until the
  // next year (or the one after, if it's summer) to build a kitchen.
  3(data) {
    data.kitchenFrom = data.phase === 'planning' ? 1 : data.year + (data.phase === 'summer' ? 2 : 1);
    data.subs = [];
    data.moves = [];
  },
  // 5: furniture that turns, Supervision for all staff, what this year's budget
  // was, and parents who don't walk around alone.
  4(data) {
    data.turns = data.buildings.map(() => 0);
    for (const p of (data.staff || []).concat(data.applicants || [], data.subs || [])) {
      p.management = p.management === undefined ? randomManagement(p.role) : p.management;
    }
    // (Nobody wrote down what the year began with: the budget the town approved.)
    data.yearBudget = data.approved ? Math.max(data.approved.running, data.money.running) : 0;
    // Visitors start over: who's here with an issue is gone.
    data.visitors = [];
    const gone = (data.problems || []).filter((p) => PROBLEMS[p.kind].visitor);
    data.problems = (data.problems || []).filter((p) => !gone.includes(p));
    for (const p of (data.staff || []).concat(data.subs || [])) {
      p.busy = gone.some((o) => o.id === p.busy) ? null : p.busy;
    }
    data.questions = (data.questions || []).filter((q) => !(q.kind === 'problem' && gone.some((p) => p.id === q.args.id)));
    for (const s of data.students || []) {
      if (s.sentHome && s.sentHome.parent) {
        s.sentHome.parent = null;
      }
    }
    data.principal.queue = [];
    data.principal.going = null;
  },
};

// The slots: the player's own, and the autosaves (they take turns, so one bad
// write never destroys everything).
const SAVE_SLOTS = [
  { key: 'schoolgame-save-1', name: 'Slot 1' },
  { key: 'schoolgame-save-2', name: 'Slot 2' },
  { key: 'schoolgame-save-3', name: 'Slot 3' },
  { key: 'schoolgame-autosave-1', name: 'Autosave 1', auto: true },
  { key: 'schoolgame-autosave-2', name: 'Autosave 2', auto: true },
];

// The only functions that know WHERE a save is kept: the browser's "local
// storage" (a small notebook the browser keeps for this page).
function writeSlot(key, text) {
  try {
    localStorage.setItem(key, text);
    return true;
  } catch (e) {
    return false;   // storage is full or turned off
  }
}
function readSlot(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

// What's in a slot: { info, data } or null when it's empty or broken.
function openSlot(key) {
  try {
    const save = JSON.parse(readSlot(key));
    return save && save.version <= SAVE_VERSION && save.data ? save : null;
  } catch (e) {
    return null;
  }
}

// The newest save of all, or null: { slot, save }.
function newestSave() {
  let best = null;
  for (const slot of SAVE_SLOTS) {
    const save = openSlot(slot.key);
    if (save && (!best || save.time > best.save.time)) {
      best = { slot: slot, save: save };
    }
  }
  return best;
}

Object.assign(SchoolScene.prototype, {

  // The whole game as plain data.
  snapshot() {
    const data = {};
    for (const key of SAVED) {
      data[key] = this[key] === undefined ? null : this[key];
    }
    // Of the rooms, only what can't be worked out from the map.
    data.rooms = {};
    for (const [id, r] of Object.entries(this.rooms)) {
      data.rooms[id] = { id: r.id, use: r.use, number: r.number, numberedFor: r.numberedFor };
    }
    return {
      version: SAVE_VERSION,
      time: Date.now(),
      info: this.schoolName + ' · ' + this.dateText() + ' · ' + counted(this.students.length, 'student'),
      data: data,
    };
  },

  saveTo(slotKey) {
    return writeSlot(slotKey, JSON.stringify(this.snapshot()));
  },

  // Go back to a snapshot. Called on a scene that has just made a new game.
  restore(save) {
    save = JSON.parse(JSON.stringify(save));   // (so the game can't change the save)
    for (let v = save.version; v < SAVE_VERSION; v++) {
      SAVE_UPGRADES[v](save.data);
    }
    const data = save.data;
    for (const key of SAVED) {
      if (key in data) {
        this[key] = data[key];
      }
    }
    this.rooms = data.rooms;
    this.speed = 0;            // loaded: paused, so the player can look around
    this.mapVersion = 1;
    this.distanceMaps = new Map();
    this.exitList = null;
    this.pavedList = null;
    this.visitorTiles = null;
    this.lockersFor = null;
    this.findRooms();
    // People again: hide the pictures from saves, and who sits where.
    this.taken = {};
    for (const p of this.everyone().concat(this.applicants)) {
      this.hidePictures(p);
      if (p.seat !== null && p.seat !== undefined && p.here) {
        this.taken[p.seat] = p.id;
      }
    }
    this.roomsCheckedAt = this.mapVersion;
    if (save.version < 3) {
      this.finishUpgrade(save.version, data);
    }
    if (save.version < 4 && this.phase !== 'planning' && this.phase !== 'over') {
      this.addNews('New: lunch needs a kitchen from year ' + this.kitchenFrom + ' on, and the staff wants a restroom of their own. Both are under Room and Wing Zoning.', 'bad');
    }
  },

  // The rest of the steps from an old version: new cafeteria tables, a new
  // schedule, trash, and the morning starts again.
  finishUpgrade(version, data) {
    for (const room of Object.values(this.rooms).filter((r) => version < 2 && r.use === 'cafeteria')) {
      for (const [i, change] of this.furnishChanges(room, 'cafeteria')) {
        this.buildings[i] = change.building;
      }
    }
    this.findRooms();
    this.autoSchedule();
    for (const [id, dirt] of data.oldDirt || []) {
      this.addDirt(this.rooms[id], this.rooms[id] ? dirt * Math.sqrt(this.rooms[id].tiles.length / 40) : 0);
    }
    this.principal.going = null;
    for (const p of this.staff.concat(this.students)) {
      p.path = [];
      p.busy = null;
      p.inProblem = null;
    }
    if (this.phase === 'school') {
      this.minute = TIME.dayStart;
      this.studentsMorning();
    }
    const lacks = ['office', 'custodian', 'mechanical'].filter((use) => this.roomsFor(use).length === 0).map((use) => ROOM_TYPES[use].label.toLowerCase());
    if (this.phase !== 'planning' && lacks.length > 0) {
      this.addNews('New: your school could use a ' + lacks.join(', and a ') + '. Without them, some things work less well.', 'bad');
    }
    if (this.phase !== 'planning' && this.roomsFor('single').length > 0 && this.roomsFor('boys').length === 0) {
      this.addNews('Your restroom is a single-stall one now. A boys\' and a girls\' restroom keep the lines short.', 'bad');
    }
    if (this.phase !== 'planning') {
      const vacant = this.hiringNeeds().filter((n) => n.role === 'teacher').length;
      this.addNews('New: the day has eight periods now, and every student has a schedule of their own (PlusSchool, Schedule).' + (vacant > 0 ? ' It takes more teachers: see the vacant jobs.' : ''), vacant > 0 ? 'bad' : 'plain');
    }
  },

  // Every evening, in turns.
  autosave() {
    if (!this.noAutosave) {
      this.autosaveTurn = ((this.autosaveTurn || 0) + 1) % 2;
      this.saveTo(SAVE_SLOTS.filter((s) => s.auto)[this.autosaveTurn].key);
    }
  },

  // Leave this school.
  toStartScreen() {
    this.scene.stop('UI');
    this.scene.start('Start');
  },
});

// Save now, from any scene (before the page reloads).
function autosaveNow(scene) {
  const school = scene.scene.get('School');
  if (school && school.scene.isActive() && school.phase !== 'over') {
    school.autosave();
  }
}
