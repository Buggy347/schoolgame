// example-school.js - part of the school game (index.html lists every file).
//  "Build an example school" in the dev tools: a small, sensible first school,
//  built with the same tools the player uses. (Methods of the school scene.)

Object.assign(SchoolScene.prototype, {

  // Only on an empty lot, while planning. Returns false if something's there.
  buildExample() {
    if (this.phase !== 'planning' || this.floors.some((f) => f)) {
      return false;
    }
    this.rememberStep(this.schoolStep());   // (one step to undo)
    this.forgetEmptyWings();
    this.historyOff = true;
    const use = (tool, x0, y0, x1 = x0, y1 = y0) => this.useTool(this.toolChanges(tool, this.boxTiles(x0, y0, x1, y1)));
    const room = (x, y, kind) => {
      this.setRoomUse(this.roomAt(x, y), kind);
      this.placeChanges(this.furnishChanges(this.roomAt(x, y), kind), {});
    };
    this.sendPrincipal(PRINCIPAL_START.x, PRINCIPAL_START.y);
    // Four classrooms and the nurse above a hallway, the rest below it. Some
    // rooms lie behind another: the mechanical room behind the custodian's,
    // the principal's office behind the main office, and the staff restroom
    // behind the staff room.
    use('wing', 23, 28, 58, 46);
    use('wall', 24, 35, 57, 35);
    use('wall', 24, 39, 57, 39);
    [31, 39, 47, 55].forEach((x) => use('wall', x, 29, x, 34));
    [27, 30, 38, 41, 46, 49, 52].forEach((x) => use('wall', x, 40, x, 45));
    [[24, 26], [42, 45], [53, 57]].forEach(([x0, x1]) => use('wall', x0, 43, x1, 43));
    use('remove', 39, 39, 40, 39);
    [[39, 46], [40, 46], [23, 37], [58, 37]].forEach(([x, y]) => use('door', x, y));   // the outside doors
    [27, 35, 43, 51, 56].forEach((x) => use('door', x, 35));
    [25, 34, 43, 47, 50, 55].forEach((x) => use('door', x, 39));
    [[25, 43], [30, 41], [44, 43], [56, 43]].forEach(([x, y]) => use('door', x, y));
    [26, 29, 34, 37, 42, 45, 50, 53, 57].forEach((x) => use('window', x, 28));
    [33, 36, 43, 45, 55].forEach((x) => use('window', x, 46));
    [27, 35, 43, 51].forEach((x) => room(x, 31, 'classroom'));
    [['nurse', 56, 31], ['custodian', 25, 41], ['mechanical', 25, 45], ['kitchen', 28, 42], ['cafeteria', 34, 42], ['mainoffice', 43, 41], ['office', 44, 45],
      ['boys', 47, 42], ['girls', 50, 42], ['staffroom', 55, 41], ['staffrestroom', 55, 45]].forEach(([kind, x, y]) => room(x, y, kind));
    use('tiles', 56, 29, 57, 34);
    use('tiles', 47, 40, 48, 45);
    use('tiles', 50, 40, 51, 45);
    use('tiles', 53, 44, 57, 45);
    use('carpet', 42, 40, 45, 42);
    use('carpet', 42, 44, 45, 45);
    use('carpet', 53, 40, 57, 42);
    [[31, 36, 32, 36], [39, 36, 40, 36], [47, 36, 48, 36]].forEach((box) => use('locker', ...box));
    [[25, 36], [37, 38], [45, 36], [53, 38], [39, 44]].forEach(([x, y]) => use('bin', x, y));
    this.historyOff = false;
    return true;
  },
});
