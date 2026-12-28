// data/buildings.js - part of the school game (index.html lists every file).
//  Everything that can be built, and the tools in the bar at the bottom.

// One entry per building:
//   label:    its name on the button
//   walk:     can people walk through it?
//   use:      (optional) people can stop ON it, but not walk through it (a desk)
//   replaces: (optional) other buildings it can be put straight on top of
// How each one looks is in BUILDING_ART (map.js).
const BUILDINGS = {
  wall: { label: 'Wall', walk: false, replaces: ['door'] },
  door: { label: 'Door', walk: true, replaces: ['wall'] },
  desk: { label: 'Student desk', walk: false, use: true },
};

// The tools, in the order of their buttons.
//   build: what it places (a key of BUILDINGS); without it, the tool removes
//   shape: what a drag covers: a straight 'line', or a 'box'
//   hint:  the help shown while the tool is picked
const TOOLS = {
  wall: { label: 'Wall', build: 'wall', shape: 'line', hint: 'Drag to draw a line of walls.' },
  door: { label: 'Door', build: 'door', shape: 'line', hint: 'Click a wall to put a door in it.' },
  desk: { label: 'Student desk', build: 'desk', shape: 'line', hint: 'Click to place a desk, or drag for a row.' },
  remove: { label: 'Remove', shape: 'box', hint: 'Drag a box over what you want to remove.' },
};
