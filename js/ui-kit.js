// ui-kit.js - part of the school game (index.html lists every file).
//  The UI kit: one theme (fonts, text sizes, colours, paddings) and small
//  makers every screen uses (texts, buttons, windows), so the look is changed
//  in one place. Loaded after settings.js and title-case.js.
//  (Historia's kit has more: tabs, icons, a text box, scrolling lists. Copy
//  them from reference/js/ui-kit.js when they're needed.)

const THEME = {
  // Fonts by role: body (panels, buttons) and title. The fonts themselves are
  // in fonts.js; the ones after the first are used if a font couldn't load.
  fonts: {
    body: "'Alegreya Sans', Arial, sans-serif",
    title: 'Alegreya, Georgia, serif',
  },
  // Text sizes, in view pixels (few on purpose: a new text picks one of these).
  size: { small: 12, body: 14, heading: 16, title: 24 },
  lineSpacing: 3,   // extra room between the lines of a text, in pixels
  // Colours: '#...' for text, numbers (0x...) for shapes.
  color: {
    panel: 0x2e222f,       // panel and window backgrounds
    windowEdge: 0xf9c22b,  // window edges
    text: '#ffffff',
    soft: '#c7dcd0',       // ordinary text in panels
    dim: '#9babb2',        // notes, column headings
    title: '#f9c22b',      // titles
  },
  // Button looks (see paintButton): background and text colour.
  paint: {
    normal: { bg: '#625565', text: '#ffffff' },
    picked: { bg: '#f9c22b', text: '#2e222f' },   // the one chosen
    locked: { bg: '#3e3546', text: '#7f708a' },   // can't be used now
  },
  // Button sizes (see uiButton): text kind, padding, bold.
  button: {
    small:  { size: 'small', pad: { x: 6, y: 2 }, bold: false },
    normal: { size: 'body', pad: { x: 10, y: 4 }, bold: true },
    big:    { size: 'body', pad: { x: 10, y: 6 }, bold: true },
    large:  { size: 'heading', pad: { x: 14, y: 7 }, bold: true },   // menu buttons
  },
  gap: 4,          // between buttons in a row
  // Which layer things are drawn on (higher = on top).
  depth: { menu: 1000 },
};

// Kinds of text: a size (a key of THEME.size), a colour (a key of
// THEME.color), bold or not, and the font's role (a key of THEME.fonts;
// body when not given).
THEME.text = {
  small:      { size: 'small', color: 'soft' },
  body:       { size: 'body', color: 'text' },
  heading:    { size: 'heading', color: 'text', bold: true },
  panelTitle: { size: 'body', color: 'title', bold: true },
  title:      { size: 'title', color: 'title', bold: true, font: 'title' },
};

// A text style of one kind (see THEME.text), with "extra" on top
// (for example { align: 'center', wordWrap: { width: 200 } }).
function uiStyle(kind, extra) {
  const k = THEME.text[kind] || THEME.text.body;
  const style = {
    fontFamily: THEME.fonts[k.font || 'body'],
    fontSize: THEME.size[k.size] + 'px',
    color: THEME.color[k.color],
    lineSpacing: THEME.lineSpacing,
    resolution: TEXT_RESOLUTION,   // drawn at the screen's real size: sharp (see settings.js)
  };
  if (k.bold) {
    style.fontStyle = 'bold';
  }
  return Object.assign(style, extra);
}

// The canvas is SCREEN_ZOOM times the view size (fitView in settings.js). A scene that
// lays things out in view pixels (the UI on top of the
// map) zooms its camera to match, so it fills the canvas.
// (roundPixels: everything lies exactly on the screen's pixels, so it's sharp.)
function useViewCamera(scene) {
  scene.cameras.main.setZoom(SCREEN_ZOOM).centerOn(VIEW_WIDTH / 2, VIEW_HEIGHT / 2).setRoundPixels(true);
}

// Draw every text of a scene for the screen as it is now (after a resize).
function sharpenTexts(things) {
  for (const t of things) {
    if (t.list) {
      sharpenTexts(t.list);
    } else if (t.type === 'Text') {
      t.setResolution(TEXT_RESOLUTION);
    }
  }
}

// A text of one kind at (x, y), shown in title case (sentences stay as they
// are: see title-case.js). extra: more style, and plain: true for a text that
// must stay as written (a story, a name someone typed, a message over
// several lines).
function uiText(scene, x, y, text, kind, extra) {
  const { plain, ...style } = extra || {};
  const label = scene.add.text(x, y, text, uiStyle(kind, style));
  return plain ? label : titled(label);
}

// A button: a text with a background that calls onClick when clicked.
// opts: size (a key of THEME.button), width (a fixed width, text centred),
// align, pad and bold (instead of the size's), paint (see paintButton),
// origin ([x, y]), plain (true: not in title case, see uiText). It keeps the
// hand cursor: clickSounds (sound.js) plays the click for things with one.
function uiButton(scene, x, y, label, onClick, opts = {}) {
  const preset = THEME.button[opts.size || 'normal'];
  const bold = opts.bold !== undefined ? opts.bold : preset.bold;
  const style = uiStyle(preset.size, { fontStyle: bold ? 'bold' : 'normal', padding: opts.pad || preset.pad });
  if (opts.textSize) {
    style.fontSize = THEME.size[opts.textSize] + 'px';
  }
  if (opts.width) {
    style.fixedWidth = opts.width;
    style.align = opts.align || 'center';
  } else if (opts.align) {
    style.align = opts.align;
  }
  const button = scene.add.text(x, y, label, style);
  if (!opts.plain) {
    titled(button);   // (before it's made clickable: that takes its size)
  }
  button.setInteractive({ useHandCursor: true });
  if (opts.origin) {
    button.setOrigin(opts.origin[0], opts.origin[1]);
  }
  if (onClick) {
    button.on('pointerdown', onClick);
  }
  return paintButton(button, opts.paint || 'normal');
}

// Colour a button for its state: 'normal', 'picked' or 'locked' (see
// THEME.paint). Only redraws when the state changes, so it can be called
// every frame.
function paintButton(button, state) {
  if (button.paintState === state) {
    return button;
  }
  const p = THEME.paint[state] || THEME.paint.normal;
  button.paintState = state;
  return button.setBackgroundColor(p.bg).setColor(p.text);
}

// The close X at a panel's or window's top right: (x, y) is its top right
// corner.
function uiCloseButton(scene, x, y, onClose) {
  return uiButton(scene, x, y, '✕', onClose, { size: 'small', textSize: 'body', bold: true, pad: { x: 6, y: 2 }, origin: [1, 0] });
}

// A window: a box (clicks on it don't reach the map), a title, and a close X
// if onClose is given. opts: x, y, width, height, title, titleAlign ('center':
// a big title in the middle; 'left': a panel title), alpha, edge (a colour),
// edgeWidth, depth. Returns { container, box, title, close, width, height,
// resize(width, height) }.
function uiWindow(scene, opts) {
  const o = Object.assign({ x: 0, y: 0, titleAlign: 'center', alpha: 0.95, edge: THEME.color.windowEdge, edgeWidth: 2 }, opts);
  const container = scene.add.container(o.x, o.y);
  if (o.depth !== undefined) {
    container.setDepth(o.depth);
  }
  const box = scene.add.rectangle(0, 0, o.width, o.height, THEME.color.panel, o.alpha)
    .setOrigin(0, 0)
    .setStrokeStyle(o.edgeWidth, o.edge)
    .setInteractive();
  container.add(box);
  const win = { container: container, box: box, title: null, close: null, width: o.width, height: o.height };
  const centred = o.titleAlign === 'center';
  if (o.title !== undefined) {
    win.title = centred
      ? uiText(scene, o.width / 2, 20, o.title, 'title').setOrigin(0.5, 0)
      : uiText(scene, 10, 6, o.title, 'panelTitle');
    container.add(win.title);
  }
  if (o.onClose) {
    win.close = uiCloseButton(scene, o.width - 5, 5, o.onClose);
    container.add(win.close);
  }
  win.resize = (width, height) => {
    win.width = width;
    win.height = height;
    box.setSize(width, height);
    box.input.hitArea.setSize(width, height);   // where it catches clicks
    if (win.title && centred) {
      win.title.setX(width / 2);
    }
    if (win.close) {
      win.close.setX(width - 5);
    }
  };
  return win;
}

// A window in the middle of the screen over a dark layer that catches every
// click (the pause menu). Like uiWindow, plus: layer (the container holding
// both: show, hide or destroy it) and fit(height, width): make the window that tall (and wide, if given;
// at most the screen) and put it back in the middle.
function uiModal(scene, opts) {
  const o = Object.assign({ height: 100, depth: THEME.depth.menu, shade: 0.55, alpha: 0.97 }, opts);
  const layer = scene.add.container(0, 0).setDepth(o.depth);
  layer.add(scene.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, THEME.color.panel, o.shade)
    .setOrigin(0, 0)
    .setInteractive());
  const win = uiWindow(scene, { width: o.width, height: o.height, title: o.title, alpha: o.alpha });
  layer.add(win.container);
  win.layer = layer;
  win.fit = (height, width) => {
    const w = Math.min(Math.ceil(width || o.width), VIEW_WIDTH - 16);
    const h = Math.min(Math.ceil(height), VIEW_HEIGHT - 16);
    win.resize(w, h);
    win.container.setPosition(Math.round((VIEW_WIDTH - w) / 2), Math.max(8, Math.round((VIEW_HEIGHT - h) / 2)));
  };
  win.fit(o.height);
  return win;
}
