// settings.js - part of the school game (index.html lists every file).
//  All the numbers you can change to experiment. Loaded after options.js,
//  because the UI size decides the size of the view (fitView).

// ----- THE MAP -----
const TILE_SIZE = 32;      // each tile is 32 x 32 pixels (at normal zoom)
const MAP_WIDTH = 80;      // how many tiles across
const MAP_HEIGHT = 60;     // how many tiles down
// Two shades of grass, in a checkerboard so you can see the tiles.
const GRASS_COLORS = [0x547e64, 0x4e755d];

// ----- THE SCREEN -----
// The canvas always has exactly as many pixels as the browser window, so it
// fills it and nothing is ever stretched (that would be blurry).
// Every screen is laid out in "view pixels": SCREEN_ZOOM real pixels each. The
// view is at least as big as UI_SIZES (options.js) says, and has the shape of
// the window. The cameras zoom by SCREEN_ZOOM.
let VIEW_WIDTH = 800;
let VIEW_HEIGHT = 576;
let SCREEN_ZOOM = 1;
let TEXT_RESOLUTION = 1;   // texts are drawn this many times finer

// Work those four out for the window as it is now. Returns the canvas size in
// real pixels, and how many of them the browser puts in one of its own.
// (Called at the start, and again when the window changes: see main.js.)
function fitView() {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(320, Math.round(window.innerWidth * ratio));
  const height = Math.max(240, Math.round(window.innerHeight * ratio));
  const size = UI_SIZES[options.uiSize];
  SCREEN_ZOOM = Math.min(width / size.width, height / size.height);
  VIEW_WIDTH = width / SCREEN_ZOOM;
  VIEW_HEIGHT = height / SCREEN_ZOOM;
  TEXT_RESOLUTION = Math.max(1, SCREEN_ZOOM);
  return { width: width, height: height, ratio: ratio };
}
fitView();

// ----- THE CAMERA -----
const CAMERA_SPEED = 500;  // how fast the camera moves, in pixels per second
const MIN_ZOOM = 0.5;      // most zoomed out (see more of the map)
const START_ZOOM = 0.7;    // where a game starts: a first school fits on the screen
const MAX_ZOOM = 2;        // most zoomed in (see things bigger)
const MAP_DETAIL = 2;      // the map's picture has this many pixels for each view pixel

// ----- SOUNDS (see sound.js) -----
const SOUNDS = {
  volume: 0.6,   // all sounds together
  gap: 60,       // ms: a second sound this soon after one is skipped
  list: {
    click: { file: 'sounds/click.ogg', volume: 0.6 },  // any button
    open:  { file: 'sounds/open.ogg',  volume: 0.5 },  // opening the menu
    bell:  { file: 'sounds/bell.wav',  volume: 0.25 }, // classes start and end
    hammer: { file: 'sounds/hammer.wav', volume: 0.2 }, // a crew at work, on the screen
  },
};

// ----- THE SCHOOL PATH -----
// The paved path from the bottom edge of the map, where everyone comes in and
// leaves. Nothing can be built on it.
const SCHOOL_PATH = { left: 39, right: 40, top: 47, color: 0xab947a };
const PRINCIPAL_START = { x: 40, y: 48 };   // the tile the principal starts on

// ----- THE START -----
const START_MONEY = 1650000;    // the construction fund for the first school
const START_STUDENTS = 40;      // on the first day, in all four grades
const MIN_WING = 4;             // the smallest new building, in tiles each way

// ----- TIME (see clock.js and calendar.js) -----
// The speed buttons: how many times faster than normal, and the key for each.
const GAME_SPEEDS = [
  { speed: 0, label: 'Pause' },
  { speed: 1, label: '1×', key: 'ONE' },
  { speed: 2, label: '2×', key: 'TWO' },
  { speed: 4, label: '4×', key: 'THREE' },
  { speed: 8, label: '8×', key: 'FOUR' },
];
// Times of day are in minutes after midnight: 7.5 * 60 is 7:30 in the morning.
const TIME = {
  msPerMinute: 500,       // one game minute, in real milliseconds at 1× (a day is about 5 minutes)
  dayStart: 7 * 60,       // the clock starts here each day...
  arrive: 7 * 60 + 10,    // ...the first student comes in...
  leave: 15 * 60,         // ...classes are over...
  dayEnd: 17 * 60,        // ...and the next day begins (the night is skipped)
};
// The eight periods of a day. Every student has seven classes, and lunch in
// one of the LUNCH_PERIODS (counted from 0: periods 4, 5 and 6).
const BELL_TIMES = { first: 7 * 60 + 45, periods: 8, length: 42, between: 14 };
const PERIODS = Array.from({ length: BELL_TIMES.periods }, (_, n) => {
  const start = BELL_TIMES.first + n * (BELL_TIMES.length + BELL_TIMES.between);
  return { start: start, end: start + BELL_TIMES.length };
});
const ALL_PERIODS = PERIODS.map((p, n) => n);
const LUNCH_PERIODS = [3, 4, 5];
const YEAR = { days: 20, quarter: 5, summer: 4 };

// ----- PEOPLE (see people.js) -----
// A tile holds this many walkers before it slows them, and never slower than this.
const CROWD = { free: 3, slowest: 0.45 };
// How fast they walk, in tiles per second at 1×.
const WALK_SPEED = { principal: 6.5, student: 4.9, staff: 5.2, crew: 4 };
const SHIRT_COLORS = [0x4d9be6, 0xe83b3b, 0x1ebc73, 0xf9c22b, 0xa884f3, 0xf79617, 0x0eaf9b, 0xf04f78];
const STAFF_COLORS = { teacher: 0x323353, custodian: 0x165a4c, cook: 0xffffff, nurse: 0x8ff8e2, counselor: 0x905ea9, maintenance: 0xcd683d, assistant: 0x3e3546, secretary: 0xf04f78, guard: 0x484a77, librarian: 0x9e4539 };
const SKIN_COLORS = [0xfdcbb0, 0xe6904e, 0x9e4539, 0xfca790, 0xcd683d];
const HAIR_COLORS = [0x45293f, 0x2e222f, 0x7a3045, 0xfbb954];

// The eight ways to step from tile to tile. "cost" is how long the step is:
// a diagonal is about 1.4 times a straight one.
const STEPS = [
  { dx: 1, dy: 0, cost: 10 }, { dx: -1, dy: 0, cost: 10 },
  { dx: 0, dy: 1, cost: 10 }, { dx: 0, dy: -1, cost: 10 },
  { dx: 1, dy: 1, cost: 14 }, { dx: -1, dy: 1, cost: 14 },
  { dx: 1, dy: -1, cost: 14 }, { dx: -1, dy: -1, cost: 14 },
];
