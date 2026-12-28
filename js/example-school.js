// example-school.js - part of the school game (index.html lists every file).
//  "Build an example" in the checklist: a small, sensible first school, built
//  with the same tools the player uses. (Methods of the school scene.)

Object.assign(SchoolScene.prototype, {

  // Only on an empty lot, while planning. Returns false if something's there.
  buildExample() {
    if (this.phase !== 'planning' || this.ownWings().length > 0) {
      return false;
    }
    const use = (tool, x0, y0, x1 = x0, y1 = y0) => this.useTool(this.toolChanges(tool, this.boxTiles(x0, y0, x1, y1)));
    const room = (x, y, kind) => {
      this.setRoomUse(this.roomAt(x, y), kind);
      this.placeChanges(this.furnishChanges(this.roomAt(x, y), kind), {});
    };
    this.sendPrincipal(PRINCIPAL_START.x, PRINCIPAL_START.y);
    // Four classrooms above a hallway, the rest below it.
    use('wing', 23, 28, 55, 45);
    use('wall', 24, 35, 54, 35);
    use('wall', 24, 39, 54, 39);
    [31, 39, 47].forEach((x) => use('wall', x, 29, x, 34));
    [27, 35, 43, 51].forEach((x) => use('door', x, 35));
    [38, 41, 47, 51].forEach((x) => use('wall', x, 40, x, 44));
    use('remove', 39, 39, 40, 39);
    use('door', 39, 45, 40, 45);
    [28, 34, 44, 49, 53].forEach((x) => use('door', x, 39));
    [26, 29, 34, 37, 42, 45, 50, 53].forEach((x) => use('window', x, 28));
    [27, 35, 43, 51].forEach((x) => room(x, 31, 'classroom'));
    room(30, 42, 'cafeteria');
    room(44, 42, 'toilets');
    room(49, 42, 'office');
    room(53, 42, 'staffroom');
    return true;
  },
});
