// money.js - part of the school game (index.html lists every file).
//  The school's two accounts, and what building costs. (Methods of the
//  school scene.)
//    this.money.running       salaries, supplies, repairs
//    this.money.construction  building and renovating

Object.assign(SchoolScene.prototype, {

  startMoney() {
    this.money = { running: 0, construction: START_MONEY };
  },

  // Take money out of an account ('running' or 'construction').
  spend(account, amount) {
    this.money[account] -= amount;
  },
  canAfford(account, amount) {
    return amount <= this.money[account];
  },

  // Everything the school is worth when bought new. While planning, that's
  // exactly what has been spent: so whatever is undone costs nothing.
  schoolValue() {
    let value = 0;
    const piped = [];
    for (let i = 0; i < this.floors.length; i++) {
      if (this.isPortable(i)) {
        continue;
      }
      if (this.floors[i]) {
        value += PRICES.shell;
        value += this.covers[i] ? COVERS[this.covers[i]].cost : 0;
      }
      value += this.isPaved(i) ? COVERS.paved.cost : 0;
      const kind = this.buildings[i];
      if (kind && !(kind === 'wall' && this.isOutsideWall(i))) {
        value += BUILDINGS[kind].cost;
      }
      if (this.pipes[i]) {
        piped.push(i);
      }
    }
    const portables = new Set(this.floors.filter((id) => id && this.wings[id] && this.wings[id].kind === 'portable'));
    return value + this.countGroups(piped) * PRICES.pipes + portables.size * PRICES.portable;
  },

  // Part of a portable classroom? Those are bought whole.
  isPortable(i) {
    const wing = this.wings[this.floors[i]];
    return !!wing && wing.kind === 'portable';
  },

  // A wall on the edge of a wing: it comes with the wing.
  isOutsideWall(i) {
    return this.floors[i] > 0 && this.around8(i).some((n) => !this.floors[n]);
  },

  // How many separate groups these tiles make (rooms that get pipes).
  countGroups(tiles) {
    const left = new Set(tiles);
    let groups = 0;
    while (left.size > 0) {
      groups++;
      const stack = [left.values().next().value];
      while (stack.length > 0) {
        const i = stack.pop();
        if (left.delete(i)) {
          stack.push(...this.around4(i));
        }
      }
    }
    return groups;
  },

  // While planning: what's left is the fund minus everything built.
  updatePlanningMoney() {
    if (this.phase === 'planning') {
      this.money.construction = START_MONEY - this.schoolValue();
    }
  },

  // Do the movers bring this (or the crew builds it)? Everything that isn't a part of the
  // building or a fence.
  isFurniture(kind) {
    return !!kind && !BUILDINGS[kind].wall && !BUILDINGS[kind].outdoor;
  },

  // The price of one change to one tile, and the crew's work on it in
  // worker-minutes: { price, work }. (Pipes are priced per room. Setting up
  // furniture is no work for the crew: see movers.js.)
  changeCost(i, change) {
    let price = 0;
    let work = 0;
    const now = this.buildings[i];
    if (change.prefab) {
      return { price: change.cost || 0, work: PRICES.prefabWork };   // it comes ready-made
    }
    if (change.floor > 0 && !this.floors[i]) {
      price += PRICES.shell;
      work += PRICES.shellWork;
    } else if (change.floor === 0 && this.floors[i]) {
      price += PRICES.removeShell;
      work += PRICES.removeShellWork;
    }
    if ('building' in change && change.building !== now) {
      if (now) {
        price += BUILDINGS[now].wall ? PRICES.demolish : PRICES.clear;
        work += BUILDINGS[now].wall ? PRICES.demolishWork : PRICES.clearWork;
      }
      if (change.building) {
        // (A wall on the outside comes with the floor. While planning, also when it's drawn later.)
        const withShell = change.building === 'wall' && (change.floor > 0 || (this.phase === 'planning' && !now && this.isOutsideWall(i)));
        price += withShell ? 0 : BUILDINGS[change.building].cost;
        work += this.isFurniture(change.building) ? 0 : BUILDINGS[change.building].work;
      }
    }
    if (change.building && change.building === now && (change.turn || 0) !== this.turns[i]) {
      price += PRICES.clear;   // (only turned around)
    }
    if (change.cover && change.cover !== this.covers[i]) {
      price += COVERS[change.cover].cost;
      work += COVERS[change.cover].work;
    } else if (change.cover === null && change.floor === undefined && this.isPaved(i)) {
      price += PRICES.clear;
      work += PRICES.clearWork;
    }
    return { price: price, work: work };
  },

  // The price of a list of changes [tile, change], with pipes.
  changesPrice(changes) {
    const pipes = changes.filter(([i, c]) => c.pipes && !this.pipes[i]).map(([i]) => i);
    return changes.reduce((sum, [i, c]) => sum + this.changeCost(i, c).price, 0) + this.countGroups(pipes) * PRICES.pipes;
  },
});

SAVED.push('money');
