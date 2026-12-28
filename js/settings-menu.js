// settings-menu.js - part of the school game (index.html lists every file).
//  The Settings page: volumes, UI size and fullscreen. The options themselves
//  live in options.js. The page is shown by the pause menu (Esc).

// width: of the page; rowHeight: from one setting to the next.
const SETTINGS_PAGE = { width: 400, rowHeight: 46 };

// Fullscreen is remembered, but a browser only allows it after a click.
// So when it's on, the first click of the session goes fullscreen.
let fullscreenAsked = false;
function fullscreenOnFirstClick(scene) {
  if (fullscreenAsked) {
    return;
  }
  fullscreenAsked = true;
  // Leaving fullscreen with Esc or F11 turns the option off too.
  scene.game.scale.on('leavefullscreen', () => setOption('fullscreen', false));
  scene.game.scale.on('enterfullscreen', () => setOption('fullscreen', true));
  if (options.fullscreen) {
    scene.input.once('pointerup', () => {
      if (!scene.scale.isFullscreen) {
        scene.scale.startFullscreen();
      }
    });
  }
}

// Make the page as a container (centered on cx, starting at top). Its
// height (from top to the bottom of the Back button) is page.pageHeight.
// The settings are a list of rows (SETTINGS_ROWS below): a new setting is
// one more entry there.
function makeSettingsPage(scene, cx, top, onBack) {
  const page = scene.add.container(0, 0);
  const left = cx - SETTINGS_PAGE.width / 2;
  const right = cx + SETTINGS_PAGE.width / 2;
  // A button of the page, centred on x. (onUp: it acts when the mouse
  // button goes up: fullscreen needs that.)
  const button = (x, y, text, width, action, onUp) => {
    const b = uiButton(scene, x, y, text, onUp ? null : action,
      { size: 'big', pad: { x: 0, y: 6 }, width: width, origin: [0.5, 0] });
    if (onUp) {
      b.on('pointerup', action);
    }
    page.add(b);
    return b;
  };
  // An On / Off button on the right of a row.
  const toggle = (y, isOn, action, onUp) => {
    const b = button(right - 50, y, '', 100, () => {
      action();
      show();
    }, onUp);
    const show = () => b.setText(isOn() ? 'On' : 'Off');
    show();
    return { button: b, show: show };
  };

  // Volumes: - 60% +, in steps of 10%.
  const volume = (y, key) => {
    const value = uiText(scene, right - 70, y + 6, '', 'heading', { color: THEME.color.title, fixedWidth: 56, align: 'center' })
      .setOrigin(0.5, 0);
    page.add(value);
    const show = () => value.setText(Math.round(options[key] * 100) + '%');
    const change = (step) => {
      setOption(key, Math.round(Phaser.Math.Clamp(options[key] + step, 0, 1) * 10) / 10);
      show();
    };
    button(right - 125, y, '−', 34, () => change(-0.1));
    button(right - 15, y, '+', 34, () => change(0.1));
    show();
  };

  // UI size: the size the game is drawn at (UI_SIZES). It only changes when
  // the page loads, so the school is saved first (autosave), and "Continue" on
  // the start screen goes on. The first click asks "Sure?".
  const uiSize = (y) => {
    const sizeKeys = Object.keys(UI_SIZES);
    const sizeWidth = 82;
    const note = uiText(scene, right, y + 31, 'This restarts the game. Your school is saved: press Continue.', 'small').setOrigin(1, 0).setVisible(false);
    page.add(note);
    let asking = null;   // the size waiting for a second click
    sizeKeys.forEach((key, i) => {
      const x = right - (sizeKeys.length - 1 - i) * (sizeWidth + THEME.gap) - sizeWidth / 2;
      const b = button(x, y, UI_SIZES[key].label, sizeWidth, () => {
        if (key === options.uiSize || asking) {
          if (asking === key) {
            setOption('uiSize', key);
            autosaveNow(scene);
            location.reload();
          }
          return;
        }
        asking = key;
        b.setText('Sure?');
        note.setVisible(true);
        scene.time.delayedCall(4000, () => {
          asking = null;
          b.setText(UI_SIZES[key].label);
          note.setVisible(false);
        });
      });
      paintButton(b, key === options.uiSize ? 'picked' : 'normal');
    });
  };

  // Fullscreen. Browsers only allow it from a click, so this button works
  // when the mouse button goes up. (It also follows F11 and Esc.)
  const fullscreen = (y) => {
    const t = toggle(y, () => scene.scale.isFullscreen, () => scene.scale.toggleFullscreen(), true);
    scene.scale.on('enterfullscreen', t.show);
    scene.scale.on('leavefullscreen', t.show);
    page.once('destroy', () => {
      scene.scale.off('enterfullscreen', t.show);
      scene.scale.off('leavefullscreen', t.show);
    });
  };

  const hints = (y) => toggle(y, () => options.hints, () => setOption('hints', !options.hints));

  // The rows, top to bottom: a label on the left, the controls on the
  // right.
  const SETTINGS_ROWS = [
    { label: 'Master volume', make: (y) => volume(y, 'master') },
    { label: 'Interface sounds', make: (y) => volume(y, 'ui') },
    { label: 'UI size', make: uiSize },
    { label: 'Fullscreen', make: fullscreen },
    { label: 'Hints', make: hints },
  ];
  let y = top;
  for (const row of SETTINGS_ROWS) {
    page.add(uiText(scene, left, y + 6, row.label, 'heading'));
    row.make(y);
    y += SETTINGS_PAGE.rowHeight;
  }
  const back = button(cx, y + 14, 'Back', 160, onBack);
  page.pageHeight = back.y + back.height - top;
  return page;
}
