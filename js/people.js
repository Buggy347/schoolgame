// people.js - part of the school game (index.html lists every file).
//  What the principal and the students share: how they look, and walking
//  along a path. (Methods of the school scene.)

Object.assign(SchoolScene.prototype, {

  // Make someone standing on tile (x, y). look: { shirt, skin, hair } colours,
  // speed (tiles per second), and big: true for a grown-up.
  makePerson(x, y, look) {
    // Seen from above: shoulders, then the head, with hair on top.
    const g = this.make.graphics({}, false);
    g.fillStyle(0x2e222f, 0.3).fillEllipse(0, 3, 23, 15);   // shadow
    g.fillStyle(look.shirt).fillEllipse(0, 0, 21, 13);
    g.fillStyle(look.skin).fillCircle(0, 0, 6.5);
    g.fillStyle(look.hair).fillEllipse(0, 1.5, 12, 9);
    g.setScale(look.big ? 1.25 : 1);
    return {
      look: look,
      picture: this.add.container(0, 0, [g]).setDepth(5),
      // The tile they're on. While walking: the tile they're stepping onto.
      tileX: x,
      tileY: y,
      // Where they are right now, in pixels.
      x: this.tileCenter(x),
      y: this.tileCenter(y),
      path: [],       // the tiles still to walk
      stuck: false,   // their way was closed off (whoever steers them clears it)
    };
  },

  // Everyone on the map right now.
  peopleHere() {
    return [this.principal, ...this.students.filter((s) => s.here)];
  },

  // Is someone on this tile, or stepping onto or off it?
  isSomeoneAt(x, y) {
    return this.peopleHere().some((p) => (p.tileX === x && p.tileY === y) ||
      (Math.floor(p.x / TILE_SIZE) === x && Math.floor(p.y / TILE_SIZE) === y));
  },

  // Standing still in the middle of their tile?
  hasArrived(p) {
    return p.path.length === 0 && p.x === this.tileCenter(p.tileX) && p.y === this.tileCenter(p.tileY);
  },

  // Walk on along the path for "ms" of game time.
  walk(p, ms) {
    let distance = p.look.speed * TILE_SIZE * ms / 1000;   // pixels to go this frame
    while (distance > 0) {
      const dx = this.tileCenter(p.tileX) - p.x;
      const dy = this.tileCenter(p.tileY) - p.y;
      const toTile = Math.sqrt(dx * dx + dy * dy);
      if (toTile > distance) {
        p.x += dx / toTile * distance;
        p.y += dy / toTile * distance;
        return;
      }
      // Reached the middle of the tile: on to the next one.
      p.x = this.tileCenter(p.tileX);
      p.y = this.tileCenter(p.tileY);
      distance -= toTile;
      if (p.path.length === 0 || !this.nextStep(p)) {
        return;
      }
    }
  },

  // Start on the next tile of the path. If something was built in the way
  // since, look for another way first. Returns false if there is none.
  nextStep(p) {
    const next = p.path[0];
    if (!this.canStep(p.tileX, p.tileY, next.x, next.y, p.path.length === 1)) {
      const goal = p.path[p.path.length - 1];
      p.path = this.findPath(p.tileX, p.tileY, goal.x, goal.y) || [];
      if (p.path.length === 0) {
        p.stuck = true;
        return false;
      }
    }
    const step = p.path.shift();
    p.tileX = step.x;
    p.tileY = step.y;
    return true;
  },
});
