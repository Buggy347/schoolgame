// tools/browser.js - part of the school game's test tools.
//  Starts a hidden Chrome (or Edge), opens the game in it, and lets a test
//  run code in the page, click, press keys and take pictures. Needs Node 18
//  or newer, and nothing to install.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
process.setMaxListeners(0);   // (many browsers in one run)

function findBrowser() {
  const places = [
    process.env.CHROME,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  const found = places.find((p) => p && fs.existsSync(p));
  if (!found) {
    throw new Error('Chrome or Edge not found. Set CHROME to its path.');
  }
  return found;
}

// Open the game. opts: uiSize ('normal', 'small', 'smaller'), width, height,
// ratio (real pixels per CSS pixel). Returns a page:
//   run(code or function, ...args)  run it in the game, and get what it returns
//   click(x, y, button), drag(x1, y1, x2, y2), key(name)   in view pixels
//   resize(width, height, ratio)   another window size, while playing
//   shot(file)   a picture; errors: every error the page reported; close()
async function openGame(opts = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'schoolgame-test-'));
  const width = opts.width || 1200;
  const height = opts.height || 864;
  const child = spawn(findBrowser(), [
    '--headless=new', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--mute-audio', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=' + width + ',' + height, '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

  // Chrome talks in JSON messages with a zero byte after each one.
  let nextId = 1;
  const waiting = new Map();
  const errors = [];
  let buffer = '';
  child.stdio[4].setEncoding('utf8');
  child.stdio[4].on('data', (chunk) => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
      const message = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (message.id && waiting.has(message.id)) {
        const { resolve, reject } = waiting.get(message.id);
        waiting.delete(message.id);
        if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
      } else if (message.method === 'Runtime.exceptionThrown') {
        const d = message.params.exceptionDetails;
        errors.push((d.exception && d.exception.description) || d.text);
      } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        errors.push(message.params.args.map((a) => a.value || a.description).join(' '));
      } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        errors.push(message.params.entry.text + ' ' + (message.params.entry.url || ''));
      }
    }
  });
  child.stdio[3].on('error', () => {});
  process.on('exit', () => child.kill());   // (never leave a browser behind)
  child.on('exit', () => {
    for (const w of waiting.values()) w.reject(new Error('The browser closed'));
    waiting.clear();
  });
  let sessionId;
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });

  const { targetInfos } = await send('Target.getTargets');
  const target = targetInfos.find((t) => t.type === 'page');
  sessionId = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId;
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  const setSize = (w, h, ratio = 1) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: ratio, mobile: false, screenWidth: w, screenHeight: h });
  await setSize(width, height, opts.ratio);
  if (opts.uiSize) {
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('schoolgame-options', JSON.stringify({ uiSize: '${opts.uiSize}' })); } catch (e) {}` });
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const page = {
    errors,
    wait,
    async run(code, ...args) {
      const text = typeof code === 'function' ? '(' + code + ')(' + args.map((a) => JSON.stringify(a)).join(',') + ')' : code;
      const r = await send('Runtime.evaluate', { expression: text, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) {
        throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
      }
      return r.result.value;
    },
    // Wait until the code gives something true.
    async until(code, ms = 20000) {
      const stop = Date.now() + ms;
      while (Date.now() < stop) {
        try {
          if (await page.run(code)) return;
        } catch (e) { /* not there yet */ }
        await wait(100);
      }
      throw new Error('Waited too long for: ' + code + (errors.length ? '\n' + errors.join('\n') : ''));
    },
    // At least 60 ms, and until the game drew 2 frames: on a busy computer that takes longer.
    async drawn() {
      await wait(60);
      await page.run(() => new Promise((done) => {
        if (typeof game === 'undefined' || !game.loop) { done(); return; }
        const from = game.loop.frame; const stop = Date.now() + 5000;
        const look = () => { if (game.loop.frame >= from + 2 || Date.now() > stop) done(); else setTimeout(look, 10); };
        look();
      }));
    },
    // Real mouse and keys. (x, y) are view pixels (see settings.js).
    async mouse(type, x, y, button = 'left') {
      const at = await page.run((x, y) => {
        const r = game.canvas.getBoundingClientRect();
        return { x: r.left + x / VIEW_WIDTH * r.width, y: r.top + y / VIEW_HEIGHT * r.height };
      }, x, y);
      const held = { left: 1, right: 2, none: 0 }[button];
      await send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button, buttons: type === 'mouseReleased' ? 0 : held, clickCount: 1 });
      await page.drawn();
    },
    // Make the browser window another size (ratio: real pixels per CSS pixel).
    async resize(w, h, ratio) {
      await setSize(w, h, ratio);
      await wait(1000);
    },
    async click(x, y, button = 'left') {
      await page.mouse('mouseMoved', x, y, 'none');
      await page.mouse('mousePressed', x, y, button);
      await page.mouse('mouseReleased', x, y, button);
    },
    // The mouse wheel (dy: positive is down).
    async wheel(x, y, dy) {
      await page.mouse('mouseMoved', x, y, 'none');
      const at = await page.run((x, y) => { const r = game.canvas.getBoundingClientRect(); return { x: r.left + x / VIEW_WIDTH * r.width, y: r.top + y / VIEW_HEIGHT * r.height }; }, x, y);
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX: 0, deltaY: dy });
      await page.drawn();
    },
    async drag(x1, y1, x2, y2) {
      await page.mouse('mouseMoved', x1, y1, 'none');
      await page.mouse('mousePressed', x1, y1);
      await page.mouse('mouseMoved', x2, y2, 'left');
      await page.mouse('mouseReleased', x2, y2);
    },
    // modifiers: 2 = Ctrl, 8 = Shift.
    async key(key, code, keyCode, modifiers = 0) {
      const text = key.length === 1 && !modifiers ? key : undefined;
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, text, modifiers });
      await page.drawn();
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode, modifiers });
      await page.drawn();
    },
    async shot(file) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    },
    async reload() {
      await send('Page.reload');
      await page.until('typeof game !== "undefined" && !!game && game.isRunning && game.scene.isActive("Start")');
    },
    async close() {
      try { await send('Browser.close'); } catch (e) { /* closing */ }
      await wait(300);
      try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch (e) { /* Chrome still holds it */ }
    },
  };
  await send('Page.navigate', { url: 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/') });
  try {
    await page.until('typeof game !== "undefined" && !!game && game.isRunning && game.scene.isActive("Start")', 60000);
  } catch (e) {
    await page.close();
    throw e;
  }
  return page;
}

module.exports = { openGame, ROOT };
