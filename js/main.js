// main.js - part of the school game (index.html lists every file).
//  Starts the game. It must stay LAST in index.html, because it uses the
//  scenes defined in the other files.

// The fonts first (fonts.js), so every text is measured with them.
let game = null;   // (kept by name, so the test tools can reach it)
loadFonts().finally(() => { game = new Phaser.Game({
  type: Phaser.AUTO,   // let Phaser pick the best renderer
  // The canvas: the view size times SCREEN_ZOOM (see settings.js).
  width: Math.round(VIEW_WIDTH * SCREEN_ZOOM),
  height: Math.round(VIEW_HEIGHT * SCREEN_ZOOM),
  backgroundColor: '#2e222f',
  // HTML5 Audio can load sound files when index.html is double-clicked
  // (Web Audio can't).
  audio: { disableWebAudio: true },
  // Fit the browser window (keeping the shape), centered.
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // All the scenes. Only the first one starts by itself; it launches the UI.
  scene: [StartScene, SchoolScene, UIScene],
}); });
