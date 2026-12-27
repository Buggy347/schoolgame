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
const MAX_ZOOM = 2;        // most zoomed in (see things bigger)

// ----- SOUNDS (see sound.js) -----
const SOUNDS = {
  volume: 0.6,   // all sounds together
  gap: 60,       // ms: a second sound this soon after one is skipped
  list: {
    click: { file: 'sounds/click.ogg', volume: 0.6 },  // any button
    open:  { file: 'sounds/open.ogg',  volume: 0.5 },  // opening the menu
  },
};
