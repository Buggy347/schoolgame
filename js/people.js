// people.js - part of the school game (index.html lists every file).
//  What everyone shares: how they look, and walking along a path. (Methods of
//  the school scene.)
//
//  A person is plain data (so it can be saved), plus a picture that's made
//  when it's first shown and never saved.

const FACE_DOWN = ['sofa', 'chair', 'stall', 'counter'];   // furniture where people look down (south)
const TURN_SHARE = 0.3;   // how much of a turn is made in one frame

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

  // The picture, the sign and which way they look don't belong in a save: hide them from JSON.
  hidePictures(person) {
    for (const key of ['picture', 'sign', 'figure', 'facing']) {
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
      person.figure = null;
    }
  },

  // ----- PICTURES -----

  // Seen from above, looking up (north): shoulders, then the head, with hair
  // on the back of it. Drawn once for each look, then shown as often as needed.
  lookTexture(look) {
    const key = ['person', look.shirt, look.skin, look.hair, look.hat || 0].join('-');
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false);
      const S = 3;   // drawn finer than it's shown
      const at = 16 * S;
      g.fillStyle(0x2e222f, 0.28).fillEllipse(at, at, 25 * S, 17 * S);   // shadow (all around, because they turn)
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
      person.figure = body;   // (only this turns: names and signs stay upright)
      body.rotation = person.facing || 0;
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
      // Sitting: on the chair, which is lower on the tile. On a bench: close to the table.
      const kind = p.path.length === 0 && this.buildings[this.tileIndex(p.tileX, p.tileY)];
      const seated = kind && !BUILDINGS[kind].walk ? kind : null;
      const turn = seated ? this.turns[this.tileIndex(p.tileX, p.tileY)] : 0;   // (the furniture's own directions)
      const below = this.turnStep(0, 1, turn);
      const tableBelow = seated === 'bench' && this.buildingAt(p.tileX + below.dx, p.tileY + below.dy) === 'cafetable';
      const down = !seated ? 0 : seated === 'bench' ? (tableBelow ? 5 : -6) : 7;
      picture.setVisible(true).setPosition(p.x + below.dx * down, p.y + below.dy * down);
      this.turnPerson(p, seated, tableBelow, turn);
      if (this.showSign) {
        this.showSign(p);
      }
    }
  },

  // Turn someone the way they walk, or toward what they sit at. The angle:
  // 0 is up, a quarter turn is right.
  turnPerson(p, seated, tableBelow, turn) {
    const dx = this.tileCenter(p.tileX) - p.x;
    const dy = this.tileCenter(p.tileY) - p.y;
    if (dx || dy) {
      p.facing = Math.atan2(dy, dx) + Math.PI / 2;
    } else if (seated) {
      p.facing = (seated === 'bench' ? (tableBelow ? Math.PI : 0) : FACE_DOWN.includes(seated) ? Math.PI : 0) + turn * Math.PI / 2;
    }
    // (Smoothly: never more than a part of the way in one frame.)
    const left = Phaser.Math.Angle.Wrap((p.facing || 0) - p.figure.rotation);
    p.figure.rotation = Math.abs(left) < 0.05 ? p.facing || 0 : p.figure.rotation + left * TURN_SHARE;
  },

  // Everyone who could be on the map.
  everyone() {
    return [this.principal, ...(this.students || []), ...(this.staff || []), ...(this.subs || []), ...(this.visitors || []), ...(this.crew || [])];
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
