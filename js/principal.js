// principal.js - part of the school game (index.html lists every file).
//  The principal: the only person the player moves (right-click). (Methods of
//  the school scene.)

Object.assign(SchoolScene.prototype, {

  makePrincipal() {
    this.principal = this.makeWalker({ isPrincipal: true }, 'principal', WALK_SPEED.principal,
      { shirt: 0x3e3546, skin: 0xfdcbb0, hair: 0x9babb2, big: true });
    this.putOn(this.principal, PRINCIPAL_START.x, PRINCIPAL_START.y);
    this.principal.queue = [];        // issues that wait for the principal (ids), the next one first
    this.principal.ordered = false;   // walking where the player said (autorespond waits)
  },

  // The ring, the name and the line on the map.
  showPrincipal() {
    const p = this.principal;
    if (!p.picture) {
      // A gold ring and a name, so the principal is easy to find.
      const ring = this.add.circle(0, 0, 17).setStrokeStyle(2, THEME.color.windowEdge);
      const name = uiText(this, 0, 18, 'Principal', 'small', { color: THEME.color.text, stroke: '#2e222f', strokeThickness: 3 })
        .setOrigin(0.5, 0);
      this.pictureOf(p).addAt(ring, 0).add(name).setDepth(6);   // on top of the students
    }
    if (!this.principalLine) {
      this.principalLine = this.add.graphics().setDepth(4);     // the way they're going
    }
    this.drawPrincipalLine();
  },

  // Send the principal to a tile. If it's a wall or a desk: next to it.
  // Returns true if there's a way.
  sendPrincipal(x, y, byPlayer) {
    const p = this.principal;
    const goals = this.isWalkable(x, y) ? [{ x: x, y: y }]
      : STEPS.map((d) => ({ x: x + d.dx, y: y + d.dy })).filter((t) => this.isWalkable(t.x, t.y));
    const path = this.findPathToAny(p.tileX, p.tileY, goals, 'principal');
    if (path) {
      p.path = path;
      p.ordered = !!byPlayer;
      p.going = null;   // (the problem they're going to: see respondTo)
      p.greeting = null;   // (the student they're going to greet: see student-menu.js)
      p.leads = null;      // (the visitor they're walking with: see escorts.js)
    } else if (byPlayer) {
      this.note('The principal can\'t get there');
    }
    return !!path;
  },

  updatePrincipal(ms) {
    const p = this.principal;
    const goal = p.path[p.path.length - 1];
    if (goal && !this.isWalkable(goal.x, goal.y)) {
      p.path = [];
      const { going, leads } = p;
      this.sendPrincipal(goal.x, goal.y, p.ordered);   // something was built there: stop next to it
      Object.assign(p, { going: going, leads: leads });
    }
    if (!this.waitsForOther(p)) {
      this.walk(p, ms);
    }
    if (p.stuck) {
      p.stuck = false;
      this.note('The principal\'s way is blocked');
    }
    // Walled in on all sides by a new wall? Step onto the nearest free tile.
    if (p.path.length === 0 && !this.isWalkable(p.tileX, p.tileY)) {
      const free = this.nearestFree(p.tileX, p.tileY);
      this.putOn(p, free.x, free.y);
    }
    if (p.path.length === 0) {
      p.ordered = false;
    }
  },

  // The closest tile to (x, y) that someone can stand on.
  nearestFree(x, y) {
    for (let r = 0; r < MAP_WIDTH; r++) {
      const ring = this.boxTiles(x - r, y - r, x + r, y + r).find((i) => this.isWalkable(this.tileX(i), this.tileY(i)));
      if (ring !== undefined) {
        return { x: this.tileX(ring), y: this.tileY(ring) };
      }
    }
    return { x: x, y: y };
  },

  // The line to where the principal is going, with a ring at the end.
  drawPrincipalLine() {
    const g = this.principalLine;
    const p = this.principal;
    g.clear();
    if (p.path.length === 0) {
      return;
    }
    g.lineStyle(2, THEME.color.windowEdge, 0.6);
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(this.tileCenter(p.tileX), this.tileCenter(p.tileY));
    for (const t of p.path) {
      g.lineTo(this.tileCenter(t.x), this.tileCenter(t.y));
    }
    g.strokePath();
    const last = p.path[p.path.length - 1];
    g.strokeCircle(this.tileCenter(last.x), this.tileCenter(last.y), 9);
  },
});

SAVED.push('principal');
