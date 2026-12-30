// data/buildings.js - part of the school game (index.html lists every file).
//  Everything that can be built, what it costs, and the build tools.

// One entry per building:
//   label:  its name on the button
//   cost:   its price in dollars
//   walk:   can people walk through it?
//   wall:   true: it closes in a room (walls, windows, doors)
//   use:    people can stop ON it, but not walk through it (a desk, a sofa)
//   work:   worker-minutes for a crew to build it
//   heavy:  true: dusty, noisy work, that has to be closed off from students
//   back:   true: it stands with its back to a wall, if there's one
//   fixed:  true: it can't be turned (see build.js)
//   or:     what a room accepts instead of it
//   hidden: true: only comes with something else, so it has no button
//   nice:   makes a room better, up to "niceMax" of them (see roomQuality)
// How each one looks is in BUILDING_ART (building-art.js).
const BUILDINGS = {
  // The structure.
  wall:        { label: 'Wall', cost: 150, walk: false, wall: true, work: 120, heavy: true },
  window:      { label: 'Window', cost: 250, walk: false, wall: true, work: 130, heavy: true, nice: 0.6, niceMax: 4 },
  door:        { label: 'Door', cost: 300, walk: true, wall: true, work: 120, heavy: true },
  tempwall:    { label: 'Temporary wall', cost: 60, walk: false, wall: true, work: 15 },   // inside only
  fence:       { label: 'Construction fence', cost: 40, walk: false, work: 10, fixed: true },           // outside only
  // Places for students to sit or work.
  desk:        { label: 'Student desk', cost: 200, use: true, work: 64 },
  labbench:    { label: 'Lab bench', cost: 600, use: true, work: 112 },
  easel:       { label: 'Art easel', cost: 250, use: true, work: 64 },
  computer:    { label: 'Computer desk', cost: 700, use: true, work: 96 },
  workbench:   { label: 'Workbench', cost: 650, use: true, work: 112 },
  instrument:  { label: 'Music seat', cost: 450, use: true, work: 64 },
  table:       { label: 'Table seat', cost: 150, use: true, work: 64 },
  // A cafeteria table is six of each: a bench, the table, and a bench (LUNCH_TABLE).
  bench:       { label: 'Bench seat', cost: 75, use: true, work: 32 },
  cafetable:   { label: 'Cafeteria table', cost: 100, work: 40 },
  // For the people who work here.
  teacherdesk: { label: 'Staff desk', cost: 400, use: true, work: 80 },
  // A whiteboard hangs on a wall, so people walk past it. It takes two tiles: this and its "end".
  board:       { label: 'Whiteboard', cost: 350, walk: true, work: 80, back: true, or: 'teachereasel' },
  boardend:    { label: 'Whiteboard', cost: 0, walk: true, work: 1, back: true, hidden: true },
  teachereasel: { label: 'Teacher\'s easel', cost: 180, work: 30 },
  counter:     { label: 'Kitchen counter', cost: 1500, use: true, work: 200, back: true },
  sofa:        { label: 'Sofa', cost: 500, use: true, work: 64, back: true },
  chair:       { label: 'Visitor chair', cost: 120, use: true, work: 40, back: true },
  stove:       { label: 'Stove', cost: 2500, work: 200, back: true },
  fridge:      { label: 'Fridge', cost: 1800, work: 100, back: true },
  cot:         { label: 'Nurse\'s cot', cost: 450, use: true, work: 64, back: true },
  // Toilets.
  stall:       { label: 'Toilet stall', cost: 900, use: true, work: 200, back: true },
  sink:        { label: 'Sink', cost: 500, work: 144, back: true },
  // To keep the building going.
  shelf:       { label: 'Supply shelf', cost: 350, work: 64, back: true },
  mopsink:     { label: 'Mop sink', cost: 600, work: 144, back: true },
  boiler:      { label: 'Boiler', cost: 9000, work: 500, back: true },
  electric:    { label: 'Electric panel', cost: 3500, work: 300, back: true },
  monitor:     { label: 'Camera screens', cost: 900, work: 90, back: true },
  // For a better room.
  bookshelf:   { label: 'Bookshelf', cost: 300, work: 64, back: true, nice: 0.4, niceMax: 2 },
  hoop:        { label: 'Basketball hoop', cost: 1200, work: 160, back: true },
  locker:      { label: 'Lockers', cost: 250, work: 64, back: true },
  bin:         { label: 'Trash can', cost: 80, walk: false, work: 24, fixed: true },
  plant:       { label: 'Plant', cost: 90, work: 24, fixed: true, nice: 0.5, niceMax: 2 },
};
for (const b of Object.values(BUILDINGS)) {
  b.walk = b.walk === true;
  b.fixed = b.fixed === true || b.wall === true;
}

// Floors. A new building comes with plain vinyl. suits: the kinds of room it
// makes better (keys of ROOM_TYPES; 'hall' = a hallway).
const COVERS = {
  vinyl:  { label: 'Vinyl floor', cost: 40, work: 20, colors: [0x9babb2, 0x92a1a8], suits: ['hall', 'secure', 'classroom', 'cafeteria', 'kitchen', 'lab', 'art', 'custodian', 'mechanical', 'security'] },
  carpet: { label: 'Carpet', cost: 45, work: 20, colors: [0x484a77, 0x434570], suits: ['library', 'office', 'assistantoffice', 'mainoffice', 'conference', 'staffroom', 'counseling', 'music', 'computers'] },
  wood:   { label: 'Wooden floor', cost: 60, work: 25, colors: [0xcd683d, 0xc4623a], suits: ['gym', 'library', 'staffroom', 'workshop'] },
  tiles:  { label: 'Tiled floor', cost: 55, work: 25, colors: [0xc7dcd0, 0xb8cfc3], suits: ['secure', 'boys', 'girls', 'single', 'staffrestroom', 'cafeteria', 'kitchen', 'lab', 'nurse', 'art', 'custodian'] },
};

// A cafeteria table, in tiles: six students sit on each side.
const LUNCH_TABLE = { width: 6, height: 3, rows: ['bench', 'cafetable', 'bench'] };

// Prices that aren't a building's (see money.js and plans.js).
const PRICES = {
  shell: 1500,        // one tile of new building: floor, roof, heating, wiring, outside walls
  shellWork: 45,      // worker-minutes for it
  pipes: 8000,        // water pipes for one room
  pipesWork: 1500,
  demolish: 60,       // taking away a wall, window or door
  demolishWork: 70,
  clear: 10,          // taking away furniture
  clearWork: 20,
  removeShell: 120,   // tearing down one tile of building
  removeShellWork: 40,
  renovationCap: 0.25,   // renovating never costs more than this share of building the same space new
  portable: 25000,
  prefabWork: 4,      // worker-minutes for each of its tiles
};

// The tools. Which tab they're in: BUILD_TABS in data/rooms.js.
//   build:  what it places (a key of BUILDINGS)
//   cover:  the floor it lays (a key of COVERS)
//   act:    'wing', 'remove', 'portable', 'tempwall', 'fence', 'lunchtable', 'board', 'room' or 'furnish': something
//           special (see build.js)
//   shape:  what a drag covers: a straight 'line', a 'box', or a fixed 'stamp' ("size", in tiles)
const PORTABLE = { width: 9, height: 8 };   // a portable classroom, walls included
const TOOLS = {
  // (A floor with walls around it in one go: no button, but the example school and the tests use it.)
  wing: { label: 'Floor with walls', act: 'wing', shape: 'box', hint: '' },
  wall: { build: 'wall', shape: 'line', hint: 'Drag to draw a line of walls. Along the edge of a new floor they\'re free.' },
  window: { build: 'window', shape: 'line', hint: 'Click or drag over walls to put windows in them.' },
  door: { build: 'door', shape: 'line', hint: 'Click a wall to put a door in it.' },
  remove: { label: 'Remove', act: 'remove', shape: 'box', hint: 'Drag a box: first what stands there goes, then the floor.' },
  portable: { label: 'Portable classroom', act: 'portable', shape: 'stamp', size: PORTABLE, hint: 'Click on open grass: a ready-made classroom for 20.' },
  tempwall: { label: 'Temporary wall', act: 'tempwall', shape: 'line', hint: 'For inside: closes the work off from students. The crew puts it up, and takes it down afterwards.' },
  fence: { label: 'Construction fence', act: 'fence', shape: 'line', hint: 'For outside: keeps students away from an addition. It stands at once; Remove takes it away.' },
  furnish: { label: 'Auto Furnish', act: 'furnish', shape: 'box', hint: 'Click a room: it gets everything it needs.' },
  board: { build: 'board', act: 'board', shape: 'board', hint: 'Click next to a wall: it hangs there, 2 tiles wide. (A teacher\'s easel can stand anywhere.)' },
  lunchtable: { label: 'Cafeteria table', act: 'lunchtable', shape: 'stamp', size: LUNCH_TABLE, hint: 'Click on a free floor: a table with benches, six students on each side.' },
};
for (const kind of Object.keys(BUILDINGS)) {
  if (!TOOLS[kind] && !BUILDINGS[kind].hidden) {
    TOOLS[kind] = { build: kind, shape: 'line', hint: 'Click to place one, or drag for a row.' };
  }
}
for (const [kind, cover] of Object.entries(COVERS)) {
  TOOLS[kind] = { cover: kind, label: cover.label, shape: 'box', hint: 'Drag a box. On grass it lays a new floor with a roof; inside it changes the floor.' };
}
for (const tool of Object.values(TOOLS)) {
  if (tool.build) {
    tool.label = tool.label || BUILDINGS[tool.build].label;
  }
}
