// tools/play-test.js - tests the school game by playing it in a hidden Chrome.
//  Run it:  node tools/play-test.js            every test
//           node tools/play-test.js rooms save only tests with these names
//           add --shots to keep pictures (in screenshots/)
//  The tests are in tools/tests/*.js: each file exports { 'name': async (page, check) => ... }.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { openGame, ROOT } = require('./browser.js');

const HELPERS = fs.readFileSync(path.join(__dirname, 'test-helpers.js'), 'utf8').replace('const T =', 'var T =');

async function main() {
  const args = process.argv.slice(2);
  const shots = args.includes('--shots');
  const wanted = args.filter((a) => !a.startsWith('--'));
  const folder = path.join(__dirname, 'tests');
  const tests = [];
  for (const file of fs.readdirSync(folder).sort()) {
    for (const [name, run] of Object.entries(require(path.join(folder, file)))) {
      if (wanted.length === 0 || wanted.some((w) => name.includes(w) || file.includes(w))) {
        tests.push([name, run]);
      }
    }
  }
  // Several at once, each in its own browser. Tests marked "alone" (they
  // measure speed) wait until the others are done.
  let failed = 0;
  const runOne = async ([name, run]) => {
    const started = Date.now();
    const problems = [];
    const notes = [];
    let page;
    try {
      page = await openGame(run.options || {});
      await page.run(HELPERS);
      page.picture = async (file) => {
        if (shots) {
          await page.wait(250);
          await page.shot(path.join(ROOT, 'screenshots', file + '.png'));
        }
      };
      page.report = (text) => notes.push(text);
      const check = (ok, text) => { if (!ok) problems.push(text); };
      if (!run.ownStart) {
        await page.run('game.scene.getScene("Start").startNew()');
        await page.until('T.s && T.s.scene.isActive() && T.ui.ready');
        await page.run('T.s.noAutosave = true');
      }
      await run(page, check);
      problems.push(...page.errors.map((e) => 'Error on the page: ' + e));
    } catch (e) {
      problems.push(e.message, ...((page && page.errors) || []));
    }
    if (page) {
      await page.close();
    }
    failed += problems.length > 0 ? 1 : 0;
    console.log((problems.length ? 'FAILED  ' : 'ok      ') + name + '  (' + ((Date.now() - started) / 1000).toFixed(1) + ' s)' +
      problems.concat(notes).map((p) => '\n          ' + p).join(''));
  };
  const together = tests.filter(([, run]) => !run.alone);
  let next = 0;
  const worker = async () => {
    while (next < together.length) {
      await runOne(together[next++]);
    }
  };
  const atOnce = Math.max(1, Math.min(6, Math.floor(os.cpus().length / 2)));
  await Promise.all(Array.from({ length: atOnce }, worker));
  for (const test of tests.filter(([, run]) => run.alone)) {
    await runOne(test);
  }
  console.log(failed ? failed + ' of ' + tests.length + ' tests failed.' : 'All ' + tests.length + ' tests passed.');
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
