// options.js - part of the school game (index.html lists every file).
//  The player's own options (the Settings page): volumes, UI size and
//  fullscreen. Kept in the browser. Loaded BEFORE settings.js,
//  because the UI size decides the game's size (VIEW_WIDTH, VIEW_HEIGHT).

const OPTIONS_KEY = 'schoolgame-options';

// Every option and its value when nothing is stored yet. A new option is
// one more line here (old stored options get the default).
const OPTION_DEFAULTS = {
  master: 1,           // master volume, 0 to 1
  ui: 1,               // interface sounds (clicks, panels), 0 to 1
  uiSize: 'normal',    // a key of UI_SIZES
  fullscreen: false,   // go fullscreen at the first click
  hints: true,         // hints for new players
};

// UI size = the size the game is drawn at, before it is stretched to fill
// the window. A bigger size makes everything look smaller and shows more
// of the map. All keep the same shape (25 : 18).
const UI_SIZES = {
  normal:  { label: 'Normal',  width: 800,  height: 576 },
  small:   { label: 'Small',   width: 1000, height: 720 },
  smaller: { label: 'Smaller', width: 1200, height: 864 },
};

// The options in use: the defaults, then what was stored on top.
const options = Object.assign({}, OPTION_DEFAULTS);
try {
  const stored = JSON.parse(localStorage.getItem(OPTIONS_KEY) || 'null');
  if (stored && typeof stored === 'object') {
    for (const key of Object.keys(OPTION_DEFAULTS)) {
      if (key in stored) {
        options[key] = stored[key];
      }
    }
  }
} catch (e) { /* no storage or a broken value: the defaults */ }
if (!UI_SIZES[options.uiSize]) options.uiSize = 'normal';

// Change one option and remember it.
function setOption(key, value) {
  options[key] = value;
  try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(options)); } catch (e) { /* fine */ }
}
