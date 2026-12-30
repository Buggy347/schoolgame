// windows.js - part of the school game (index.html lists every file).
//  Windows and side panels. Each one is an entry in WINDOWS or PANELS with a
//  draw function, which gets a "page" (class Page) to put texts, buttons, bars
//  and tables on. To show something new, the whole page is simply drawn again.
//
//  A WINDOW is in the middle; the school stands still while it's open.
//  A PANEL is at the side; the school goes on, and it's redrawn now and then.

// name -> { title, width, height, draw(page, args, school) }, and maybe
//   mustAnswer: it can't be closed;  ownClose: it draws its own ✕
// (title may be a function; width and height are the most it takes)
const WINDOWS = {};
const PANELS = {};

const PANEL = { width: 252, refresh: 700 };   // refresh: redraw this often, in ms

// What a draw function works with. (x, y) are pixels inside the window.
class Page {
  constructor(ui, container, width, height, args) {
    Object.assign(this, { ui: ui, container: container, width: width, height: height, args: args, onWheel: null });
    this.school = ui.school;
  }

  add(thing) {
    this.container.add(thing);
    return thing;
  }

  text(x, y, text, kind = 'body', extra) {
    return this.add(uiText(this.ui, x, y, text, kind, extra));
  }
  // A sentence or a name, shown exactly as written.
  plain(x, y, text, kind = 'body', extra) {
    return this.text(x, y, text, kind, Object.assign({ plain: true }, extra));
  }
  // A longer text that wraps.
  words(x, y, width, text, kind = 'body', extra) {
    return this.plain(x, y, text, kind, Object.assign({ wordWrap: { width: width } }, extra));
  }

  // A button. Clicking runs action, then the page is drawn again. opts: like
  // uiButton, plus locked: true (grey, does nothing), stay: true (no redraw).
  button(x, y, label, action, opts = {}) {
    const button = uiButton(this.ui, x, y, label, () => {
      if (opts.locked) {
        return;
      }
      action();
      if (!opts.stay) {
        this.ui.pageOld = true;
      }
    }, Object.assign({ size: 'small' }, opts, { paint: opts.locked ? 'locked' : opts.picked ? 'picked' : opts.paint || 'normal' }));
    if (opts.locked) {
      button.input.cursor = 'default';
    }
    return this.add(button);
  }

  // Buttons in rows: [{ label, action, opts }]. Returns the y under them.
  buttons(x, y, width, list, opts = {}) {
    let left = x;
    let top = y;
    let height = 0;
    for (const b of list) {
      const button = this.button(0, 0, b.label, b.action, Object.assign({}, opts, b.opts));
      if (left > x && left + button.width > x + width) {
        left = x;
        top += button.height + THEME.gap;
      }
      button.setPosition(left, top);
      left += button.width + THEME.gap;
      height = button.height;
    }
    return top + height + THEME.gap;
  }

  // A bar from 0 to 100.
  bar(x, y, width, value, color, height = 10) {
    this.add(this.ui.add.rectangle(x, y, width, height, 0x3e3546).setOrigin(0, 0));
    this.add(this.ui.add.rectangle(x, y, width * clamp(value, 0, 100) / 100, height, color === undefined ? barColor(value) : color).setOrigin(0, 0));
  }

  line(y) {
    this.add(this.ui.add.rectangle(10, y, this.width - 20, 1, 0x625565).setOrigin(0, 0));
  }

  // A list of causes: text on the left, "+3" on the right. Returns the y under it.
  causes(x, y, width, list, max = 99) {
    const sorted = list.slice().sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
    for (const c of sorted.slice(0, max)) {
      const label = this.plain(x, y, '', 'small');
      fitPlain(label, c.text, width - 46);
      this.plain(x + width, y, signed(c.amount), 'small', { color: c.amount >= 0 ? '#91db69' : '#fca790' }).setOrigin(1, 0);
      y += 16;
    }
    if (sorted.length > max) {
      this.plain(x, y, '...and ' + (sorted.length - max) + ' more', 'small', { color: THEME.color.dim });
      y += 16;
    }
    if (sorted.length === 0) {
      this.plain(x, y, 'Nothing special', 'small', { color: THEME.color.dim });
      y += 16;
    }
    return y;
  }

  // A table that scrolls with the mouse wheel and sorts by its headings.
  //   columns: [{ label, width, value(row), color(row), sort(row), align }]
  //   opts: key (its name, to remember scrolling and sorting), rowHeight,
  //         onRow(row), picked(row), empty (a text)
  table(x, y, width, height, columns, rows, opts = {}) {
    const memory = this.args.tables = this.args.tables || {};
    const state = memory[opts.key || 'table'] = memory[opts.key || 'table'] || { first: 0, sort: null, down: false };
    const rowHeight = opts.rowHeight || 20;
    if (state.sort !== null && columns[state.sort] && columns[state.sort].sort) {
      const by = columns[state.sort].sort;
      rows = rows.slice().sort((a, b) => {
        const va = by(a);
        const vb = by(b);
        return (va < vb ? -1 : va > vb ? 1 : 0) * (state.down ? -1 : 1);
      });
    }
    // The headings. (One may have two lines: then the others stand at the bottom.)
    const tall = columns.some((c) => c.label.includes('\n')) ? 17 : 0;
    height -= tall;
    y += tall;
    let left = x;
    columns.forEach((c, n) => {
      const mark = state.sort === n ? (state.down ? ' ▼' : ' ▲') : '';
      const head = this.text(left + (c.align === 'right' ? c.width - 8 : 0), y - (c.label.includes('\n') ? tall : 0), c.label + mark, 'small', { color: THEME.color.title })
        .setOrigin(c.align === 'right' ? 1 : 0, 0);
      if (c.sort) {
        head.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
          state.down = state.sort === n ? !state.down : false;
          state.sort = n;
          this.ui.pageOld = true;
        });
      }
      left += c.width;
    });
    const top = y + 18;
    const room = Math.max(1, Math.floor((height - 18 - 16) / rowHeight));
    const last = Math.max(0, rows.length - room);
    state.first = clamp(state.first, 0, last);
    rows.slice(state.first, state.first + room).forEach((row, n) => {
      const rowY = top + n * rowHeight;
      if (opts.onRow || n % 2 === 1 || (opts.picked && opts.picked(row))) {
        const back = this.add(this.ui.add.rectangle(x - 4, rowY - 1, width, rowHeight, 0xffffff,
          opts.picked && opts.picked(row) ? 0.18 : n % 2 ? 0.05 : 0.001).setOrigin(0, 0));
        if (opts.onRow) {
          back.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
            opts.onRow(row);
            this.ui.pageOld = true;
          });
        }
      }
      let cellX = x;
      for (const c of columns) {
        const label = this.plain(cellX + (c.align === 'right' ? c.width - 8 : 0), rowY, '', 'small',
          { color: (c.color && c.color(row)) || THEME.color.soft }).setOrigin(c.align === 'right' ? 1 : 0, 0);
        fitPlain(label, String(c.value(row)), c.width - 6);
        cellX += c.width;
      }
    });
    if (rows.length === 0) {
      this.plain(x, top, opts.empty || 'Nothing here yet.', 'small', { color: THEME.color.dim });
    }
    if (rows.length > room) {
      this.plain(x, top + room * rowHeight + 1, (state.first + 1) + '-' + Math.min(rows.length, state.first + room) + ' of ' + rows.length + ' (mouse wheel to scroll)',
        'small', { color: THEME.color.dim });
      this.onWheel = (direction) => {
        state.first = clamp(state.first + direction * 3, 0, last);
        this.ui.pageOld = true;
      };
    }
  }

  // A small line chart. series: [{ label, color, values: [numbers or null] }].
  chart(x, y, width, height, series, low = 0, high = 100) {
    const g = this.add(this.ui.add.graphics());
    g.lineStyle(1, 0x625565);
    for (let k = 0; k <= 2; k++) {
      const lineY = y + height * k / 2;
      g.lineBetween(x, lineY, x + width, lineY);
      this.plain(x - 4, lineY, String(Math.round(high - (high - low) * k / 2)), 'small', { color: THEME.color.dim }).setOrigin(1, 0.5);
    }
    series.forEach((s, n) => {
      const points = s.values.map((v, i) => (v === null ? null : {
        x: x + (s.values.length < 2 ? width : width * i / (s.values.length - 1)),
        y: y + height * (1 - clamp((v - low) / (high - low), 0, 1)),
      })).filter((p) => p);
      g.lineStyle(2, s.color);
      points.forEach((p, i) => i > 0 && g.lineBetween(points[i - 1].x, points[i - 1].y, p.x, p.y));
      if (points.length > 0) {
        g.fillStyle(s.color).fillCircle(points[points.length - 1].x, points[points.length - 1].y, 3);
      }
      g.fillStyle(s.color).fillRect(x + n * 92, y + height + 10, 9, 9);
      this.text(x + n * 92 + 13, y + height + 6, s.label, 'small');
    });
  }
}

// Green, yellow or red for a value from 0 to 100.
function barColor(value) {
  return value >= 60 ? 0x1ebc73 : value >= 40 ? 0xf9c22b : 0xe83b3b;
}
function barText(value) {
  return value >= 60 ? '#91db69' : value >= 40 ? '#f9c22b' : '#fca790';
}

// Show a text cut to a width ("A long na…").
function fitPlain(label, text, maxWidth) {
  label.setText(text);
  while (label.width > maxWidth && text.length > 1) {
    text = text.slice(0, Math.max(1, Math.min(text.length - 1, Math.floor(text.length * maxWidth / label.width))));
    label.setText(text.trimEnd() + '…');
  }
  return label;
}

Object.assign(UIScene.prototype, {

  setupWindows() {
    this.window = null;   // the open window: { name, args, win }
    this.panels = { bottom: null, side: null };   // the open panels
    this.pageOld = false; // something changed: draw again
    this.input.on('wheel', (pointer, over, dx, dy) => {
      const open = this.window || this.panelUnder(pointer);
      if (open && open.page && open.page.onWheel) {
        open.page.onWheel(Math.sign(dy));
      }
    });
  },

  // The panel the mouse is on, or null.
  panelUnder(pointer) {
    const at = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return Object.values(this.panels).find((p) => p && at.x >= p.x && at.x <= p.x + p.width && at.y >= p.y && at.y <= p.y + p.height) || null;
  },
  isOverPanel(pointer) {
    return this.panelUnder(pointer) !== null;
  },

  // ----- WINDOWS -----

  openWindow(name, args = {}) {
    this.closeWindow(true);
    this.window = { name: name, args: args, win: null, page: null };
    this.school.setTool(null);
    playSound(this, 'open');
    this.drawWindow();
  },

  drawWindow() {
    const open = this.window;
    const def = WINDOWS[open.name];
    if (open.win) {
      open.win.layer.destroy();
    }
    const width = Math.min(def.width, VIEW_WIDTH - 16);
    const height = Math.min(typeof def.height === 'function' ? def.height(open.args, this.school) : def.height, VIEW_HEIGHT - 16);
    const title = typeof def.title === 'function' ? def.title(open.args, this.school) : def.title;
    open.win = uiModal(this, { width: width, height: height, depth: 500 });
    const page = new Page(this, open.win.container, width, height, open.args);
    open.page = page;
    if (title) {
      page.plain(14, 9, title, 'title');
    }
    if (!def.mustAnswer && !def.ownClose) {
      page.button(width - 6, 6, '✕', () => this.closeWindow(), { origin: [1, 0], textSize: 'body', bold: true, stay: true });
    }
    def.draw(page, open.args, this.school);
  },

  closeWindow(quiet) {
    if (!this.window) {
      return;
    }
    this.window.win.layer.destroy();
    this.window = null;
    this.typing = null;
    if (!quiet && this.school.windowClosed) {
      this.school.windowClosed();   // maybe another question is waiting (see alerts.js)
    }
  },

  // Open it, or close it when it's the one that's open.
  toggleWindow(name, args) {
    if (this.window && WINDOWS[this.window.name].mustAnswer) {
      return;
    }
    if (this.window && this.window.name === name) {
      this.closeWindow();
    } else {
      this.openWindow(name, args);
    }
  },

  // ----- PANELS -----
  // Two can be open together: one at the side, and one at the bottom (the
  // build tools).

  openPanel(name, args = {}) {
    const slot = PANELS[name].bottom ? 'bottom' : 'side';
    this.closePanel(slot);
    this.panels[slot] = { name: name, args: args, slot: slot, x: 0, y: 0, width: 0, height: 0 };
    this.drawPanel(this.panels[slot]);
    this.pageOld = true;   // (the other panel may have less room now)
  },

  drawPanel(open) {
    const def = PANELS[open.name];
    const width = Math.min(typeof def.width === 'function' ? def.width(open.args) : def.width || PANEL.width, VIEW_WIDTH - 12);
    const old = open.container;
    const container = this.add.container(0, 0).setDepth(100);
    const box = this.add.rectangle(0, 0, width, 10, THEME.color.panel, 0.94).setOrigin(0, 0).setStrokeStyle(1, THEME.color.windowEdge);
    container.add(box);
    const page = new Page(this, container, width, VIEW_HEIGHT - TOP_BAR.height - BOTTOM_BAR.height - 20, open.args);
    const height = def.draw(page, open.args, this.school);
    if (old) {
      old.destroy();
    }
    if (height === null || this.panels[open.slot] !== open) {
      container.destroy();   // there's nothing to show (any more)
      if (this.panels[open.slot] === open) {
        open.container = null;
        this.panels[open.slot] = null;
      }
      return;
    }
    if (!def.noClose) {
      page.button(width - 4, 4, '✕', () => this.closePanel(open.slot), { origin: [1, 0], stay: true });
    }
    box.setSize(width, height).setInteractive();
    box.input.hitArea.setSize(width, height);
    open.page = page;
    open.container = container;
    open.width = width;
    open.height = height;
    open.x = def.bottom ? Math.round((VIEW_WIDTH - width) / 2) : VIEW_WIDTH - width - 6;
    open.y = def.bottom ? this.bottomTop - height - 5 : TOP_BAR.height + 6;
    open.drawn = performance.now();
    container.setPosition(open.x, open.y);
  },

  closePanel(slot) {
    const closing = this.panels[slot];
    if (closing) {
      this.panels[slot] = null;
      if (closing.container) {
        closing.container.destroy();
      }
      if (PANELS[closing.name].closed) {
        PANELS[closing.name].closed(this.school);
      }
    }
  },
  isPanelOpen(name) {
    return Object.values(this.panels).some((p) => p && p.name === name);
  },
  togglePanel(name, args) {
    if (this.isPanelOpen(name)) {
      this.closePanel(PANELS[name].bottom ? 'bottom' : 'side');
    } else {
      this.openPanel(name, args);
    }
  },

  // Every frame: draw again what's out of date.
  updateWindows() {
    if (!this.panels.side && !this.window && this.school.phase === 'planning') {
      this.openPanel('checklist');   // back to it when nothing else is open
    }
    const old = this.pageOld;
    this.pageOld = false;
    if (old && this.window) {
      this.drawWindow();
    }
    for (const panel of Object.values(this.panels)) {
      if (panel && (old || (!this.window && performance.now() - panel.drawn > PANEL.refresh && !PANELS[panel.name].still))) {
        this.drawPanel(panel);
      }
    }
  },
});
