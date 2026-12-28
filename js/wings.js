// wings.js - part of the school game (index.html lists every file).
//  Wings: each part of the building remembers the year it was built, and its
//  roof, heating, pipes and wiring. (Methods of the school scene.)

Object.assign(SchoolScene.prototype, {

  startWings() {
    this.wings = {};        // id -> { id, name, kind: 'new' | 'old' | 'portable', built (year), owned }
    this.nextWingId = 1;
  },

  // Changes may bring slabs of a wing that doesn't exist yet: make it.
  makeWings(changes) {
    for (const [, c] of changes) {
      if (c.floor > 0 && !this.wings[c.floor]) {
        this.addWing(c.floor, c.wingKind || 'new');
      }
    }
  },

  addWing(id, kind) {
    const letter = String.fromCharCode(65 + (Object.values(this.wings).filter((w) => w.kind === 'new').length % 26));
    const portables = Object.values(this.wings).filter((w) => w.kind === 'portable').length;
    this.wings[id] = {
      id: id,
      kind: kind,
      name: kind === 'portable' ? 'Portable ' + (portables + 1) : kind === 'old' ? 'The old building' : 'Wing ' + letter,
      built: this.year,
      owned: true,
    };
    this.nextWingId = Math.max(this.nextWingId, id + 1);
    return this.wings[id];
  },
});

SAVED.push('wings', 'nextWingId');
