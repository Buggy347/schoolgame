// hints.js - part of the school game (index.html lists every file).
//  Hints for new players: one short text at a time, at the left above the
//  bottom bar, when it's about to be useful. (Methods of the UI scene.)

// In this order:  when: is it time for it?  done: not needed (any more)?
const HINTS = [
  { key: 'wing', when: (s) => s.phase === 'planning', done: (s) => s.ownWings().length > 0,
    text: 'This empty lot will be your school. Press Construction (B), then Floors, and drag a big box above the path: 36 × 18 tiles is a good start. The roof comes with it.' },
  { key: 'walls', when: (s) => s.phase === 'planning' && s.ownWings().length > 0, done: (s) => ownRooms(s).length >= 6,
    text: 'Now draw walls: all around the edge first (those are free), then rooms along a hallway. Every room needs a door. The outside needs two, well apart (fire exits), one of them near the path. Undo takes back any mistake.' },
  { key: 'uses', when: (s) => s.phase === 'planning' && ownRooms(s).length >= 6, done: (s) => ownRooms(s).filter((r) => r.works).length >= 6,
    text: 'Every kind of room has a tab under Construction. Pick "Zone This Room" and click a closed-in room, then "Auto Furnish" and click it again. The list on the right says which rooms you can\'t open without.' },
  { key: 'staff', when: (s) => s.phase === 'planning' && ownRooms(s).filter((r) => r.works).length >= 6, done: (s) => s.staff.some((p) => p.role === 'teacher'),
    text: 'A school needs people. Open PlusSchool (P): on its Staff page, the yellow rows are vacant jobs. "See applicants" shows who could do each one.' },
  { key: 'schedule', when: (s) => s.phase === 'planning' && s.staff.filter((p) => p.role === 'teacher').length >= 4, done: (s) => s.fullSchedules() > 0,
    text: 'Now the year\'s schedule: PlusSchool (P), Schedule. "Suggest a Master Schedule" sets up all classes (or click an empty spot to do it by hand), then "Assign Students" fills them.' },
  { key: 'open', when: (s) => s.canOpen(), done: (s) => s.phase !== 'planning',
    text: 'Everything on the list is ready. Press Open school when you like your building: from then on, building takes money and time.' },
  { key: 'first', when: (s) => s.phase === 'school', done: (s) => s.day > 2,
    text: 'The first day! Space pauses, 1 to 4 change the speed. Everyone follows the schedule alone. Click a person or a room to know more.' },
  { key: 'problem', when: (s) => s.phase === 'school' && s.problems.length > 0, done: () => false,
    text: 'Something is wrong! Click the round icon on the map, or its line on the left: the principal goes there. Some things then ask you to decide. Or let the principal do it alone: "Auto Respond to Incidents", top left.' },
  { key: 'watch', when: (s) => s.phase === 'school' && s.day >= 2 && s.day <= 4, done: () => false,
    text: 'Students behave better where an adult can see them. Overlays (O), then Trouble: red places need one. Right-click the map to send the principal there, or right-click a student to greet them.' },
  { key: 'trash', when: (s) => s.phase === 'school' && s.day >= 2 && (s.averageDirt() > 12 || s.bins().some((i) => s.isFullBin(i))), done: () => false,
    text: 'Students drop trash. Put trash cans where they walk, eat and work: every room tab under Construction has one. Custodians empty the cans, and what they don\'t get to is still there tomorrow.' },
  { key: 'plus', when: (s) => s.phase === 'school' && s.day >= 3, done: () => false,
    text: 'PlusSchool (P) knows every student: their grades, and why they are what they are. Approval (V) does the same for all three groups.' },
  { key: 'budget', when: (s) => s.phase === 'school' && s.day >= 7 && s.day <= 12, done: () => false,
    text: 'The town votes on next year\'s money on day 17. Until day 12 you can change what you ask for, and see the poll: Budget (M).' },
  { key: 'plan', when: (s) => !!s.draft, done: () => false,
    text: 'After opening day, what you draw is a plan first. Red tiles are places where students could walk into the work: "Close Off the Work" puts fences and temporary walls there, or you draw them yourself. Work in summer needs none.' },
  { key: 'summer', when: (s) => s.phase === 'summer', done: () => false,
    text: 'Summer: four days without students. Crews are twice as fast. Hire who\'s missing, then press Start the school year (N).' },
  { key: 'wear', when: (s) => s.wornSystems().length > 0, done: () => false,
    text: 'Parts of the building are getting old. Construction, then Condition (G) shows which: repair them cheaply for a while, or put a replacement in your plan.' },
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
