// pathfinding.js - part of the school game (index.html lists every file).
//  Finding a way around walls and furniture. (Methods of the school
//  scene.)
//
//  WHO is walking matters ("who" below):
//    'school'     students and staff: not into places closed for construction
//    'visitor'    alone only outside and in some rooms (see escorts.js)
//    'principal'  everywhere there's a way
//    'crew'       everywhere, also through temporary walls. Through real walls
//                 only when there's no other way (they never get locked in)

const GRASS_EXTRA = 5;   // how much longer a step on the grass feels (a straight step is 10)

Object.assign(SchoolScene.prototype, {

  // How do we find a way around walls? Picture water spreading out from the
  // walker's tile. It flows into the neighbouring tiles, around obstacles, and
  // always spreads from the tile it reached soonest. Every tile the water
  // reaches remembers which tile it came from. When it reaches the target, we
  // follow those "came from" notes backwards to the walker: that's the route.
  // (Programmers call this "Dijkstra's algorithm".)
  //
  // Returns a list of tiles to walk, like [{x: 3, y: 4}, {x: 4, y: 5}, ...]
  // (without the start tile), or null if there's no way there.
  findPath(startX, startY, goalX, goalY, who) {
    return this.findPathToAny(startX, startY, [{ x: goalX, y: goalY }], who);
  },

  // The same, with several goal tiles: it goes to whichever is closest.
  findPathToAny(startX, startY, goals, who = 'school') {
    const W = MAP_WIDTH;
    const size = MAP_WIDTH * MAP_HEIGHT;
    const isGoal = new Uint8Array(size);
    let anyGoal = false;
    for (const g of goals) {
      if (this.canStopAt(g.x, g.y, who)) {
        isGoal[this.tileIndex(g.x, g.y)] = 1;
        anyGoal = true;
      }
    }
    if (!anyGoal) {
      return null;
    }

    // cameFrom: for every tile the water has reached, which tile it came
    // from (-1 = the start). cost: the shortest total so far to get there.
    const cameFrom = new Int32Array(size).fill(-1);
    const cost = new Int32Array(size).fill(0x7fffffff);
    const done = new Uint8Array(size);   // 1 = its shortest total is final
    const start = this.tileIndex(startX, startY);
    cost[start] = 0;

    // The "edge of the water": tiles waiting to spread further, in a heap, so
    // the lowest total is quick to take out. Each entry is one number,
    // total * size + tile, so comparing entries compares totals first.
    const heap = new MinHeap();
    heap.push(start);

    while (heap.size > 0) {
      const current = heap.pop() % size;
      if (done[current]) {
        continue;   // an older, longer entry for a tile already finished
      }
      done[current] = 1;
      const x = current % W;
      const y = (current - x) / W;

      // Reached a goal? Follow the notes backwards to build the route.
      if (isGoal[current]) {
        const path = [];
        for (let tile = current; tile !== start; tile = cameFrom[tile]) {
          path.push({ x: tile % W, y: Math.floor(tile / W) });
        }
        return path.reverse();   // we went backwards, so turn it round
      }

      // Spread to each neighbour that's open, if this way there is shorter.
      for (const d of STEPS) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (!this.isOnMap(nx, ny)) {
          continue;
        }
        const next = this.tileIndex(nx, ny);
        const total = cost[current] + d.cost + this.stepExtra(next, who);
        if (total < cost[next] && this.canStep(x, y, nx, ny, isGoal[next] === 1, who)) {
          cost[next] = total;
          cameFrom[next] = current;
          heap.push(total * size + next);
        }
      }
    }
    return null;   // the water ran out of tiles without reaching a goal
  },

  // DISTANCE MAPS: when a whole class walks to the same room, one search
  // from the room outward gives everyone their way. Kept until the map
  // changes. key: a name for it; goals: a function that lists the goal tiles.
  distanceMap(key, goals) {
    this.distanceMaps = this.distanceMaps || new Map();
    const kept = this.distanceMaps.get(key);
    if (kept && kept.version === this.mapVersion) {
      return kept.cost;
    }
    const size = MAP_WIDTH * MAP_HEIGHT;
    const cost = new Int32Array(size).fill(0x7fffffff);
    const done = new Uint8Array(size);
    const heap = new MinHeap();
    for (const i of goals()) {
      if (this.isWalkable(this.tileX(i), this.tileY(i))) {
        cost[i] = 0;
        heap.push(i);
      }
    }
    while (heap.size > 0) {
      const current = heap.pop() % size;
      if (done[current]) {
        continue;
      }
      done[current] = 1;
      const x = this.tileX(current);
      const y = this.tileY(current);
      for (const d of STEPS) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (!this.isOnMap(nx, ny)) {
          continue;
        }
        // (The walker steps the other way: from the next tile to this one.)
        const next = this.tileIndex(nx, ny);
        const total = cost[current] + d.cost + this.stepExtra(current, 'school');
        if (total < cost[next] && this.isWalkable(nx, ny) && this.canStep(nx, ny, x, y, false, 'school')) {
          cost[next] = total;
          heap.push(total * size + next);
        }
      }
    }
    // (Maps of an older version are of no use any more.)
    for (const [k, map] of this.distanceMaps) {
      if (map.version !== this.mapVersion) {
        this.distanceMaps.delete(k);
      }
    }
    this.distanceMaps.set(key, { version: this.mapVersion, cost: cost });
    return cost;
  },

  // Walk downhill on a distance map: the way from a tile to the nearest goal.
  // null if there's no way.
  followMap(startX, startY, cost) {
    const path = [];
    let x = startX;
    let y = startY;
    let here = cost[this.tileIndex(x, y)];
    while (here !== 0) {
      let best = null;
      let bestCost = here;
      for (const d of STEPS) {
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (!this.isOnMap(nx, ny)) {
          continue;
        }
        const c = cost[this.tileIndex(nx, ny)];
        const total = c < 0x7fffffff ? c + d.cost + this.stepExtra(this.tileIndex(nx, ny), 'school') : Infinity;
        if (total <= bestCost && this.canStep(x, y, nx, ny, false, 'school')) {
          bestCost = total;
          best = { x: nx, y: ny, cost: c };
        }
      }
      if (!best || path.length > 400) {
        return null;
      }
      x = best.x;
      y = best.y;
      here = best.cost;
      path.push({ x: x, y: y });
    }
    return path;
  },

  // Can people walk through this tile?
  isWalkable(x, y) {
    if (!this.isOnMap(x, y)) {
      return false;
    }
    const building = this.buildings[this.tileIndex(x, y)];
    return building === null || BUILDINGS[building].walk;
  },
  isWalkableFor(x, y, who) {
    if (who === 'crew') {
      return this.isOnMap(x, y);
    }
    return this.isWalkable(x, y);
  },

  // Extra cost for a step onto this tile: nobody likes to cut through someone
  // else's room, outside a path is nicer than the grass, and crews only climb
  // through walls when they have to.
  stepExtra(i, who) {
    if (who === 'crew') {
      const building = this.buildings[i];
      return building && !BUILDINGS[building].walk && building !== 'tempwall' && building !== 'fence' ? 150 : 0;
    }
    return this.useAt[i] ? 15 : this.floors[i] || this.covers[i] === 'paved' || this.isSchoolPath(this.tileX(i), this.tileY(i)) ? 0 : GRASS_EXTRA;
  },

  // Can someone's walk end on this tile? On any open tile, and on things
  // people use, like a desk (they can't walk THROUGH those).
  canStopAt(x, y, who = 'school') {
    const building = this.buildingAt(x, y);
    return this.isWalkableFor(x, y, who) || (building !== null && BUILDINGS[building].use === true);
  },

  // Is the step from (x0, y0) to the next tile (x1, y1) allowed? "isLast":
  // it's the last one of the walk. A diagonal step may not cut a corner: both
  // tiles beside it must be open.
  canStep(x0, y0, x1, y1, isLast, who = 'school') {
    if (!(isLast ? this.canStopAt(x1, y1, who) : this.isWalkableFor(x1, y1, who))) {
      return false;
    }
    if (who === 'visitor' && !this.visitorArea()[this.tileIndex(x1, y1)]) {
      return false;
    }
    if (who === 'school' || who === 'visitor') {
      // Closed for construction: only out of it, never in.
      const next = this.tileIndex(x1, y1);
      if (this.closedAt[next] && !this.closedAt[this.tileIndex(x0, y0)]) {
        return false;
      }
    }
    return x0 === x1 || y0 === y1 || (this.isWalkable(x1, y0) && this.isWalkable(x0, y1));
  },
});

// A "min-heap": a list of numbers that hands back the smallest one first,
// quickly, even with thousands in it. (Used by findPathToAny above.) It's
// kept as a tree squeezed into an array: the entry at i has its two
// children at 2i+1 and 2i+2, and is never bigger than them.
class MinHeap {
  constructor() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }

  // Add a number: put it at the end, then let it rise past bigger parents.
  push(value) {
    const a = this.items;
    a.push(value);
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent] <= value) {
        break;
      }
      a[i] = a[parent];
      i = parent;
    }
    a[i] = value;
  }

  // Take out the smallest number: the top. The last entry moves to the
  // top, then sinks past smaller children back into place.
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        if (left >= a.length) {
          break;
        }
        const right = left + 1;
        const child = (right < a.length && a[right] < a[left]) ? right : left;
        if (a[child] >= last) {
          break;
        }
        a[i] = a[child];
        i = child;
      }
      a[i] = last;
    }
    return top;
  }
}
