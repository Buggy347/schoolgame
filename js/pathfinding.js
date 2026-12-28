// pathfinding.js - part of the school game (index.html lists every file).
//  Finding a way around walls and furniture. Copied from Historia and made
//  simpler. (Methods of the school scene.)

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
  findPath(startX, startY, goalX, goalY) {
    return this.findPathToAny(startX, startY, [{ x: goalX, y: goalY }]);
  },

  // The same, with several goal tiles: it goes to whichever is closest.
  findPathToAny(startX, startY, goals) {
    const W = MAP_WIDTH;
    const size = MAP_WIDTH * MAP_HEIGHT;
    const isGoal = new Uint8Array(size);
    let anyGoal = false;
    for (const g of goals) {
      if (this.canStopAt(g.x, g.y)) {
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
        const total = cost[current] + d.cost;
        if (total < cost[next] && this.canStep(x, y, nx, ny, isGoal[next] === 1)) {
          cost[next] = total;
          cameFrom[next] = current;
          heap.push(total * size + next);
        }
      }
    }
    return null;   // the water ran out of tiles without reaching a goal
  },

  // Can someone's walk end on this tile? On any open tile, and on things
  // people use, like a desk (they can't walk THROUGH those).
  canStopAt(x, y) {
    const building = this.buildingAt(x, y);
    return this.isWalkable(x, y) || (building !== null && BUILDINGS[building].use === true);
  },

  // Is the step from (x0, y0) to the next tile (x1, y1) allowed? "isLast":
  // it's the last one of the walk. A diagonal step may not cut a corner: both
  // tiles beside it must be open.
  canStep(x0, y0, x1, y1, isLast) {
    if (!(isLast ? this.canStopAt(x1, y1) : this.isWalkable(x1, y1))) {
      return false;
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
