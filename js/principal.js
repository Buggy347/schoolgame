// principal.js - part of the school game (index.html lists every file).
//  The principal: the only person the player moves (right-click). (Methods of
//  the school scene.)

Object.assign(SchoolScene.prototype, {

  makePrincipal() {
    this.principal = this.makePerson(PRINCIPAL_START.x, PRINCIPAL_START.y,
      { shirt: 0x3e3546, skin: 0xfdcbb0, hair: 0x9babb2, speed: WALK_SPEED.principal, big: true });
    // A gold ring and a name, so the principal is easy to find.
    const ring = this.add.circle(0, 0, 17).setStrokeStyle(2, THEME.color.windowEdge);
    const name = uiText(this, 0, 18, 'Principal', 'small', { color: THEME.color.text, stroke: '#2e222f', strokeThickness: 3 })
      .setOrigin(0.5, 0);
    this.principal.picture.addAt(ring, 0).add(name).setDepth(6);   // on top of the students
    this.principalLine = this.add.graphics().setDepth(4);          // the way they're going
  },

  // Send the principal to a tile. If it's a wall or a desk: next to it.
  sendPrincipal(x, y) {
    const p = this.principal;
    const goals = this.isWalkable(x, y) ? [{ x: x, y: y }]
      : STEPS.map((d) => ({ x: x + d.dx, y: y + d.dy })).filter((t) => this.isWalkable(t.x, t.y));
    const path = this.findPathToAny(p.tileX, p.tileY, goals);
    if (path) {
      p.path = path;
    } else {
      this.scene.get('UI').showNote('The principal can\'t get there');
    }
  },

  updatePrincipal(ms) {
    const p = this.principal;
    const goal = p.path[p.path.length - 1];
    if (goal && !this.isWalkable(goal.x, goal.y)) {
      p.path = [];
      this.sendPrincipal(goal.x, goal.y);   // something was built there: stop next to it
    }
    this.walk(p, ms);
    if (p.stuck) {
      p.stuck = false;
      this.scene.get('UI').showNote('The principal\'s way is blocked');
    }
    p.picture.setPosition(p.x, p.y);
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
