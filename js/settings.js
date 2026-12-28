// settings.js - part of the school game (index.html lists every file).
//  All the numbers you can change to experiment. Loaded after options.js,
//  because the UI size decides the size of the view.

// ----- THE MAP -----
const TILE_SIZE = 32;      // each tile is 32 x 32 pixels (at normal zoom)
const MAP_WIDTH = 80;      // how many tiles across
const MAP_HEIGHT = 60;     // how many tiles down
// Two shades of grass, in a checkerboard so you can see the tiles.
const GRASS_COLORS = [0x547e64, 0x4e755d];

// ----- THE SCREEN -----
// The size of the view, in "view pixels": every screen is laid out in these
// (UI_SIZES in options.js).
const VIEW_WIDTH = UI_SIZES[options.uiSize].width;
const VIEW_HEIGHT = UI_SIZES[options.uiSize].height;
// The canvas is drawn at the screen's real size, so it stays sharp:
// SCREEN_ZOOM times the view size. The cameras zoom by the same amount.
// Between 1 and 3 (more would only slow weak graphics cards).
const SCREEN_ZOOM = Phaser.Math.Clamp(Math.min(
  window.screen.width * (window.devicePixelRatio || 1) / VIEW_WIDTH,
  window.screen.height * (window.devicePixelRatio || 1) / VIEW_HEIGHT), 1, 3);
const TEXT_RESOLUTION = SCREEN_ZOOM;   // texts are drawn this many times finer

// ----- THE CAMERA -----
const CAMERA_SPEED = 500;  // how fast the camera moves, in pixels per second
const MIN_ZOOM = 0.5;      // most zoomed out (see more of the map)
const START_ZOOM = 0.7;    // where a game starts: a first school fits on the screen
const MAX_ZOOM = 2;        // most zoomed in (see things bigger)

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
const START_MONEY = 1200000;    // the construction fund for the first school
const START_STUDENTS = 40;      // on the first day, in all four grades
const MIN_WING = 4;             // the smallest wing, in tiles each way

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
  msPerMinute: 400,       // one game minute, in real milliseconds at 1× (a day is about 4 minutes)
  dayStart: 7 * 60,       // the clock starts here each day...
  arrive: 7 * 60 + 20,    // ...the first student comes in...
  leave: 15 * 60,         // ...classes are over...
  dayEnd: 17 * 60,        // ...and the next day begins (the night is skipped)
};
// The four classes of a day, and lunch.
const PERIODS = [
  { start: 8 * 60, end: 9 * 60 + 20 },
  { start: 9 * 60 + 40, end: 11 * 60 },
  { start: 12 * 60, end: 13 * 60 + 20 },
  { start: 13 * 60 + 40, end: 15 * 60 },
];
const LUNCH = { start: 11 * 60, end: 11 * 60 + 40 };   // then they walk to class
const YEAR = { days: 20, quarter: 5, half: 10, summer: 4 };

// ----- PEOPLE (see people.js) -----
// A tile holds this many walkers before it slows them, and never slower than this.
const CROWD = { free: 3, slowest: 0.45 };
// How fast they walk, in tiles per second at 1×.
const WALK_SPEED = { principal: 5.5, student: 4, staff: 4.2, crew: 4 };
const SHIRT_COLORS = [0x4d9be6, 0xe83b3b, 0x1ebc73, 0xf9c22b, 0xa884f3, 0xf79617, 0x0eaf9b, 0xf04f78];
const STAFF_COLORS = { teacher: 0x323353, custodian: 0x165a4c, cook: 0xffffff, nurse: 0x8ff8e2, counselor: 0x905ea9, maintenance: 0xcd683d, assistant: 0x3e3546 };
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
