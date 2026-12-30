// top-bar.js - part of the school game (index.html lists every file).
//  The bar at the top: the Menu button, the speed buttons, the date and time,
//  and how happy everyone is. The second row: the money. Under it: short
//  notes. (Methods of the UI scene.)

// row: the height of the first row;  height: both rows;  noteTime: how long a note
// shows, in ms;  bars: how far each approval bar is from the next
const TOP_BAR = { row: 36, height: 63, noteTime: 3500, bars: 100 };
const MONEY_COLORS = { good: '#91db69', bad: '#fca790' };
// The money boxes, from the left. planning: true: also before opening day.
const MONEY_BOXES = [
  { label: 'Operating Budget', amount: (school) => school.yearBudget, bad: (school) => school.yearBudget < 0 },
  { label: 'Current Year Expenditures', amount: (school) => school.spentThisYear(), bad: (school) => school.money.running < 0 },
  { label: 'New Construction Budget', amount: (school) => school.money.construction, bad: (school) => school.money.construction < 0, planning: true },
];

Object.assign(UIScene.prototype, {

  makeTopBar() {
    // (Clickable, so a click on the bar doesn't reach the map.)
    this.add.rectangle(0, 0, VIEW_WIDTH, TOP_BAR.height, THEME.color.panel, 0.92).setOrigin(0, 0).setInteractive();

    // The Menu button does the same as Esc. (In fullscreen the browser uses
    // Esc itself, to leave fullscreen.)
    const small = { size: 'small', pad: { x: 6, y: 4 } };
    let x = 6;
    const menu = uiButton(this, x, 6, 'Menu', () => this.openMenu(), small);
    x += menu.width + 8;
    this.speedButtons = GAME_SPEEDS.map((choice) => {
      const button = uiButton(this, x, 6, choice.label, () => this.school.setSpeed(choice.speed), small);
      x += button.width + 3;
      return { button: button, speed: choice.speed };
    });

    const middle = TOP_BAR.row / 2;
    this.clockLabel = uiText(this, x + 8, middle, '', 'panelTitle', { color: THEME.color.text }).setOrigin(0, 0.5);

    // The money: a box for each amount, next to each other. A click opens the budget.
    const wide = this.moneyWide = Math.min(280, (VIEW_WIDTH - 12 - 2 * 6) / 3);
    const tall = TOP_BAR.height - TOP_BAR.row - 4;
    this.moneyBoxes = MONEY_BOXES.map((def) => {
      const back = this.add.rectangle(0, 0, wide, tall, 0x3e3546).setOrigin(0, 0).setStrokeStyle(1, 0x625565).setInteractive({ useHandCursor: true });
      back.name = def.label;
      back.on('pointerdown', () => WINDOWS.budget && this.school.phase !== 'planning' && this.toggleWindow('budget'));
      const name = uiText(this, 8, tall / 2, def.label, 'small').setOrigin(0, 0.5);
      const amount = uiText(this, wide - 8, tall / 2, '', 'panelTitle', { plain: true }).setOrigin(1, 0.5);
      return { def: def, amount: amount, box: this.add.container(0, TOP_BAR.row, [back, name, amount]) };
    });

    // The three groups: a name and a bar each. A click tells why.
    this.approvalBars = [['students', 'Student Approval'], ['staff', 'Staff Approval'], ['town', 'Town Approval']].map(([key, label], n) => {
      const left = VIEW_WIDTH - (3 - n) * TOP_BAR.bars;
      const name = uiText(this, left, 3, label, 'small');
      const back = this.add.rectangle(left, 21, 92, 8, 0x3e3546).setOrigin(0, 0);
      const bar = this.add.rectangle(left, 21, 92, 8, 0x1ebc73).setOrigin(0, 0);
      const spot = this.add.rectangle(left, 0, 96, TOP_BAR.row, 0xffffff, 0.001).setOrigin(0, 0).setInteractive({ useHandCursor: true });
      spot.on('pointerdown', () => WINDOWS.approval && this.toggleWindow('approval', { group: key }));
      return { key: key, parts: [name, back, bar, spot], bar: bar };
    });

    // Under the bar at the left: the overlays, and autorespond, on or off. The
    // list of problems comes under them (see alerts.js).
    this.makeOverlayButton();   // see overlays.js
    this.autoButton = uiButton(this, this.overlayButton.x + this.overlayButton.width + 6, TOP_BAR.height + 7, 'Auto Respond to Incidents: Off', () => this.school.setAuto(!this.school.auto),
      { size: 'normal', pad: { x: 10, y: 5 } }).setDepth(91);

    const onMap = { backgroundColor: '#2e222fe6', padding: { x: 10, y: 5 }, align: 'center' };
    this.noteLabel = uiText(this, VIEW_WIDTH / 2, TOP_BAR.height + 40, '', 'body', onMap).setOrigin(0.5, 0).setVisible(false).setDepth(200);
  },

  // Every frame. (The texts and buttons only redraw when something changed.)
  updateTopBar() {
    const school = this.school;
    for (const b of this.speedButtons) {
      paintButton(b.button, b.speed === school.speed ? 'picked' : 'normal');
    }
    const planning = school.phase === 'planning';
    this.clockLabel.setText(planning ? 'Planning Stage' : school.dateText() + ' · ' + clockText(school.minute));
    // (Before opening day there's only money to build with.)
    let x = 6;
    for (const m of this.moneyBoxes) {
      const there = !planning || !!m.def.planning;
      m.box.setVisible(there);
      if (there) {
        m.box.setX(x);
        x += this.moneyWide + 6;
        m.amount.setText(moneyText(m.def.amount(school))).setColor(m.def.bad(school) ? MONEY_COLORS.bad : MONEY_COLORS.good);
      }
    }
    const shown = !planning && !!school.approval;
    this.autoButton.setVisible(this.hasAutoButton());
    this.autoButton.setText('Auto Respond to Incidents: ' + (school.auto ? 'On' : 'Off'));
    paintButton(this.autoButton, school.auto ? 'picked' : 'normal');
    for (const a of this.approvalBars) {
      a.parts.forEach((p) => p.setVisible(shown));
      if (shown) {
        const value = school.approval[a.key];
        a.bar.setSize(Math.max(1, value * 0.92), 8).setFillStyle(barColor(value));
      }
    }
  },

  hasAutoButton() {
    return this.school.phase === 'school' || this.school.phase === 'summer';
  },

  // A short message in the middle, gone after a few seconds.
  showNote(text) {
    this.noteLabel.setText(shortMessage(text)).setVisible(true);
    if (this.noteTimer) {
      this.noteTimer.remove();
    }
    this.noteTimer = this.time.delayedCall(TOP_BAR.noteTime, () => this.noteLabel.setVisible(false));
  },
});
