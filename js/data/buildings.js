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
//   nice:   makes a room better, up to "niceMax" of them (see roomQuality)
// How each one looks is in BUILDING_ART (building-art.js).
const BUILDINGS = {
  // The structure.
  wall:        { label: 'Wall', cost: 150, walk: false, wall: true, work: 120, heavy: true },
  window:      { label: 'Window', cost: 250, walk: false, wall: true, work: 130, heavy: true, nice: 0.6, niceMax: 4 },
  door:        { label: 'Door', cost: 300, walk: true, wall: true, work: 120, heavy: true },
  tempwall:    { label: 'Temporary wall', cost: 60, walk: false, wall: true, work: 15 },
  // Places for students to sit or work.
  desk:        { label: 'Student desk', cost: 200, use: true, work: 64 },
  labbench:    { label: 'Lab bench', cost: 600, use: true, work: 112 },
  easel:       { label: 'Easel', cost: 250, use: true, work: 64 },
  computer:    { label: 'Computer desk', cost: 700, use: true, work: 96 },
  workbench:   { label: 'Workbench', cost: 650, use: true, work: 112 },
  instrument:  { label: 'Music seat', cost: 450, use: true, work: 64 },
  table:       { label: 'Table seat', cost: 150, use: true, work: 64 },
  // For the people who work here.
  teacherdesk: { label: 'Staff desk', cost: 400, use: true, work: 80 },
  board:       { label: 'Whiteboard', cost: 350, work: 80 },
  counter:     { label: 'Kitchen counter', cost: 1500, use: true, work: 200 },
  sofa:        { label: 'Sofa', cost: 500, use: true, work: 64 },
  chair:       { label: 'Visitor chair', cost: 120, use: true, work: 40 },
  cot:         { label: 'Nurse\'s cot', cost: 450, use: true, work: 64 },
  // Toilets.
  stall:       { label: 'Toilet stall', cost: 900, use: true, work: 200 },
  sink:        { label: 'Sink', cost: 500, work: 144 },
  // For a better room.
  bookshelf:   { label: 'Bookshelf', cost: 300, work: 64, nice: 0.4, niceMax: 2 },
  hoop:        { label: 'Basketball hoop', cost: 1200, work: 160 },
  locker:      { label: 'Lockers', cost: 250, work: 64 },
  bin:         { label: 'Trash can', cost: 80, walk: false, work: 24 },
  plant:       { label: 'Plant', cost: 90, work: 24, nice: 0.5, niceMax: 2 },
};
for (const b of Object.values(BUILDINGS)) {
  b.walk = b.walk === true;
}

// Floor coverings. A new wing comes with plain vinyl. suits: the kinds of
// room it makes better (keys of ROOM_TYPES; 'hall' = a hallway).
const COVERS = {
  vinyl:  { label: 'Vinyl floor', cost: 40, work: 20, colors: [0x9babb2, 0x92a1a8], suits: ['hall', 'classroom', 'cafeteria', 'lab', 'art'] },
  carpet: { label: 'Carpet', cost: 45, work: 20, colors: [0x484a77, 0x434570], suits: ['library', 'office', 'staffroom', 'counseling', 'music', 'computers'] },
  wood:   { label: 'Wooden floor', cost: 60, work: 25, colors: [0xcd683d, 0xc4623a], suits: ['gym', 'library', 'staffroom', 'workshop'] },
  tiles:  { label: 'Tiled floor', cost: 55, work: 25, colors: [0xc7dcd0, 0xb8cfc3], suits: ['toilets', 'cafeteria', 'lab', 'nurse', 'art'] },
};

// Prices that aren't a building's (see money.js and plans.js).
const PRICES = {
  shell: 1500,        // one tile of a new wing: slab, roof, heating, wiring, outside walls
  shellWork: 45,      // worker-minutes for it
  pipes: 8000,        // water pipes for one room
  pipesWork: 1500,
  demolish: 60,       // taking away a wall, window or door
  demolishWork: 70,
  clear: 10,          // taking away furniture
  clearWork: 20,
  removeShell: 120,   // tearing down one tile of a wing
  removeShellWork: 40,
  renovationCap: 0.25,   // renovating never costs more than this share of building the same space new
  portable: 25000,
  prefabWork: 4,      // worker-minutes for each of its tiles
};

// The tools, in groups (the tabs of the Build panel).
//   build:  what it places (a key of BUILDINGS)
//   cover:  the floor it lays (a key of COVERS)
//   act:    'wing', 'remove', 'portable' or 'tempwall': something special (see build.js)
//   shape:  what a drag covers: a straight 'line', a 'box', or a fixed 'stamp'
const TOOLS = {
  wing: { group: 'structure', label: 'New wing', act: 'wing', shape: 'box', hint: 'Drag a box: a slab with a roof, and walls around it.' },
  wall: { group: 'structure', build: 'wall', shape: 'line', hint: 'Drag to draw a line of walls.' },
  window: { group: 'structure', build: 'window', shape: 'line', hint: 'Click or drag over walls to put windows in them.' },
  door: { group: 'structure', build: 'door', shape: 'line', hint: 'Click a wall to put a door in it.' },
  remove: { group: 'structure', label: 'Remove', act: 'remove', shape: 'box', hint: 'Drag a box: first what stands there goes, then the floor.' },
  portable: { group: 'structure', label: 'Portable classroom', act: 'portable', shape: 'stamp', hint: 'Click on open grass: a ready-made classroom for 20.' },
  tempwall: { group: 'structure', label: 'Temporary wall', act: 'tempwall', shape: 'line', hint: 'Closes the work off from students. The crew takes it down afterwards.' },
};
const TOOL_GROUPS = [
  { key: 'structure', label: 'Structure' },
  { key: 'floors', label: 'Floors' },
  { key: 'seats', label: 'Student seats', items: ['desk', 'labbench', 'easel', 'computer', 'workbench', 'instrument', 'table'] },
  { key: 'furniture', label: 'Furniture', items: ['teacherdesk', 'board', 'counter', 'sofa', 'chair', 'cot', 'stall', 'sink', 'bookshelf', 'hoop', 'locker', 'bin', 'plant'] },
];
for (const group of TOOL_GROUPS) {
  for (const kind of group.items || []) {
    TOOLS[kind] = { group: group.key, build: kind, shape: 'line', hint: 'Click to place one, or drag for a row.' };
  }
}
for (const [kind, cover] of Object.entries(COVERS)) {
  TOOLS[kind] = { group: 'floors', cover: kind, label: cover.label, shape: 'box', hint: 'Drag a box to lay this floor.' };
}
for (const tool of Object.values(TOOLS)) {
  if (tool.build) {
    tool.label = tool.label || BUILDINGS[tool.build].label;
  }
}
