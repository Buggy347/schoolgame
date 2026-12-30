// student-menu.js - part of the school game (index.html lists every file).
//  Right-click a student: a small menu next to them, with what the principal
//  can do. A new action is one more entry in STUDENT_ACTIONS.

const GREET = { mood: 2.5, days: 3, reach: 1.8, stop: 4.5 };   // stop: they wait when the principal is this close (tiles)

// label(school, s);  show(school, s): is it there now? (optional);  can(school, s): can it be clicked? (optional);  run(school, s)
const STUDENT_ACTIONS = [
  { label: (school, s) => 'Address Issue: ' + PROBLEMS[school.problemOf(s).kind].label, show: (school, s) => !!school.problemOf(s),
    run: (school, s) => school.respondTo(school.problemOf(s), true) },
  { label: (school, s) => (s.greeted === school.day ? 'Greeted today' : 'Greet'), can: (school, s) => s.greeted !== school.day,
    run: (school, s) => school.greetStudent(s) },
];

Object.assign(SchoolScene.prototype, {

  // The student under a place on the map (in pixels), or null.
  studentAt(at) {
    const p = this.personAt(at);
    return p && !p.role && !p.visitor ? p : null;
  },

  // ----- SAYING HELLO -----

  greetStudent(s) {
    const me = this.principal;
    me.going = null;
    me.greeting = s.id;
    me.path = [];
    me.lookAgain = 0;
    this.followStudent(s);
    if (me.path.length > 0) {
      me.ordered = true;
      this.note(this.speed === 0 ? 'The principal says hello when you unpause' : 'The principal walks over to ' + s.first);
    } else if (!this.isNextTo(me, s)) {
      me.greeting = null;
      this.note('The principal can\'t get there');
    }
  },
  isNextTo(a, b) {
    const roomA = this.roomIdAt[this.tileIndex(a.tileX, a.tileY)];
    const roomB = this.roomIdAt[this.tileIndex(b.tileX, b.tileY)];
    return Math.hypot(a.x - b.x, a.y - b.y) <= GREET.reach * TILE_SIZE && (roomA === roomB || !roomA || !roomB);
  },
  followStudent(s) {
    this.keepUp(this.principal, this.tileIndex(s.tileX, s.tileY));
  },
  updateGreeting() {
    const me = this.principal;
    if (!me.greeting) {
      return;
    }
    const s = this.personById(me.greeting);
    if (!s || !s.here) {
      me.greeting = null;
      return;
    }
    if (!this.isNextTo(me, s)) {
      this.followStudent(s);
      return;
    }
    me.path = [];
    me.greeting = null;
    s.greeted = this.day;
    this.remember(s, 'The principal said hello', GREET.mood, GREET.days);
    me.facing = Math.atan2(s.y - me.y, s.x - me.x) + Math.PI / 2;
    if (s.path.length === 0 && !s.seat) {
      s.facing = me.facing + Math.PI;
    }
    this.sayHello(me, 'Hello, ' + s.first + '!');
  },
  // A line over someone's head, for a moment.
  sayHello(person, text) {
    if (this.speed > 0 && this.speed <= 4) {
      const label = uiText(this, person.x, person.y - 26, text, 'body', { plain: true, color: '#2e222f', backgroundColor: '#ffffff', padding: { x: 6, y: 2 } })
        .setOrigin(0.5, 1).setDepth(9).setScale(1 / this.viewZoom());
      this.tweens.add({ targets: label, y: label.y - 14, alpha: 0, delay: 900, duration: 700, onComplete: () => label.destroy() });
    }
  },
});

Object.assign(UIScene.prototype, {

  openStudentMenu(s) {
    this.closeStudentMenu();
    const school = this.school;
    const width = 210;
    const menu = this.add.container(0, 0).setDepth(170);
    const back = this.add.rectangle(0, 0, width, 10, THEME.color.panel, 0.96).setOrigin(0, 0).setStrokeStyle(1, THEME.color.windowEdge).setInteractive();
    menu.add([back, fitPlain(uiText(this, 9, 6, '', 'panelTitle', { plain: true, color: '#ffffff' }), school.nameOf(s), width - 18),
      uiText(this, 9, 25, GRADE_NAMES[s.grade].one + ' · mood ' + Math.round(s.mood), 'small', { color: THEME.color.dim })]);
    let y = 45;
    for (const action of STUDENT_ACTIONS.filter((a) => !a.show || a.show(school, s))) {
      const can = !action.can || action.can(school, s);
      const button = uiButton(this, 8, y, action.label(school, s), () => {
        if (can) {
          this.closeStudentMenu();
          action.run(school, s);
        }
      }, { size: 'normal', width: width - 16, align: 'left', pad: { x: 8, y: 3 }, paint: can ? 'normal' : 'locked' });
      menu.add(button);
      y += button.height + 4;
    }
    y += 4;
    back.setSize(width, y);
    back.input.hitArea.setSize(width, y);
    this.studentMenu = Object.assign(menu, { student: s, wide: width, tall: y, issue: school.problemOf(s) });
    this.updateStudentMenu();
  },
  // Returns true if there was one.
  closeStudentMenu() {
    if (!this.studentMenu) {
      return false;
    }
    this.studentMenu.destroy();
    this.studentMenu = null;
    return true;
  },
  // Every frame: it stays next to the student.
  updateStudentMenu() {
    const menu = this.studentMenu;
    if (!menu) {
      return;
    }
    const s = menu.student;
    if (!s.here || this.window || this.menuOpen) {
      this.closeStudentMenu();
      return;
    }
    if (menu.issue !== this.school.problemOf(s)) {
      this.openStudentMenu(s);   // an issue began or ended
      return;
    }
    const view = this.school.cameras.main.worldView;
    const zoom = this.school.viewZoom();
    const x = (s.x - view.x) * zoom;
    const y = (s.y - view.y) * zoom;
    const side = x + 22 + menu.wide > VIEW_WIDTH - 6 ? x - 22 - menu.wide : x + 22;
    menu.setPosition(Math.round(clamp(side, 6, VIEW_WIDTH - menu.wide - 6)), Math.round(clamp(y - 20, TOP_BAR.height + 6, this.bottomTop - menu.tall - 6)));
  },
});

TIME_STEPS.push('updateGreeting');
CONTROLS.splice(5, 0, ['Right-click a student', 'Greet them, or address their issue']);
