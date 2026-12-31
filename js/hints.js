// hints.js - part of the school game (index.html lists every file).
//  Hints for new players: one short text at a time, at the left above the
//  bottom bar, when it's about to be useful. (Methods of the UI scene.)

// In this order:  when: is it time for it?  done: not needed (any more)?
const HINTS = [
  { key: 'wing', when: (s) => s.phase === 'planning', done: (s) => s.ownWings().length > 0,
    text: 'This empty lot will be your school. Under Construction, pick a floor and drag a big box above the path. 36 × 18 tiles is a good start.' },
  { key: 'walls', when: (s) => s.phase === 'planning' && s.ownWings().length > 0, done: (s) => ownRooms(s).length >= 6,
    text: 'Now draw walls. Start with the outside edge, because those walls are free. Then make rooms along a hallway and give each one a door. You can plan the rooms first: drag boxes with Room and Wing Zoning (Z).' },
  { key: 'uses', when: (s) => s.phase === 'planning' && ownRooms(s).length >= 6, done: (s) => ownRooms(s).filter((r) => r.works).length >= 6,
    text: 'Tell the game what each room is for. Open Room and Wing Zoning (Z), pick a kind of room and click a room. The list at the top right shows what it needs, and "Auto Furnish" puts it in.' },
  { key: 'staff', when: (s) => s.phase === 'planning' && ownRooms(s).filter((r) => r.works).length >= 6, done: (s) => s.staff.some((p) => p.role === 'teacher'),
    text: 'Your school needs people. Open PlusSchool (P) and go to Staff. Yellow rows are jobs nobody does yet.' },
  { key: 'schedule', when: (s) => s.phase === 'planning' && s.staff.filter((p) => p.role === 'teacher').length >= 4, done: (s) => s.fullSchedules() > 0,
    text: 'Students need a schedule. Open PlusSchool (P) and go to Schedule. Press "Auto Populate New Master Schedule".' },
  { key: 'open', when: (s) => s.canOpen(), done: (s) => s.phase !== 'planning',
    text: 'Everything on the list is done! Press Open School when you\'re happy with your building. After that, building takes time and money.' },
  { key: 'first', when: (s) => s.phase === 'school', done: (s) => s.day > 1 || s.year > 1,
    text: 'This is your first day! Press Space to pause. Click a person or a room to learn more.' },
  { key: 'problem', when: (s) => s.phase === 'school' && s.problems.length > 0, done: () => false,
    text: 'Something is wrong! Click its mark on the map to send the principal. You can click more than one. They go in line.' },
  { key: 'email', when: (s) => s.phase === 'school' && s.openEmails().length > 0, done: () => false,
    text: 'You have mail! The red number shows how many people wait for an answer. Press E, and pick one of three answers. Do it before the next evening.' },
  { key: 'watch', when: (s) => s.phase === 'school' && s.day >= 2 && s.day <= 4, done: () => false,
    text: 'Students behave better when an adult can see them. Press O and pick Supervision. Red places need an adult.' },
  { key: 'trash', when: (s) => s.phase === 'school' && s.day >= 2 && (s.averageDirt() > 12 || s.bins().some((i) => s.isFullBin(i))), done: () => false,
    text: 'Students drop trash. Put trash cans where they walk and eat. Custodians empty them.' },
  { key: 'plus', when: (s) => s.phase === 'school' && s.day >= 3, done: () => false,
    text: 'Want to know why a grade is low? Open PlusSchool (P) and click a student. Press V to see why people are happy or unhappy.' },
  { key: 'budget', when: (s) => s.phase === 'school' && s.day >= 7 && s.day <= 12, done: () => false,
    text: 'The town votes on your budget on day 17. Press M to choose how much to ask for. You can change it until day 12.' },
  { key: 'plan', when: (s) => !!s.draft, done: () => false,
    text: 'You are drawing a plan. Nothing is built until you start the work. (Furniture needs no plan: movers bring it after school.) Red tiles are gaps, and "Close Off the Work" fixes them.' },
  { key: 'summer', when: (s) => s.phase === 'summer', done: () => false,
    text: 'It\'s summer, and the building is empty. Crews work twice as fast now. Hire who you need, then press N to start the year.' },
  { key: 'wear', when: (s) => s.wornSystems().length > 0, done: () => false,
    text: 'Parts of your building are getting old. Press G to see which ones. A repair is cheap, but a replacement lasts longer.' },
];
function ownRooms(school) {
  return Object.values(school.rooms);
}

Object.assign(UIScene.prototype, {

  updateHints() {
    const now = performance.now();
    if (now < (this.hintNext || 0)) {
      return;
    }
    this.hintNext = now + 500;
    const school = this.school;
    const seen = school.hintsSeen;
    if (this.hint && (seen.includes(this.hint.key) || this.hint.done(school) || !options.hints)) {
      this.closeHint();
    }
    if (!this.hint && options.hints && !this.window && !this.menuOpen) {
      const next = HINTS.find((h) => !seen.includes(h.key) && h.when(school) && !h.done(school));
      if (next) {
        this.showHint(next);
      }
    }
    if (this.hint) {
      // Out of the way of the build panel.
      this.hintBox.setY(this.bottomTop - this.hintBox.boxHeight - 8 - this.bottomPanelHeight());
    }
  },

  showHint(hint) {
    if (this.hint) {
      this.hintBox.destroy();
    }
    this.hint = hint;
    const width = 290;
    const box = this.hintBox = this.add.container(8, 0).setDepth(95);
    const back = this.add.rectangle(0, 0, width, 10, THEME.color.panel, 0.95).setOrigin(0, 0).setStrokeStyle(1, 0x8fd3ff).setInteractive();
    const text = uiText(this, 10, 8, hint.text, 'body', { plain: true, wordWrap: { width: width - 20 } });
    const y = text.height + 14;
    const ok = uiButton(this, 10, y, 'Got it', () => this.closeHint(), { size: 'small' });
    const no = uiButton(this, 20 + ok.width, y, 'No more hints', () => { setOption('hints', false); this.closeHint(); }, { size: 'small' });
    box.boxHeight = y + ok.height + 8;
    back.setSize(width, box.boxHeight);
    back.input.hitArea.setSize(width, box.boxHeight);
    box.add([back, text, ok, no]);
    box.setY(VIEW_HEIGHT);
    this.hintNext = 0;
  },
  closeHint() {
    if (this.hint) {
      this.school.hintsSeen.push(this.hint.key);
      this.hintBox.destroy();
      this.hint = null;
    }
  },
});

Object.assign(SchoolScene.prototype, {
  startHints() {
    this.hintsSeen = [];   // the keys of hints that were shown
  },
});
NEW_GAME_STEPS.push('startHints');
SAVED.push('hintsSeen');
