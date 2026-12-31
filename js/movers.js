// movers.js - part of the school game (index.html lists every file).
//  The movers: after opening day, furniture needs no plan and no crew. The
//  player pays when they place it, and movers (nobody sees them) set it all up
//  after school. Nothing closes for it. Until they come, it can be taken back
//  for free. In summer they come every hour. Another use for a room works
//  the same way, if it needs no water pipes. (Methods of the school scene.)
//
//  this.orders = { tile: change }   what they'll do: { building, turn, use }
//  this.ordersPaid: what was paid for that
//
//  Furniture for a room that a crew still has to build is part of the plan: the
//  movers bring it when the room is ready (endPhase in projects.js).

Object.assign(SchoolScene.prototype, {

  startMovers() {
    this.orders = {};
    this.ordersPaid = 0;
    this.ordersAt = null;   // the minute (or in summer the hour) they looked last
  },
  hasOrders() {
    return Object.keys(this.orders).length > 0;
  },

  // Every change after opening day: what the movers can do goes on their list, the rest
  // into the plan. Returns true if it was done.
  placeLater(changes) {
    const waits = new Map();   // tile -> does a crew have to work on its room first?
    const roomWaits = (i) => {
      if (!waits.has(i)) {
        const room = this.plannedRoomAt(i, true);
        (room ? room.tiles : [i]).forEach((t) => waits.set(t, !!room));
      }
      return waits.get(i);
    };
    const orders = changes.filter(([i, c]) => this.isForMovers(i, c) && !roomWaits(i));
    const plan = changes.filter((entry) => !orders.includes(entry));
    const next = this.withOrders(orders);
    // (What the plan does to a tile takes the place of what was ordered for it.)
    plan.filter(([, c]) => 'building' in c || c.floor === 0).forEach(([i]) => { delete next[i]; });
    const price = this.ordersPrice(next) - this.ordersPaid;
    if (price > 0 && !this.canAfford('construction', price)) {
      this.note('Too expensive');
      return false;
    }
    this.rememberDraft();
    this.orders = next;
    this.settleOrders();
    if (plan.length > 0) {
      this.addToPlan(plan);
      return true;
    }
    this.ordersAt = Math.floor(this.minute / 60);
    this.draftChanged();
    playSound(this, 'click');
    const ui = this.scene.get('UI');
    if (ui && ui.ready && !ui.isPanelOpen('project') && !ui.isPanelOpen('room')) {
      ui.openPanel('project');
    }
    return true;
  },
  // Can the movers do this? Only furniture and the use of a room, on a floor that's there.
  isForMovers(i, c) {
    const now = this.buildings[i];
    return this.floors[i] > 0 && Object.keys(c).every((k) => ['building', 'turn', 'use'].includes(k)) && !this.isCrewWork(i, c) && (now === null || this.isFurniture(now));
  },
  // The list with these changes in it. (What's like that already falls out of it.)
  withOrders(changes) {
    const next = Object.assign({}, this.orders);
    for (const [i, c] of changes) {
      const merged = this.trimChange(i, Object.assign({}, next[i], 'building' in c ? { turn: 0 } : {}, c));
      if (merged) {
        next[i] = merged;
      } else {
        delete next[i];
      }
    }
    return next;
  },

  ordersPrice(orders) {
    return Object.keys(orders).length === 0 ? 0 : this.phasePrice({ changes: orders, temps: [], systems: [] }, false).total;
  },
  // The list changed: pay for what's new, get back what was taken off.
  settleOrders() {
    const price = this.ordersPrice(this.orders);
    this.spend('construction', price - this.ordersPaid);
    this.ordersPaid = price;
  },
  cancelOrders() {
    this.rememberDraft();
    this.orders = {};
    this.settleOrders();
    this.draftChanged();
  },
  // How many pieces they bring or take away.
  ordersCount() {
    return Object.values(this.orders).filter((c) => 'building' in c && c.building !== 'boardend').length;
  },
  // When they come, in words.
  moversWhen() {
    return this.phase === 'summer' ? 'within the hour' : this.minute < TIME.arrive ? 'before school starts' : this.isQuietMoment() ? 'right now'
      : 'today after ' + clockText(this.detentionOn() ? DETENTION.until : TIME.leave + 20);
  },

  // Is it time? Then do it all at once, but not where someone stands.
  updateMovers() {
    if (!this.hasOrders() || (this.phase !== 'school' && this.phase !== 'summer') || !this.isQuietMoment()) {
      return;
    }
    const at = this.phase === 'summer' ? Math.floor(this.minute / 60) : Math.floor(this.minute) + 1000;
    if (at === this.ordersAt) {
      return;
    }
    this.ordersAt = at;
    // (The floor is gone, or there's a wall now: the money comes back.)
    const lost = Object.keys(this.orders).filter((i) => !this.floors[i] || (this.buildings[i] !== null && !this.isFurniture(this.buildings[i])));
    if (lost.length > 0) {
      lost.forEach((i) => { delete this.orders[i]; });
      this.settleOrders();
    }
    const free = Object.keys(this.orders).map(Number).filter((i) => !('building' in this.orders[i]) || !this.isSomeoneAt(this.tileX(i), this.tileY(i), true));
    if (free.length === 0) {
      return;
    }
    const pieces = this.ordersCount();
    const changes = free.map((i) => [i, this.orders[i]]);
    free.forEach((i) => { delete this.orders[i]; });
    const done = pieces - this.ordersCount();
    const paid = this.ordersPaid;
    this.applyChanges(changes);
    this.ordersPaid = this.ordersPrice(this.orders);
    this.count('built', Math.max(0, paid - this.ordersPaid));
    this.clearHistory();   // (it stands: no way back)
    this.draftChanged();
    const spot = { x: this.tileX(free[0]), y: this.tileY(free[0]) };
    this.addNews(done > 0 ? 'The movers are done: ' + counted(done, 'piece') + ' of furniture.' : 'A room has a new use now.', 'plain', spot);
  },
});

NEW_GAME_STEPS.push('startMovers');
TIME_STEPS.push('updateMovers');
SAVED.push('orders', 'ordersPaid');
