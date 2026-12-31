// alerts.js - part of the school game (index.html lists every file).
//  News, and questions for the player.
//   - News: a line that shows for a while on the left (a click goes to the
//     place), and stays in PlusSchool's list.
//   - Questions: a window with a text and one or more answers. The school
//     stands still until it's answered. What each kind asks is in QUESTIONS.

const NEWS = { keep: 60, show: 9000 };   // how many are kept; how long one shows, in ms

// kind -> { title(school, args), text(school, args), causes(school, args) (a
//   list to show, optional), draw(page, args, y) (more, optional; returns y),
//   options(school, args): [{ label, text, safe: true (what autorespond
//   picks), can: false (greyed out), run() }] }
const QUESTIONS = {};

Object.assign(SchoolScene.prototype, {

  startNews() {
    this.news = [];        // { date, text, tone ('good', 'bad', 'plain'), at: { x, y } or null }
    this.questions = [];   // waiting for an answer: { kind, args }
  },

  addNews(text, tone = 'plain', at = null) {
    this.news.unshift({ date: this.shortDate(), text: text, tone: tone, at: at });
    this.news.length = Math.min(this.news.length, NEWS.keep);
    const ui = this.scene.get('UI');
    if (ui && ui.ready) {
      ui.showNews(this.news[0]);
    }
  },

  ask(kind, args = {}) {
    this.questions.push({ kind: kind, args: args });
  },
  asking() {
    return this.questions.length > 0;
  },

  // Answer the question in front with one of its options.
  answer(option) {
    this.questions.shift();
    option.run();
  },
  // Answer it like autorespond would. choose(question, options): pick another way.
  answerSafely(choose) {
    const q = this.questions[0];
    const options = QUESTIONS[q.kind].options(this, q.args);
    const open = options.filter((o) => o.can !== false);
    this.answer((choose && choose(q, open)) || open.find((o) => o.safe) || open[open.length - 1]);
  },

  windowClosed() { /* the next question opens by itself (updateAlerts) */ },
});

NEW_GAME_STEPS.unshift('startNews');

// ----- THE QUESTION WINDOW -----

WINDOWS.question = {
  width: 470,
  height: 420,
  mustAnswer: true,
  title: (args, school) => { const q = school.questions[0]; return q ? QUESTIONS[q.kind].title(school, q.args) : ''; },
  draw(page, args, school) {
    const q = school.questions[0];
    if (!q) {
      return;
    }
    const def = QUESTIONS[q.kind];
    const width = page.width - 32;
    let y = 46;
    const text = page.words(16, y, width, def.text(school, q.args));
    y += text.height + 10;
    if (def.causes) {
      y = page.causes(16, y, width, def.causes(school, q.args), 9) + 8;
    }
    if (def.draw) {
      y = def.draw(page, q.args, y);
    }
    for (const option of def.options(school, q.args)) {
      const can = option.can !== false;
      const button = page.button(16, y, option.label, () => {
        page.ui.closeWindow(true);
        school.answer(option);
      }, { size: 'normal', locked: !can, stay: true, width: option.text ? undefined : 160 });
      if (option.text) {
        const note = page.words(16, y + button.height + 1, width, option.text, 'small', { color: THEME.color.dim });
        y += note.height + 4;
      }
      y += button.height + 7;
    }
    // Fit the window to what's in it.
    page.ui.window.win.fit(y + 8);
  },
};

// ----- NEWS ON THE SCREEN -----

Object.assign(UIScene.prototype, {

  showNews(item) {
    this.newsLines = this.newsLines || [];
    this.newsLines.unshift({ item: item, until: performance.now() + NEWS.show });
    this.newsLines.length = Math.min(this.newsLines.length, 5);
    this.sideOld = true;
  },

  // The list on the left: what's wrong now, then the latest news.
  updateAlerts() {
    if (this.school.asking() && !this.window && !this.menuOpen) {
      this.openWindow('question');
    }
    const now = performance.now();
    if (now < (this.sideNext || 0) && !this.sideOld) {
      return;
    }
    this.sideNext = now + 400;
    this.sideOld = false;
    this.newsLines = (this.newsLines || []).filter((n) => n.until > now);
    const lines = this.sideLines().concat(this.newsLines.map((n) => ({
      text: n.item.text, color: { good: '#91db69', bad: '#fca790', plain: '#c7dcd0' }[n.item.tone], at: n.item.at,
    })));
    // (It ends above the hint, the build panel and the line about the picked tool.)
    const line = this.school.tool ? this.toolHint.height + 6 : 0;
    const under = Math.min(this.hint ? this.hintBox.y : this.bottomTop, this.bottomTop - this.bottomPanelHeight() - line);
    const key = JSON.stringify([under, this.sideTop(), lines.map((l) => [l.text, l.color])]);
    if (key === this.sideKey) {
      return;   // nothing new
    }
    this.sideKey = key;
    (this.sideTexts || []).forEach((t) => t.destroy());
    let y = this.sideTop();
    let full = false;
    this.sideTexts = lines.map((l, n) => {
      if (full) {
        return null;
      }
      const label = uiText(this, 6, y, l.text, 'small', { plain: true, color: l.color, backgroundColor: '#2e222fd9', padding: { x: 7, y: 3 },
        wordWrap: { width: 250 } }).setDepth(90);
      if (y + label.height + (n < lines.length - 1 ? 24 : 0) > under - 4) {
        full = true;   // no room for more
        return label.setText('...and ' + (lines.length - n) + ' more');
      }
      y += label.height + 3;
      if (l.at || l.action) {
        label.setInteractive({ useHandCursor: true }).on('pointerdown', () => (l.action ? l.action(this) : this.goTo(l.at)));
      }
      return label;
    }).filter((label) => label);
  },

  // Lines about right now: { text, color, at, action }. (problems.js adds its own.)
  sideLines() {
    const school = this.school;
    if (school.phase === 'planning' || school.phase === 'over') {
      return [];
    }
    const lines = [];
    for (const source of SIDE_SOURCES) {
      lines.push(...source(school, this));
    }
    return lines;
  },

  // Move the camera to a tile.
  goTo(at) {
    if (at) {
      this.school.cameras.main.centerOn(this.school.tileCenter(at.x), this.school.tileCenter(at.y));
    }
  },
});

// What the list on the left shows about right now: functions(school, ui).
const SIDE_SOURCES = [
  (school) => school.studentTrouble().map((text) => ({ text: text, color: '#fca790' })),
  (school) => (school.phase === 'school' && school.day <= 2 ? school.scheduleProblems().map((text) => ({ text: text, color: '#f9c22b' })) : []),
  // What a school that's open still lacks.
  (school) => school.fireExits().filter((b) => !b.safe).map((b) => ({
    text: b.doors.length === 0 ? 'A building has no outside door' : 'A building needs a second fire exit, ' + FIRE_EXITS.apart + ' tiles from the first', color: '#f9c22b',
    at: { x: school.tileX(b.tiles[0]), y: school.tileY(b.tiles[0]) },
  })),
  (school) => (school.kitchenFrom > 1 && school.roomsFor('kitchen').length === 0
    ? [{ text: school.hasKitchen() ? 'New: from year ' + school.kitchenFrom + ' on, lunch needs a kitchen' : 'No kitchen: nobody gets lunch', color: '#f9c22b', action: (ui) => ui.openBuildAt('kitchen') }] : []),
  (school) => {
    const without = school.phase === 'school' ? school.studentsWithoutLocker() : 0;
    return without > 0 ? [{ text: counted(without, 'student has', 'students have') + ' no locker', color: '#f9c22b', action: (ui) => ui.openItem('locker') }] : [];
  },
];

SAVED.push('news', 'questions');
