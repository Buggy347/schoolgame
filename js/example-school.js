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
    // Above the hallway: four classrooms and the custodian. Below it, two arms with
    // the school path between them, where the front doors are.
    use('wing', 23, 28, 58, 46);
    use('wing', 23, 47, 38, 52);
    use('wing', 41, 47, 58, 50);
    use('remove', 24, 46, 37, 46);
    use('remove', 42, 46, 57, 46);
    use('wall', 24, 35, 57, 35);
    use('wall', 24, 39, 57, 39);
    [31, 39, 47, 55].forEach((x) => use('wall', x, 29, x, 34));
    use('remove', 39, 39, 40, 39);
    [38, 41].forEach((x) => use('wall', x, 40, x, 45));
    // The left arm: the mechanical room, the staff room and the nurse, and behind them
    // the kitchen and the cafeteria.
    [27, 33].forEach((x) => use('wall', x, 40, x, 43));
    use('wall', 24, 44, 37, 44);
    use('wall', 28, 45, 28, 51);
    // The right arm: the main office and the restrooms. Behind them the Secure
    // Entrance, with the principal's office and the conference room joined to it.
    [46, 50, 54].forEach((x) => use('wall', x, 40, x, 44));
    use('wall', 42, 45, 57, 45);
    [46, 51].forEach((x) => use('wall', x, 46, x, 49));
    // Doors: to the outside, on the hallway, and between rooms.
    [[39, 46], [40, 46], [23, 37], [58, 37], [41, 48]].forEach(([x, y]) => use('door', x, y));
    [27, 35, 43, 51, 56].forEach((x) => use('door', x, 35));
    [25, 30, 35, 44, 48, 52, 56].forEach((x) => use('door', x, 39));
    [[38, 45], [28, 48], [44, 45], [46, 48], [51, 48]].forEach(([x, y]) => use('door', x, y));
    [26, 29, 34, 37, 42, 45, 50, 53, 57].forEach((x) => use('window', x, 28));
    [26, 31, 34, 36].forEach((x) => use('window', x, 52));
    [44, 48, 49, 54, 55].forEach((x) => use('window', x, 50));
    // What every room is for, with its furniture.
    [27, 35, 43, 51].forEach((x) => room(x, 31, 'classroom'));
    [['custodian', 56, 31], ['mechanical', 25, 41], ['staffroom', 30, 41], ['nurse', 35, 41], ['kitchen', 25, 47], ['cafeteria', 32, 48],
      ['mainoffice', 43, 42], ['boys', 48, 42], ['girls', 52, 42], ['staffrestroom', 56, 42], ['secure', 43, 48], ['office', 48, 48], ['conference', 54, 48]].forEach(([kind, x, y]) => room(x, y, kind));
    [[34, 40, 37, 43], [47, 40, 49, 44], [51, 40, 53, 44], [55, 40, 57, 44], [42, 46, 45, 49]].forEach((box) => use('tiles', ...box));
    [[28, 40, 32, 43], [42, 40, 45, 44], [47, 46, 50, 49], [52, 46, 57, 49]].forEach((box) => use('carpet', ...box));
    [[31, 36, 34, 36], [39, 36, 42, 36], [47, 36, 50, 36]].forEach((box) => use('locker', ...box));
    [[25, 36], [37, 38], [45, 36], [53, 38], [39, 44]].forEach(([x, y]) => use('bin', x, y));
    this.historyOff = false;
    return true;
  },
});
