// save.js - part of the school game (index.html lists every file).
//  Saving and loading. A save is plain text: every field named in SAVED (each
//  file adds its own names), as JSON. People's pictures and everything that
//  can be worked out again stay out. The idea of the slots comes from Historia.

const SAVE_VERSION = 1;

// Old save version -> a function that brings a save to the next version.
// When what's saved changes: raise SAVE_VERSION, and add a step here.
const SAVE_UPGRADES = {};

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
      data.rooms[id] = { id: r.id, use: r.use, number: r.number, numberedFor: r.numberedFor, dirt: r.dirt };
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
