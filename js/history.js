// history.js - part of the school game (index.html lists every file).
//  Undo and Redo. Before opening day a step is a picture of the whole school.
//  Afterwards it's the plan and the movers' list as they were, or fences and temporary
//  walls that went up at once. Once a crew starts or the movers have been, there's no
//  way back. (Methods of the school scene.)
//
//  this.undoList, this.redoList: [{ kind: 'school' | 'draft' | 'fence', ... }],
//  the newest last. (Not in saves.)

const HISTORY = { most: 60 };
// What a picture of the school holds, besides its rooms.
const HISTORY_LISTS = [...Object.values(TILE_LAYERS), 'roomIdAt', 'zoneAt'];

Object.assign(SchoolScene.prototype, {

  startHistory() {
    this.undoList = [];
    this.redoList = [];
    this.historyOff = false;   // true: several changes that count as one step
  },
  clearHistory() {
    this.undoList = [];
    this.redoList = [];
  },

  // Call this right before a change. step: made by one of the three below.
  rememberStep(step) {
    if (this.historyOff) {
      return;
    }
    this.undoList.push(step);
    if (this.undoList.length > HISTORY.most) {
      this.undoList.shift();
    }
    this.redoList = [];
  },

  // ----- THE THREE KINDS OF STEP -----

  schoolStep() {
    const step = { kind: 'school', lists: {}, rooms: {}, wings: JSON.stringify(this.wings), nextWingId: this.nextWingId, nextRoomId: this.nextRoomId, sketches: JSON.stringify(this.sketches) };
    HISTORY_LISTS.forEach((key) => { step.lists[key] = this[key].slice(); });
    for (const r of Object.values(this.rooms)) {
      step.rooms[r.id] = { id: r.id, use: r.use, number: r.number, numberedFor: r.numberedFor };
    }
    return step;
  },
  draftStep() {
    return { kind: 'draft', draft: JSON.stringify(this.draft), orders: JSON.stringify(this.orders), sketches: JSON.stringify(this.sketches) };
  },
  // spent: what putting them up cost.
  fenceStep(tiles, spent) {
    return { kind: 'fence', tiles: tiles.map((i) => [i, this.buildings[i]]), spent: spent };
  },

  // ----- BACK AND FORTH -----

  canUndo() {
    return this.undoList.length > 0;
  },
  canRedo() {
    return this.redoList.length > 0;
  },
  undo() {
    this.stepTo(this.undoList, this.redoList);
  },
  redo() {
    this.stepTo(this.redoList, this.undoList);
  },
  // Take the last step of one list, and put how it is now on the other.
  stepTo(from, to) {
    const step = from.pop();
    if (!step) {
      return;
    }
    this.drag = null;
    if (step.kind === 'draft') {
      to.push(this.draftStep());
      this.draft = JSON.parse(step.draft);
      this.orders = JSON.parse(step.orders);
      this.sketches = JSON.parse(step.sketches);
      this.settleOrders();   // see movers.js
      this.draftChanged();
    } else if (step.kind === 'fence') {
      to.push(this.fenceStep(step.tiles.map(([i]) => i), -step.spent));
      this.money.construction += step.spent;
      this.applyChanges(step.tiles.filter(([i, kind]) => (!this.buildings[i] || this.isTemp(i)) && (!kind || (!!this.floors[i] === (kind === 'tempwall') && !this.isSomeoneAt(this.tileX(i), this.tileY(i)))))
        .map(([i, kind]) => [i, { building: kind }]));
    } else {
      to.push(this.schoolStep());
      const changed = new Set();
      for (const key of HISTORY_LISTS) {
        this[key].forEach((value, i) => { if (value !== step.lists[key][i]) changed.add(i); });
        this[key] = step.lists[key].slice();
      }
      this.zoneAt = this.zoneAt.map((z) => (this.zones[z] ? z : 0));   // (a wing may be deleted by now)
      this.rooms = JSON.parse(JSON.stringify(step.rooms));
      this.wings = JSON.parse(step.wings);
      this.nextWingId = step.nextWingId;
      this.nextRoomId = step.nextRoomId;
      this.sketches = JSON.parse(step.sketches);
      this.zonesOld = true;
      this.mapChanged([...changed]);
      this.updatePlanningMoney();
    }
    playSound(this, 'click');
    const ui = this.scene.get('UI');
    if (ui && ui.ready) {
      ui.pageOld = true;
    }
  },
});

NEW_GAME_STEPS.push('startHistory');
CONTROLS.splice(6, 0, ['Ctrl+Z / Ctrl+Y', 'Undo / redo building']);
