// top-bar.js - part of the school game (index.html lists every file).
//  The bar at the top: the Menu button, the speed buttons, the date and time,
//  the money, and how happy everyone is. Under it: short notes. (Methods of
//  the UI scene.)

// noteTime: how long a note shows, in ms;  bars: where the approval bars start,
// from the right;  money: where the money ends (well apart from the bars)
const TOP_BAR = { height: 36, noteTime: 3500, bars: 174, money: 200 };
const MONEY_COLORS = { good: '#91db69', bad: '#fca790' };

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

    const middle = TOP_BAR.height / 2;
    this.clockLabel = uiText(this, x + 8, middle, '', 'panelTitle', { color: THEME.color.text }).setOrigin(0, 0.5);

    // The money: building and running the school. A click opens the budget.
    this.moneyLabel = uiText(this, VIEW_WIDTH - TOP_BAR.money, middle, '', 'panelTitle', { plain: true, color: MONEY_COLORS.good }).setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });
    this.moneyLabel.on('pointerdown', () => WINDOWS.budget && this.toggleWindow('budget'));

    // The three groups: a letter and a bar each. A click tells why.
    this.approvalBars = [['students', 'Students'], ['staff', 'Staff'], ['town', 'Town']].map(([key, label], n) => {
      const left = VIEW_WIDTH - TOP_BAR.bars + n * 58;
      const name = uiText(this, left, 3, label, 'small');
      const back = this.add.rectangle(left, 21, 50, 8, 0x3e3546).setOrigin(0, 0);
      const bar = this.add.rectangle(left, 21, 50, 8, 0x1ebc73).setOrigin(0, 0);
      const spot = this.add.rectangle(left, 0, 54, TOP_BAR.height, 0xffffff, 0.001).setOrigin(0, 0).setInteractive({ useHandCursor: true });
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
    this.clockLabel.setText(planning ? 'Planning' : school.dateText() + ' · ' + clockText(school.minute));
    this.moneyLabel.setText(planning ? 'Construction fund ' + moneyText(school.money.construction)
      : 'Building ' + shortMoney(school.money.construction) + '  Running ' + shortMoney(school.money.running));
    this.moneyLabel.setColor(school.money.construction < 0 || school.money.running < 0 ? MONEY_COLORS.bad : MONEY_COLORS.good);
    const shown = !planning && !!school.approval;
    this.moneyLabel.setX(shown ? VIEW_WIDTH - TOP_BAR.money : VIEW_WIDTH - 10);
    this.autoButton.setVisible(this.hasAutoButton());
    this.autoButton.setText('Auto Respond to Incidents: ' + (school.auto ? 'On' : 'Off'));
    paintButton(this.autoButton, school.auto ? 'picked' : 'normal');
    for (const a of this.approvalBars) {
      a.parts.forEach((p) => p.setVisible(shown));
      if (shown) {
        const value = school.approval[a.key];
        a.bar.setSize(Math.max(1, value / 2), 8).setFillStyle(barColor(value));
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
