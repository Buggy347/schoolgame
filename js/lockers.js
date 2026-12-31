// lockers.js - part of the school game (index.html lists every file).
//  Lockers: every student wants one of their own. One tile holds a few
//  ("holds" in data/buildings.js). Who came to the school first has one first;
//  the others complain (LOCKERS). (Methods of the school scene.)

Object.assign(SchoolScene.prototype, {

  startLockers() {
    this.lockersFor = null;   // counted again when the map changes
  },
  // How many students can have one.
  lockerSpace() {
    if (!this.lockersFor || this.lockersFor.version !== this.mapVersion) {
      this.lockersFor = { version: this.mapVersion, space: this.buildings.reduce((sum, b) => sum + (b ? BUILDINGS[b].holds || 0 : 0), 0) };
    }
    return this.lockersFor.space;
  },
  hasLocker(s) {
    return this.students.indexOf(s) < this.lockerSpace();
  },
  studentsWithoutLocker() {
    return Math.max(0, this.students.length - this.lockerSpace());
  },
  lockerText() {
    const students = this.phase === 'planning' ? START_STUDENTS : this.students.length;
    return 'Lockers: enough for ' + this.lockerSpace() + ' of ' + students + ' students. Each piece holds ' + BUILDINGS.locker.holds + '. Students without one complain.';
  },
});

NEW_GAME_STEPS.push('startLockers');
