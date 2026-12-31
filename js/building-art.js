// building-art.js - part of the school game (index.html lists every file).
//  How each building looks: a function that draws it with the pen "g", with
//  the tile's top-left corner at (x, y). "near(dx, dy)" tells what stands on a
//  neighbouring tile. (The colours are from the Resurrect 64 palette.)

// A box: r(g, color, x, y, width, height).
const artBox = (g, color, x, y, w, h) => g.fillStyle(color).fillRect(x, y, w, h);
// A chair for someone sitting on the lower half of the tile.
const artChair = (g, x, y) => artBox(g, 0x484a77, x + 9, y + 18, 14, 12);

// Draw a building, turned: "turn" quarter turns to the right.
function drawBuilding(g, kind, x, y, near, turn = 0) {
  if (!turn) {
    BUILDING_ART[kind](g, x, y, near);
    return;
  }
  const half = TILE_SIZE / 2;
  g.save();
  g.translateCanvas(x + half, y + half);
  g.rotateCanvas(turn * Math.PI / 2);
  g.translateCanvas(-half, -half);
  // (Its neighbours, seen from the building itself.)
  BUILDING_ART[kind](g, 0, 0, (dx, dy) => {
    for (let n = 0; n < turn; n++) {
      [dx, dy] = [-dy, dx];
    }
    return near(dx, dy);
  });
  g.restore();
}

const BUILDING_ART = {
  // A wall: light on top, with a dark edge on the sides where the wall ends.
  wall(g, x, y, near, top = 0xc7dcd0, edge = 0x625565) {
    const joins = (dx, dy) => near(dx, dy) !== null && near(dx, dy) !== undefined && BUILDINGS[near(dx, dy)].wall === true;
    const T = TILE_SIZE;
    artBox(g, top, x, y, T, T);
    if (!joins(0, -1)) artBox(g, edge, x, y, T, 3);
    if (!joins(0, 1)) artBox(g, edge, x, y + T - 3, T, 3);
    if (!joins(-1, 0)) artBox(g, edge, x, y, 3, T);
    if (!joins(1, 0)) artBox(g, edge, x + T - 3, y, 3, T);
  },
  // Does the wall here run up and down?
  upright(near) {
    const isWall = (k) => k !== null && k !== undefined && BUILDINGS[k].wall === true;
    return (isWall(near(0, -1)) || isWall(near(0, 1))) && !(isWall(near(-1, 0)) || isWall(near(1, 0)));
  },
  window(g, x, y, near) {
    BUILDING_ART.wall(g, x, y, near);
    if (BUILDING_ART.upright(near)) {
      artBox(g, 0x4d65b4, x + 9, y + 3, 14, 26);
      artBox(g, 0x8fd3ff, x + 11, y + 5, 10, 22);
    } else {
      artBox(g, 0x4d65b4, x + 3, y + 9, 26, 14);
      artBox(g, 0x8fd3ff, x + 5, y + 11, 22, 10);
    }
  },
  // A door: a wooden panel across the opening. It turns to follow the walls.
  door(g, x, y, near) {
    const T = TILE_SIZE;
    artBox(g, 0xab947a, x, y, T, T);
    if (BUILDING_ART.upright(near)) {
      artBox(g, 0x9e4539, x + 11, y, 10, T);
      artBox(g, 0xf9c22b, x + 14, y + T - 9, 4, 4);   // the handle
    } else {
      artBox(g, 0x9e4539, x, y + 11, T, 10);
      artBox(g, 0xf9c22b, x + T - 9, y + 14, 4, 4);
    }
  },
  // Plastic sheets in a frame, with a warning stripe.
  tempwall(g, x, y) {
    artBox(g, 0xc7dcd0, x + 1, y + 1, 30, 30);
    for (let k = 0; k < 4; k++) {
      artBox(g, k % 2 ? 0x2e222f : 0xf79617, x + 1, y + 1 + k * 8, 30, 6);
    }
  },
  // Wire between posts, with an orange stripe: outside, around a building site.
  fence(g, x, y, near) {
    const joins = (dx, dy) => near(dx, dy) === 'fence';
    const upright = (joins(0, -1) || joins(0, 1)) && !(joins(-1, 0) || joins(1, 0));
    const box = (color, a, b, w, h) => (upright ? artBox(g, color, x + b, y + a, h, w) : artBox(g, color, x + a, y + b, w, h));
    box(0x9babb2, 0, 11, 32, 2);
    box(0xf79617, 0, 14, 32, 5);
    box(0xffffff, 6, 14, 6, 5);
    box(0xffffff, 20, 14, 6, 5);
    box(0x9babb2, 0, 20, 32, 2);
    box(0x3e3546, 0, 9, 3, 15);
    box(0x3e3546, 29, 9, 3, 15);
  },
  // Black bars between posts. It goes on into a gate.
  metalfence(g, x, y, near) {
    const joins = (dx, dy) => ['metalfence', 'gate'].includes(near(dx, dy));
    const sides = [[0, -1, 14, 0, 4, 16], [0, 1, 14, 16, 4, 16], [-1, 0, 0, 14, 16, 4], [1, 0, 16, 14, 16, 4]].filter(([dx, dy]) => joins(dx, dy));
    // (On its own: from left to right.)
    for (const [dx, dy, a, b, w, h] of sides.length > 0 ? sides : [[-1, 0, 0, 14, 16, 4], [1, 0, 16, 14, 16, 4]]) {
      artBox(g, 0x2e222f, x + a, y + b, w, h);
      for (let k = 2; k < 16; k += 5) {
        artBox(g, 0x625565, x + (dx ? a + k : a - 3), y + (dx ? b - 3 : b + k), dx ? 2 : 10, dx ? 10 : 2);
      }
    }
    artBox(g, 0x2e222f, x + 11, y + 11, 10, 10);
    artBox(g, 0x7f708a, x + 13, y + 13, 6, 6);
  },
  // Two posts, with the gate open between them.
  gate(g, x, y, near) {
    const joins = (dx, dy) => ['metalfence', 'gate'].includes(near(dx, dy));
    const upright = (joins(0, -1) || joins(0, 1)) && !(joins(-1, 0) || joins(1, 0));
    const box = (color, a, b, w, h) => (upright ? artBox(g, color, x + b, y + a, h, w) : artBox(g, color, x + a, y + b, w, h));
    box(0x2e222f, 0, 10, 7, 12);
    box(0x2e222f, 25, 10, 7, 12);
    box(0xf9c22b, 2, 12, 3, 8);
    box(0xf9c22b, 27, 12, 3, 8);
    box(0x7f708a, 3, 0, 3, 11);    // its two halves, open
    box(0x7f708a, 26, 0, 3, 11);
  },
  desk(g, x, y) {
    artChair(g, x, y);
    artBox(g, 0x9e4539, x + 3, y + 3, 26, 13);
    artBox(g, 0xe6904e, x + 3, y + 3, 26, 11);
    artBox(g, 0xffffff, x + 12, y + 5, 8, 7);        // a sheet of paper
  },
  labbench(g, x, y) {
    artChair(g, x, y);
    artBox(g, 0x2e222f, x + 1, y + 2, 30, 15);
    artBox(g, 0x625565, x + 1, y + 2, 30, 12);
    artBox(g, 0x30e1b9, x + 6, y + 4, 5, 8);         // a flask
    artBox(g, 0xa884f3, x + 20, y + 5, 5, 6);
  },
  easel(g, x, y) {
    artBox(g, 0x9e4539, x + 6, y + 2, 20, 16);
    artBox(g, 0xffffff, x + 8, y + 3, 16, 12);
    artBox(g, 0xe83b3b, x + 10, y + 5, 5, 4);
    artBox(g, 0x4d9be6, x + 16, y + 8, 6, 5);
    artChair(g, x, y);
  },
  computer(g, x, y) {
    artChair(g, x, y);
    artBox(g, 0x7f708a, x + 2, y + 3, 28, 13);
    artBox(g, 0x2e222f, x + 9, y + 2, 14, 9);
    artBox(g, 0x4d9be6, x + 10, y + 3, 12, 7);
  },
  workbench(g, x, y) {
    artChair(g, x, y);
    artBox(g, 0x6e2727, x + 1, y + 2, 30, 15);
    artBox(g, 0xab947a, x + 1, y + 2, 30, 12);
    artBox(g, 0x9babb2, x + 5, y + 6, 10, 4);        // a saw
    artBox(g, 0xe83b3b, x + 21, y + 4, 5, 8);        // a vise
  },
  instrument(g, x, y) {
    artChair(g, x, y);
    artBox(g, 0x2e222f, x + 8, y + 3, 16, 3);        // a music stand
    artBox(g, 0xffffff, x + 9, y + 5, 14, 8);
    artBox(g, 0xf9c22b, x + 13, y + 14, 6, 4);
  },
  table(g, x, y) {
    artChair(g, x, y);
    artBox(g, 0x165a4c, x, y + 3, 32, 13);
    artBox(g, 0x239063, x, y + 3, 32, 11);
  },
  // A bench, on the side of its table.
  bench(g, x, y, near) {
    const below = near(0, 1) === 'cafetable';
    const top = below ? y + 16 : y + 4;
    artBox(g, 0x3e3546, x, top, 32, 12);
    artBox(g, 0x4d65b4, x, top, 32, 9);
    artBox(g, 0x484a77, x + 31, top, 1, 9);
  },
  // One long table: its ends are where it stops.
  cafetable(g, x, y, near) {
    const left = near(-1, 0) === 'cafetable' ? 0 : 3;
    const right = near(1, 0) === 'cafetable' ? 0 : 3;
    artBox(g, 0x165a4c, x + left, y + 1, 32 - left - right, 30);
    artBox(g, 0x239063, x + left, y + 1, 32 - left - right, 27);
    artBox(g, 0x91db69, x + left, y + 14, 32 - left - right, 1);
  },
  stove(g, x, y) {
    artBox(g, 0x625565, x + 1, y + 1, 30, 28);
    artBox(g, 0xc7dcd0, x + 1, y + 1, 30, 23);
    [[9, 7], [23, 7], [9, 18], [23, 18]].forEach(([a, b], n) => {
      g.fillStyle(0x2e222f).fillCircle(x + a, y + b, 5);
      g.fillStyle(n === 1 ? 0xe83b3b : 0x625565).fillCircle(x + a, y + b, 3);
    });
  },
  fridge(g, x, y) {
    artBox(g, 0x7f708a, x + 2, y + 1, 28, 29);
    artBox(g, 0xffffff, x + 2, y + 1, 28, 25);
    artBox(g, 0x9babb2, x + 15, y + 1, 2, 25);       // two doors
    artBox(g, 0x625565, x + 11, y + 20, 2, 5);
    artBox(g, 0x625565, x + 19, y + 20, 2, 5);
  },
  teacherdesk(g, x, y) {
    artBox(g, 0x45293f, x + 9, y + 18, 14, 12);
    artBox(g, 0x6e2727, x + 1, y + 1, 30, 17);
    artBox(g, 0xcd683d, x + 1, y + 1, 30, 14);
    artBox(g, 0x2e222f, x + 5, y + 4, 9, 7);
    artBox(g, 0x1ebc73, x + 21, y + 4, 5, 5);
  },
  // A whiteboard on the wall: two tiles, "board" and "boardend". (One from an
  // old save is a "board" alone.)
  board(g, x, y, near) {
    const long = near(1, 0) === 'boardend' ? 2 : 0;
    artBox(g, 0x625565, x + 1, y, 30 + long / 2, 11);
    artBox(g, 0xffffff, x + 3, y + 1, 26 + long * 1.5, 8);
    artBox(g, 0x4d9be6, x + 6, y + 3, 16, 2);
    artBox(g, 0xe83b3b, x + 6, y + 6, 9, 1);
  },
  boardend(g, x, y) {
    artBox(g, 0x625565, x, y, 31, 11);
    artBox(g, 0xffffff, x, y + 1, 29, 8);
    artBox(g, 0x1ebc73, x + 4, y + 3, 12, 2);
    artBox(g, 0x2e222f, x + 19, y + 9, 7, 2);        // a marker on the ledge
  },
  // A board on legs.
  teachereasel(g, x, y) {
    artBox(g, 0x9e4539, x + 5, y + 4, 3, 24);
    artBox(g, 0x9e4539, x + 24, y + 4, 3, 24);
    artBox(g, 0x625565, x + 3, y + 5, 26, 17);
    artBox(g, 0xffffff, x + 5, y + 7, 22, 13);
    artBox(g, 0x4d9be6, x + 8, y + 10, 12, 2);
    artBox(g, 0xe83b3b, x + 8, y + 14, 8, 2);
  },
  counter(g, x, y) {
    artBox(g, 0x625565, x, y + 2, 32, 18);
    artBox(g, 0xc7dcd0, x, y + 2, 32, 14);
    artBox(g, 0xf79617, x + 4, y + 5, 9, 7);
    artBox(g, 0x1ebc73, x + 18, y + 5, 9, 7);
  },
  sofa(g, x, y) {
    artBox(g, 0x165a4c, x + 1, y + 4, 30, 24);
    artBox(g, 0x0eaf9b, x + 5, y + 11, 22, 15);
  },
  chair(g, x, y) {
    artBox(g, 0x2e222f, x + 8, y + 7, 16, 18);
    artBox(g, 0x4d65b4, x + 9, y + 11, 14, 13);
  },
  cot(g, x, y) {
    artBox(g, 0x9babb2, x + 5, y + 1, 22, 30);
    artBox(g, 0xffffff, x + 7, y + 3, 18, 26);
    artBox(g, 0x8fd3ff, x + 7, y + 14, 18, 15);
  },
  stall(g, x, y) {
    artBox(g, 0x625565, x, y, 3, 32);
    artBox(g, 0x625565, x + 29, y, 3, 32);
    artBox(g, 0xffffff, x + 9, y + 3, 14, 8);
    g.fillStyle(0xffffff).fillEllipse(x + 16, y + 18, 14, 16);
    g.fillStyle(0x8fd3ff).fillEllipse(x + 16, y + 18, 8, 10);
  },
  sink(g, x, y) {
    artBox(g, 0x9babb2, x + 3, y + 3, 26, 18);
    artBox(g, 0xffffff, x + 5, y + 5, 22, 14);
    artBox(g, 0x8fd3ff, x + 9, y + 8, 14, 8);
    artBox(g, 0x625565, x + 14, y + 3, 4, 6);
  },
  // Bottles, boxes and paper towels.
  shelf(g, x, y) {
    artBox(g, 0x625565, x + 1, y + 2, 30, 20);
    artBox(g, 0x9babb2, x + 2, y + 3, 28, 17);
    artBox(g, 0xe83b3b, x + 4, y + 6, 4, 11);
    artBox(g, 0x4d9be6, x + 10, y + 6, 4, 11);
    artBox(g, 0xffffff, x + 16, y + 8, 6, 9);
    artBox(g, 0xab947a, x + 23, y + 7, 6, 10);
  },
  // A low sink on the floor, with a mop in a bucket.
  mopsink(g, x, y) {
    artBox(g, 0x7f708a, x + 2, y + 3, 18, 18);
    artBox(g, 0xc7dcd0, x + 4, y + 5, 14, 14);
    artBox(g, 0x625565, x + 10, y + 11, 3, 3);
    g.fillStyle(0xf9c22b).fillCircle(x + 24, y + 22, 6);
    g.fillStyle(0x8fd3ff).fillCircle(x + 24, y + 22, 4);
    artBox(g, 0xab947a, x + 23, y + 4, 2, 18);
  },
  // A big tank with pipes.
  boiler(g, x, y) {
    artBox(g, 0xcd683d, x + 2, y, 4, 32);
    artBox(g, 0x4d9be6, x + 26, y, 4, 32);
    g.fillStyle(0x45293f).fillCircle(x + 16, y + 16, 13);
    g.fillStyle(0x9babb2).fillCircle(x + 16, y + 16, 11);
    g.fillStyle(0xffffff).fillCircle(x + 16, y + 16, 5);
    artBox(g, 0xe83b3b, x + 15, y + 12, 2, 5);
  },
  electric(g, x, y) {
    artBox(g, 0x3e3546, x + 5, y + 2, 22, 22);
    artBox(g, 0x7f708a, x + 7, y + 4, 18, 18);
    g.fillStyle(0xf9c22b).fillTriangle(x + 18, y + 5, x + 11, y + 14, x + 16, y + 14);
    g.fillStyle(0xf9c22b).fillTriangle(x + 14, y + 21, x + 21, y + 12, x + 16, y + 12);
  },
  // Three screens on a wall.
  monitor(g, x, y) {
    artBox(g, 0x2e222f, x + 1, y + 2, 30, 18);
    [0x8fd3ff, 0x91db69, 0x4d9be6].forEach((c, k) => artBox(g, c, x + 3 + k * 9, y + 5, 8, 8));
    artBox(g, 0x625565, x + 3, y + 15, 26, 3);
  },
  bookshelf(g, x, y) {
    artBox(g, 0x6e2727, x + 1, y + 2, 30, 20);
    [0xe83b3b, 0x4d9be6, 0xf9c22b, 0x1ebc73, 0xa884f3, 0xf79617].forEach((c, k) => artBox(g, c, x + 3 + k * 4.4, y + 5, 3.6, 13));
  },
  hoop(g, x, y) {
    artBox(g, 0xffffff, x + 4, y + 4, 24, 5);
    g.lineStyle(3, 0xe83b3b).strokeCircle(x + 16, y + 17, 7);
  },
  // Four lockers: two next to each other, two high. They fill the whole tile.
  locker(g, x, y) {
    artBox(g, 0x323353, x, y, 32, 31);
    for (const [a, b] of [[1, 1], [17, 1], [1, 16], [17, 16]]) {
      artBox(g, 0x4d65b4, x + a, y + b, 14, 14);
      artBox(g, 0x4d9be6, x + a, y + b, 14, 2);
      artBox(g, 0x323353, x + a + 3, y + b + 4, 6, 1);   // the slits
      artBox(g, 0x323353, x + a + 3, y + b + 6, 6, 1);
      artBox(g, 0xc7dcd0, x + a + 11, y + b + 7, 2, 4);  // the handle
    }
  },
  bin(g, x, y) {
    g.fillStyle(0x2e222f, 0.35).fillRect(x + 6, y + 9, 23, 17);
    artBox(g, 0x165a4c, x + 5, y + 7, 22, 17);
    artBox(g, 0x239063, x + 5, y + 7, 22, 14);   // the rim, and a bit of the front below it
    artBox(g, 0x2e222f, x + 8, y + 10, 16, 8);   // (what's in it: see trash.js)
  },
  plant(g, x, y) {
    g.fillStyle(0x9e4539).fillCircle(x + 16, y + 18, 8);
    g.fillStyle(0x239063).fillCircle(x + 11, y + 13, 7).fillCircle(x + 21, y + 13, 7).fillCircle(x + 16, y + 9, 7);
    g.fillStyle(0x91db69).fillCircle(x + 14, y + 11, 3);
  },
};
