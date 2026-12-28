// build.js - part of the school game (index.html lists every file).
//  Building: the picked tool (TOOLS in data/buildings.js), dragging a line or
//  a box, and placing or removing things. It works while paused too. (Methods
//  of the school scene.)

const PREVIEW_COLORS = { good: 0x8fd3ff, bad: 0xe83b3b };

Object.assign(SchoolScene.prototype, {

  setupBuilding() {
    this.tool = null;   // the picked tool: a key of TOOLS, or null
    this.drag = null;   // the tile a drag started on: { x, y }, or null
    this.buildPreview = this.add.graphics().setDepth(7);
  },

  // Pick a tool, or put it away (null). Picking the same one again does too.
  setTool(tool) {
    this.tool = tool === this.tool ? null : tool;
    this.drag = null;
  },

  // Every frame, with a tool picked: show what it would do, and do it once
  // the mouse button is let go (wherever the mouse is by then).
  updateBuilding() {
    this.buildPreview.clear();
    if (!this.tool) {
      return;
    }
    const pointer = this.input.activePointer;
    const tiles = this.toolTiles(this.tileUnderPointer(pointer));
    if (this.drag && !pointer.leftButtonDown()) {
      this.drag = null;
      this.useTool(tiles);
      return;
    }
    const removing = !TOOLS[this.tool].build;
    for (const t of tiles) {
      const good = this.canUseTool(t.x, t.y);
      const color = good && !removing ? PREVIEW_COLORS.good : PREVIEW_COLORS.bad;
      this.buildPreview.fillStyle(color, good ? 0.5 : 0.2)
        .fillRect(t.x * TILE_SIZE + 1, t.y * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    }
  },

  // The tiles the tool covers, from where the drag started to "end" (only
  // "end" while nothing is dragged).
  toolTiles(end) {
    const start = this.drag || end;
    let toX = end.x;
    let toY = end.y;
    if (TOOLS[this.tool].shape === 'line') {
      // Straight across or straight down, whichever the mouse moved further.
      if (Math.abs(end.x - start.x) >= Math.abs(end.y - start.y)) {
        toY = start.y;
      } else {
        toX = start.x;
      }
    }
    const tiles = [];
    for (let y = Math.min(start.y, toY); y <= Math.max(start.y, toY); y++) {
      for (let x = Math.min(start.x, toX); x <= Math.max(start.x, toX); x++) {
        tiles.push({ x: x, y: y });
      }
    }
    return tiles;
  },

  // Would the picked tool change this tile?
  canUseTool(x, y) {
    const now = this.buildingAt(x, y);
    const kind = TOOLS[this.tool].build;
    if (!kind) {
      return now !== null;   // removing: there must be something
    }
    if (this.isSchoolPath(x, y)) {
      return false;
    }
    if (now !== null && !(BUILDINGS[kind].replaces || []).includes(now)) {
      return false;
    }
    // Not on top of someone, unless they can walk through it.
    return BUILDINGS[kind].walk || !this.isSomeoneAt(x, y);
  },

  // Place (or remove) on every one of these tiles where it's possible.
  useTool(tiles) {
    const kind = TOOLS[this.tool].build || null;
    const changing = tiles.filter((t) => this.canUseTool(t.x, t.y));
    if (changing.length === 0) {
      return;
    }
    for (const t of changing) {
      this.buildings[this.tileIndex(t.x, t.y)] = kind;
    }
    this.mapVersion++;
    this.drawMap();
    playSound(this, 'click');
  },
});
