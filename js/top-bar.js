// top-bar.js - part of the school game (index.html lists every file).
//  The bar at the top: the Menu button, the speed buttons, the day and time,
//  and how the students are doing. Under it: what's wrong, and short notes.
//  (Methods of the UI scene.)

const TOP_BAR = { height: 40, noteTime: 3000 };   // noteTime: how long a note shows, in ms

Object.assign(UIScene.prototype, {

  makeTopBar() {
    // (Clickable, so a click on the bar doesn't reach the map.)
    this.add.rectangle(0, 0, VIEW_WIDTH, TOP_BAR.height, THEME.color.panel, 0.9).setOrigin(0, 0).setInteractive();

    // The Menu button does the same as Esc. (In fullscreen the browser uses
    // Esc itself, to leave fullscreen.)
    let x = 8;
    const menu = uiButton(this, x, 7, 'Menu', () => this.openMenu());
    x += menu.width + 14;

    this.speedButtons = GAME_SPEEDS.map((choice) => {
      const button = uiButton(this, x, 7, choice.label, () => this.school.setSpeed(choice.speed));
      x += button.width + THEME.gap;
      return { button: button, speed: choice.speed };
    });

    const middle = TOP_BAR.height / 2;
    this.clockLabel = uiText(this, x + 12, middle, '', 'heading').setOrigin(0, 0.5);
    this.studentLabel = uiText(this, VIEW_WIDTH - 12, middle, '', 'body').setOrigin(1, 0.5);

    const onMap = { backgroundColor: '#2e222fe6', padding: { x: 10, y: 5 } };
    this.troubleLabel = uiText(this, VIEW_WIDTH - 8, TOP_BAR.height + 8, '', 'panelTitle', onMap).setOrigin(1, 0);
    this.noteLabel = uiText(this, VIEW_WIDTH / 2, TOP_BAR.height + 60, '', 'body', onMap).setOrigin(0.5, 0).setVisible(false);
  },

  // Every frame. (The texts and buttons only redraw when something changed.)
  updateTopBar() {
    const school = this.school;
    for (const b of this.speedButtons) {
      paintButton(b.button, b.speed === school.speed ? 'picked' : 'normal');
    }
    this.clockLabel.setText('Day ' + school.day + ' · ' + clockText(school.minute));
    this.studentLabel.setText(school.studentSummary());
    const trouble = school.studentTrouble();
    this.troubleLabel.setText(trouble).setVisible(trouble !== '');
  },

  // A short message in the middle, gone after a few seconds.
  showNote(text) {
    this.noteLabel.setText(text).setVisible(true);
    if (this.noteTimer) {
      this.noteTimer.remove();
    }
    this.noteTimer = this.time.delayedCall(TOP_BAR.noteTime, () => this.noteLabel.setVisible(false));
  },
});
