// main.js - part of the school game (index.html lists every file).
//  Starts the game, and fits it to the window. It must stay LAST in
//  index.html, because it uses the scenes defined in the other files.

// The fonts first (fonts.js), so every text is measured with them.
let game = null;   // (kept by name, so the test tools can reach it)
loadFonts().finally(() => {
  const size = fitView();   // (see settings.js)
  game = new Phaser.Game({
    type: Phaser.AUTO,   // let Phaser pick the best renderer
    backgroundColor: '#2e222f',
    // HTML5 Audio can load sound files when index.html is double-clicked
    // (Web Audio can't).
    audio: { disableWebAudio: true },
    // As many pixels as the window really has. "zoom" makes up for screens
    // where the browser counts several real pixels as one.
    scale: { mode: Phaser.Scale.NONE, width: size.width, height: size.height, zoom: 1 / size.ratio },
    // All the scenes. Only the first one starts by itself; it launches the UI.
    scene: [StartScene, SchoolScene, UIScene],
  });
});

// The window or the UI size changed: fit the game again. The scenes lay
// themselves out anew (viewChanged); the school itself goes on as it was.
function refitGame() {
  if (!game || !game.isBooted) {
    return;
  }
  const scenes = game.scene.getScenes(true);
  scenes.forEach((s) => s.viewWillChange && s.viewWillChange());
  const size = fitView();
  game.scale.zoom = 1 / size.ratio;
  game.scale.resize(size.width, size.height);
  // (Phaser leaves the old size on the page when the zoom goes back to 1.)
  game.canvas.style.width = size.width / size.ratio + 'px';
  game.canvas.style.height = size.height / size.ratio + 'px';
  game.scale.refresh();
  scenes.forEach((s) => s.viewChanged && s.viewChanged());
}

// (Dragging a window's edge gives many of these: wait until it's quiet.)
let refitTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(refitTimer);
  refitTimer = setTimeout(refitGame, 120);
});
