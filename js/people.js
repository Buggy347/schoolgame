// people.js - part of the school game (index.html lists every file).
//  What everyone shares: how they look, and walking along a path. (Methods of
//  the school scene.)
//
//  A person is plain data (so it can be saved), plus a picture that's made
//  when it's first shown and never saved.

Object.assign(SchoolScene.prototype, {

  // Give an object everything a walking person needs. who: 'school',
  // 'principal' or 'crew' (see pathfinding.js).
  makeWalker(person, who, speed, look) {
    Object.assign(person, {
      who: who,
      speed: speed,   // tiles per second
      look: look,     // { shirt, skin, hair: colours, big: a grown-up }
      here: false,    // on the map right now
      // The tile they're on. While walking: the tile they're stepping onto.
      tileX: 0,
      tileY: 0,
      // Where they are right now, in pixels.
      x: 0,
      y: 0,
      path: [],       // the tiles still to walk
      stuck: false,   // their way was closed off (whoever steers them clears it)
    });
    return this.hidePictures(person);
  },

  // The picture and the sign don't belong in a save: hide them from JSON.
  hidePictures(person) {
    for (const key of ['picture', 'sign']) {
      Object.defineProperty(person, key, { value: null, writable: true, enumerable: false, configurable: true });
    }
    return person;
  },

  randomLook(shirt, big) {
    return { shirt: shirt, skin: pick(SKIN_COLORS), hair: pick(HAIR_COLORS), big: big };
  },

  // Put someone on the map, or take them off it.
  putOn(person, x, y) {
    person.here = true;
    person.tileX = x;
    person.tileY = y;
    person.x = this.tileCenter(x);
    person.y = this.tileCenter(y);
    person.path = [];
    person.stuck = false;
  },
  takeOff(person) {
    person.here = false;
    person.path = [];
    if (person.picture) {
      person.picture.setVisible(false);
    }
  },
  // Gone for good.
  dropPicture(person) {
    if (person.picture) {
      person.picture.destroy();
      person.picture = null;
    }
  },

  // ----- PICTURES -----

  // Seen from above: shoulders, then the head, with hair on top. Drawn once
  // for each look, then shown as often as needed.
  lookTexture(look) {
    const key = ['person', look.shirt, look.skin, look.hair, look.hat || 0].join('-');
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false);
      const S = 3;   // drawn finer than it's shown
      const at = 16 * S;
      g.fillStyle(0x2e222f, 0.3).fillEllipse(at, at + 3 * S, 23 * S, 15 * S);   // shadow
      g.fillStyle(look.shirt).fillEllipse(at, at, 21 * S, 13 * S);
      g.fillStyle(look.skin).fillCircle(at, at, 6.5 * S);
      g.fillStyle(look.hair).fillEllipse(at, at + 1.5 * S, 12 * S, 9 * S);
      if (look.hat) {
        g.fillStyle(look.hat).fillCircle(at, at, 6.5 * S);   // a hard hat
        g.fillStyle(0xffffff, 0.5).fillRect(at - S, at - 6 * S, 2 * S, 12 * S);
      }
      g.generateTexture(key, 32 * S, 32 * S);
      g.destroy();
    }
    return key;
  },

  pictureOf(person) {
    if (!person.picture) {
      const body = this.add.image(0, 0, this.lookTexture(person.look)).setScale((person.look.big ? 1.25 : 1) / 3);
      person.picture = this.add.container(0, 0, [body]).setDepth(5);
    }
    return person.picture;
  },

  // Every frame: everyone's picture where they are.
  showPeople() {
    for (const p of this.everyone()) {
      if (!p.here) {
        if (p.picture) {
          p.picture.setVisible(false);
        }
        continue;
      }
      const picture = this.pictureOf(p);
      // Sitting: a little lower on the tile, on the chair.
      const seated = p.path.length === 0 && this.buildings[this.tileIndex(p.tileX, p.tileY)];
      picture.setVisible(true).setPosition(p.x, p.y + (seated && !BUILDINGS[seated].walk ? 7 : 0));
      if (this.showSign) {
        this.showSign(p);
      }
    }
  },

  // Everyone who could be on the map.
  everyone() {
    return [this.principal, ...(this.students || []), ...(this.staff || []), ...(this.crew || [])];
  },
  peopleHere() {
    return this.everyone().filter((p) => p.here);
  },

  // Is someone on this tile, or stepping onto or off it?
  // (notCrew: crews don't count.)
  isSomeoneAt(x, y, notCrew) {
    return this.peopleHere().some((p) => !(notCrew && p.isCrew) && ((p.tileX === x && p.tileY === y) ||
      (Math.floor(p.x / TILE_SIZE) === x && Math.floor(p.y / TILE_SIZE) === y)));
  },

  // ----- WALKING -----

  // Count the people on every tile: a full hallway slows everyone down.
  countCrowd() {
    this.crowd = this.crowd || new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
    this.crowd.fill(0);
    for (const p of this.students) {
      if (p.here && p.path.length > 0) {
        this.crowd[this.tileIndex(p.tileX, p.tileY)]++;
      }
    }
  },

  // Standing still in the middle of their tile?
  hasArrived(p) {
    return p.path.length === 0 && p.x === this.tileCenter(p.tileX) && p.y === this.tileCenter(p.tileY);
  },
  isOn(p, i) {
    return this.tileIndex(p.tileX, p.tileY) === i;
  },

  // Walk on along the path for "ms" of game time.
  walk(p, ms) {
    const crowd = this.crowd ? this.crowd[this.tileIndex(p.tileX, p.tileY)] : 0;
    const slow = p.who === 'school' && crowd > CROWD.free ? Math.max(CROWD.slowest, CROWD.free / crowd) : 1;
    let distance = p.speed * slow * TILE_SIZE * ms / 1000;   // pixels to go this frame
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
    if (!this.canStep(p.tileX, p.tileY, next.x, next.y, p.path.length === 1, p.who)) {
      const goal = p.path[p.path.length - 1];
      p.path = this.findPath(p.tileX, p.tileY, goal.x, goal.y, p.who) || [];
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
