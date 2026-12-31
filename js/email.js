// email.js - part of the school game (index.html lists every file).
//  The principal's email: what comes in, answering it, and the window. What
//  each one says and does: EMAILS in data/emails.js. (Methods of the school
//  scene.)
//
//  this.emails: [{ id, kind, from (a name), about (who that is), students (ids),
//    teacher (an id or null), period, text, date, day (dayNumber it came),
//    minute, read, answer (the number of the option, or null), late (true: nobody
//    answered in time) }], the newest first

Object.assign(SchoolScene.prototype, {

  startEmails() {
    this.emails = [];
    this.nextEmailId = 1;
    this.emailLast = {};   // kind -> the dayNumber it came last
  },

  // The ones that still need an answer.
  openEmails() {
    return this.emails.filter((e) => e.answer === null && !e.late);
  },

  // ----- WHO WRITES -----

  // A student who fits, or null.
  emailStudent(test) {
    const fits = this.students.filter((s) => !s.absent && (!test || test(s)));
    return fits.length > 0 ? { students: [pick(fits).id] } : null;
  },
  // A student with one of their classes. (worst: the class with the lowest grade)
  emailClass(test, worst) {
    const found = this.emailStudent((s) => (!test || test(s)) && this.lessonsOf(s).some((l) => l.teacher));
    if (!found) {
      return null;
    }
    const s = this.personById(found.students[0]);
    const lessons = this.lessonsOf(s).filter((l) => l.teacher);
    const grade = (l) => { const c = s.courses[l.subject]; return c && c.grade !== null ? c.grade : 100; };
    const lesson = worst ? lessons.sort((a, b) => grade(a) - grade(b))[0] : pick(lessons);
    return { students: found.students, teacher: lesson.teacher, period: lesson.period };
  },
  emailTeacher(test) {
    const fits = this.staff.filter((p) => p.role === 'teacher' && !(p.off > 0) && !this.startsTomorrow(p) && (!test || test(p)));
    return fits.length > 0 ? { students: [], teacher: pick(fits).id } : null;
  },

  // ----- COMING IN -----

  updateEmails(ms) {
    if (this.phase !== 'school') {
      return;
    }
    if (this.auto) {
      const e = this.openEmails().find((o) => o.day < this.dayNumber() || this.minute > o.minute + EMAIL_RULES.auto);
      if (e) {
        this.answerEmail(e, EMAILS[e.kind].options.findIndex((o) => o.safe));
      }
    }
    const rules = EMAIL_RULES;
    if (this.minute < rules.from || this.minute > rules.to) {
      return;
    }
    const perDay = rules.perDay + this.students.length * rules.perStudent;
    if (chance(perDay * ms / TIME.msPerMinute / (rules.to - rules.from))) {
      this.newEmail();
    }
  },

  // One of any kind that fits now. Returns it, or null.
  newEmail() {
    const recent = (kind) => this.dayNumber() - (this.emailLast[kind] === undefined ? -99 : this.emailLast[kind]) < EMAIL_RULES.again;
    const kinds = Object.keys(EMAILS).filter((kind) => !recent(kind)).map((kind) => [kind, EMAILS[kind].weight(this)]).filter(([, w]) => w > 0);
    let roll = Math.random() * kinds.reduce((sum, [, w]) => sum + w, 0);
    const found = kinds.find(([, w]) => (roll -= w) < 0);
    return found ? this.sendEmail(found[0]) : null;
  },

  sendEmail(kind, given) {
    const def = EMAILS[kind];
    const made = given || def.make(this);
    if (!made || this.openEmails().length >= EMAIL_RULES.open) {
      return null;
    }
    const student = made.students[0] ? this.personById(made.students[0]) : null;
    const teacher = made.teacher ? this.personById(made.teacher) : null;
    const from = def.from === 'parent' ? pick(FIRST_NAMES) + ' ' + student.last : this.nameOf(def.from === 'teacher' ? teacher : student);
    const e = {
      id: this.nextEmailId++, kind: kind, from: from,
      about: def.from === 'parent' ? 'parent of ' + this.nameOf(student) : def.from === 'teacher' ? 'teacher of ' + teacher.main : GRADE_NAMES[student.grade].one.toLowerCase(),
      students: made.students, teacher: made.teacher || null, period: made.period || 0,
      text: def.text(this, { student: student, teacher: teacher }), date: this.shortDate(), day: this.dayNumber(), minute: this.minute, read: false, answer: null, late: false,
    };
    this.emails.unshift(e);
    // (The oldest go, but never one that still waits.)
    const done = this.emails.filter((o) => o.answer !== null || o.late);
    const drop = done.slice(Math.max(0, done.length - (this.emails.length - EMAIL_RULES.keep)));
    if (this.emails.length > EMAIL_RULES.keep) {
      this.emails = this.emails.filter((o) => !drop.includes(o));
    }
    this.emailLast[kind] = this.dayNumber();
    this.count('emails');
    return e;
  },

  // ----- ANSWERING -----

  // What applyEffects needs to know (see problems.js).
  emailCase(e, label) {
    return { kind: null, label: label, students: e.students, teacher: e.teacher, period: e.period, at: null };
  },
  answerEmail(e, n) {
    if (e.answer !== null || e.late) {
      return;
    }
    const option = EMAILS[e.kind].options[n];
    e.answer = n;
    e.read = true;
    this.count('answered');
    this.applyEffects(option.effects, this.emailCase(e, option.memory || 'An email about ' + EMAILS[e.kind].about));
  },

  // Every evening: whose time is up?
  emailsEvening() {
    for (const e of this.openEmails()) {
      if ((e.students[0] && !this.personById(e.students[0])) || (e.teacher && !this.personById(e.teacher))) {
        this.emails = this.emails.filter((o) => o !== e);   // (they're gone)
      } else if (this.dayNumber() >= e.day + EMAIL_RULES.days) {
        this.ignoreEmail(e);
      }
    }
  },
  ignoreEmail(e) {
    const def = EMAILS[e.kind];
    e.late = true;
    this.applyEffects(def.ignored, this.emailCase(e, 'No answer to an email'));
    if (def.comes) {
      this.later = (this.later || []).concat({ kind: 'parent', students: e.students, teacher: e.teacher, days: 1 });
    }
    if (Object.keys(def.ignored).length > 0) {
      this.addNews('You didn\'t answer ' + e.from + ' (' + e.about + '): "' + def.subject + '".' + (def.comes ? ' They will come to the school.' : ''), 'bad');
    }
  },
  // A new year, an empty inbox.
  clearEmails() {
    this.emails = [];
  },
});

NEW_GAME_STEPS.push('startEmails');
TIME_STEPS.push('updateEmails');
EVENING.unshift('emailsEvening');
SUMMER_START.push('clearEmails');
SAVED.push('emails', 'nextEmailId', 'emailLast');
// (The very first day has at least one, so the player gets to know them.)
DAY_EVENTS.push([9 * 60, (school) => { if (school.phase === 'school' && school.dayNumber() === 1 && school.emails.length === 0) school.newEmail(); }]);

// ----- THE WINDOW -----
// A mail program on a light screen: folders, the list, and the email that's open.

const MAIL = {
  font: 'Arial, Helvetica, sans-serif',
  back: 0xf6f8fc, card: 0xffffff, line: 0xe1e5ea, open: 0xd3e3fd, blue: 0x0b57d0,
  dark: '#1f1f1f', grey: '#5f6368', blueText: '#0b57d0', red: '#c5221f', green: '#137333',
  faces: [0x1a73e8, 0x188038, 0xc5221f, 0xb06000, 0x9334e6, 0x12808f, 0x5f6368],   // the round pictures
  row: 58, side: 126, list: 262,
};
// The folders on the left. color: the little square (none: the inbox and what's done)
const MAIL_FOLDERS = {
  inbox:    { label: 'Inbox', has: () => true },
  parent:   { label: 'Parents', color: 0xe37400, has: (e) => EMAILS[e.kind].from === 'parent' },
  teacher:  { label: 'Teachers', color: 0x188038, has: (e) => EMAILS[e.kind].from === 'teacher' },
  student:  { label: 'Students', color: 0x9334e6, has: (e) => EMAILS[e.kind].from === 'student' },
  answered: { label: 'Answered', has: (e) => e.answer !== null },
};
// How each of them begins and ends an email.
const MAIL_STYLE = {
  parent:  { hello: 'Dear Principal,', bye: (e) => 'Kind regards,\n' + e.from },
  teacher: { hello: 'Hi,', bye: (e) => 'Best,\n' + e.from },
  student: { hello: 'Hello Principal!', bye: (e) => '- ' + e.from.split(' ')[0] },
};

function mailText(page, x, y, text, size, color, extra) {
  return page.plain(x, y, text, 'small', Object.assign({ fontFamily: MAIL.font, fontSize: size + 'px', color: color }, extra));
}
function mailBox(page, x, y, width, height, color, round = 8, edge) {
  const g = page.add(page.ui.add.graphics());
  g.fillStyle(color).fillRoundedRect(x, y, width, height, round);
  if (edge !== undefined) {
    g.lineStyle(1, edge).strokeRoundedRect(x, y, width, height, round);
  }
  return g;
}
// A round picture with the first letters of a name.
function mailFace(page, x, y, name, color) {
  const sum = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  page.add(page.ui.add.circle(x, y, 15, color === undefined ? MAIL.faces[sum % MAIL.faces.length] : color));
  mailText(page, x, y, name.split(' ').map((w) => w[0]).slice(0, 2).join(''), 12, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5, 0.5);
}
// A round button. full: filled with blue.
function mailButton(page, x, y, label, action, full) {
  const back = page.add(page.ui.add.graphics());
  const button = mailText(page, x, y, label, 14, full ? '#ffffff' : MAIL.blueText, { fontStyle: 'bold', padding: { x: 14, y: 6 } });
  const paint = (over) => {
    back.clear().fillStyle(full ? (over ? 0x0842a0 : MAIL.blue) : over ? 0xe8f0fe : MAIL.card).fillRoundedRect(x, y, button.width, button.height, button.height / 2)
      .lineStyle(1, full ? MAIL.blue : 0x747775).strokeRoundedRect(x, y, button.width, button.height, button.height / 2);
  };
  paint(false);
  button.setInteractive({ useHandCursor: true }).on('pointerover', () => paint(true)).on('pointerout', () => paint(false))
    .on('pointerdown', () => { action(); page.ui.pageOld = true; });
  return button;
}
// Something that can be clicked, in the shape of a box.
function mailClick(page, x, y, width, height, name, action) {
  const spot = page.add(page.ui.add.rectangle(x, y, width, height, 0xffffff, 0.001).setOrigin(0, 0).setInteractive({ useHandCursor: true }));
  spot.name = name;
  spot.on('pointerdown', () => { action(); page.ui.pageOld = true; });
  return spot;
}

WINDOWS.email = {
  width: 784,
  height: 548,
  title: '',
  ownClose: true,   // (its ✕ is in the light bar)
  draw(page, args, school) {
    const waiting = school.openEmails();
    args.folder = args.folder || 'inbox';
    page.ui.window.win.box.setStrokeStyle(2, 0x747775);
    page.add(page.ui.add.rectangle(1, 1, page.width - 2, page.height - 2, MAIL.back).setOrigin(0, 0));

    // The bar at the top.
    const logo = page.add(page.ui.add.graphics()).setPosition(26, 25);
    logo.fillStyle(MAIL.blue).fillRoundedRect(-13, -9, 26, 18, 3);
    logo.lineStyle(2, 0xffffff).lineBetween(-11, -6, 0, 3).lineBetween(0, 3, 11, -6);
    mailText(page, 46, 15, 'School Mail', 18, MAIL.grey, { fontStyle: 'bold' });
    mailText(page, MAIL.side + 40, 18, waiting.length === 0 ? 'Nobody is waiting for an answer.' : counted(waiting.length, 'person is', 'people are') + ' waiting for your answer.', 13, waiting.length ? MAIL.red : MAIL.grey);
    mailText(page, page.width - 86, 18, 'Principal', 13, MAIL.grey).setOrigin(1, 0);
    mailFace(page, page.width - 62, 25, 'P', MAIL.blue);
    const close = mailText(page, page.width - 8, 12, '✕', 16, MAIL.grey, { padding: { x: 8, y: 4 } }).setOrigin(1, 0);
    close.setInteractive({ useHandCursor: true }).on('pointerdown', () => page.ui.closeWindow());

    // The folders.
    let y = 58;
    for (const [key, folder] of Object.entries(MAIL_FOLDERS)) {
      const picked = args.folder === key;
      if (picked) {
        mailBox(page, 8, y, MAIL.side, 30, MAIL.open, 15);
      }
      if (folder.color) {
        mailBox(page, 21, y + 10, 10, 10, folder.color, 3);
      }
      const n = key === 'answered' ? 0 : waiting.filter(folder.has).length;
      const bold = { fontStyle: n > 0 || picked ? 'bold' : 'normal' };
      mailText(page, folder.color ? 38 : 21, y + 7, folder.label, 13, MAIL.dark, bold);
      if (n > 0) {
        mailText(page, MAIL.side - 4, y + 7, String(n), 13, MAIL.dark, bold).setOrigin(1, 0);
      }
      mailClick(page, 8, y, MAIL.side, 30, folder.label, () => { args.folder = key; args.id = null; args.first = 0; }).paintState = picked ? 'picked' : '';
      y += 33;
    }

    // The list: who still waits comes first.
    const top = 52;
    const height = page.height - top - 10;
    const listX = MAIL.side + 16;
    const list = waiting.concat(school.emails.filter((e) => !waiting.includes(e))).filter(MAIL_FOLDERS[args.folder].has);
    const e = list.find((o) => o.id === args.id) || list[0];
    mailBox(page, listX, top, MAIL.list, height, MAIL.card, 10, MAIL.line);
    const room = Math.floor((height - 26) / MAIL.row);
    const last = Math.max(0, list.length - room);
    args.first = clamp(args.first || 0, 0, last);
    list.slice(args.first, args.first + room).forEach((o, n) => {
      const rowY = top + 4 + n * MAIL.row;
      const open = waiting.includes(o);
      const right = listX + MAIL.list - 10;
      if (o === e) {
        page.add(page.ui.add.rectangle(listX + 1, rowY, MAIL.list - 2, MAIL.row - 1, MAIL.open).setOrigin(0, 0));
      }
      if (open) {
        page.add(page.ui.add.rectangle(listX + 1, rowY, 3, MAIL.row - 1, MAIL.blue).setOrigin(0, 0));
      }
      page.add(page.ui.add.rectangle(listX + 8, rowY + MAIL.row - 1, MAIL.list - 16, 1, MAIL.line).setOrigin(0, 0));
      mailFace(page, listX + 25, rowY + 21, o.from);
      const weight = { fontStyle: open ? 'bold' : 'normal' };
      const color = open ? MAIL.dark : MAIL.grey;
      const date = mailText(page, right, rowY + 7, o.day === school.dayNumber() ? clockText(o.minute) : o.date.replace(/^Y\d+ d/, 'D'), 11, open ? MAIL.blueText : MAIL.grey, weight).setOrigin(1, 0);
      fitPlain(mailText(page, listX + 48, rowY + 5, '', 13, color, weight), o.from, right - date.width - 6 - listX - 48);
      fitPlain(mailText(page, listX + 48, rowY + 22, '', 13, color, weight), EMAILS[o.kind].subject, right - listX - 48);
      fitPlain(mailText(page, listX + 48, rowY + 39, '', 12, MAIL.grey), o.text, right - listX - 48);
      mailClick(page, listX + 1, rowY, MAIL.list - 2, MAIL.row - 1, 'row', () => { args.id = o.id; });
    });
    if (list.length > room) {
      mailText(page, listX + MAIL.list / 2, top + height - 18, (args.first + 1) + '-' + Math.min(list.length, args.first + room) + ' of ' + list.length + ' (mouse wheel)', 11, MAIL.grey).setOrigin(0.5, 0);
      page.onWheel = (direction) => { args.first = clamp(args.first + direction, 0, last); page.ui.pageOld = true; };
    }

    // The email that's open.
    const cardX = listX + MAIL.list + 8;
    const card = page.width - cardX - 10;
    mailBox(page, cardX, top, card, height, MAIL.card, 10, MAIL.line);
    if (!e) {
      mailText(page, listX + 14, top + 14, 'Nothing here', 13, MAIL.grey);
      mailText(page, cardX + 16, top + 16, school.phase === 'summer' ? 'Nobody writes in summer. Enjoy it!' : args.folder !== 'inbox' ? 'No emails in this folder yet.' : 'No emails yet. Parents, teachers and students will write to you during the school day.', 14, MAIL.grey, { wordWrap: { width: card - 32 } });
      return;
    }
    args.id = e.id;
    e.read = true;
    const def = EMAILS[e.kind];
    const x = cardX + 16;
    const width = card - 32;
    y = top + 14;
    const put = (text, size, color, gap, extra) => { const t = mailText(page, x, y, text, size, color, Object.assign({ wordWrap: { width: width } }, extra)); y += t.height + gap; };
    const person = (name, about, when, color) => {
      mailFace(page, x + 15, y + 16, name, color);
      const date = mailText(page, x + width, y + 2, when, 11, MAIL.grey).setOrigin(1, 0);
      fitPlain(mailText(page, x + 40, y, '', 13, MAIL.dark, { fontStyle: 'bold' }), name, width - 46 - date.width);
      fitPlain(mailText(page, x + 40, y + 17, '', 12, MAIL.grey), about, width - 40);
      y += 42;
    };
    const style = MAIL_STYLE[def.from];
    put(def.subject, 18, MAIL.dark, 10);
    person(e.from, e.about + ' · to me', e.date + ', ' + clockText(e.minute));
    put(style.hello, 14, MAIL.dark, 5);
    put(e.text, 14, MAIL.dark, 5);
    put(style.bye(e), 14, MAIL.dark, 10);
    page.add(page.ui.add.rectangle(x, y, width, 1, MAIL.line).setOrigin(0, 0));
    y += 9;
    if (waiting.includes(e)) {
      put('Reply ' + (e.day + EMAIL_RULES.days > school.dayNumber() ? 'by tomorrow evening' : 'today') + ':', 12, MAIL.red, 5, { fontStyle: 'bold' });
      def.options.forEach((option, n) => {
        y += mailButton(page, x, y, option.label, () => school.answerEmail(e, n)).height + 2;
        put(school.effectsText(option.effects, school.emailCase(e)), 12, MAIL.grey, 6);
      });
      return;
    }
    if (e.late) {
      put('You didn\'t reply in time.', 14, MAIL.red, 12, { fontStyle: 'bold' });
    } else {
      person('You', 'to ' + e.from, 'Replied', MAIL.blue);
      put(def.options[e.answer].label, 14, MAIL.dark, 5);
      put('What it did: ' + school.effectsText(def.options[e.answer].effects, school.emailCase(e)), 12, MAIL.green, 14);
    }
    if (waiting.length > 0) {
      mailButton(page, x, y, 'Next email', () => { args.id = waiting[0].id; args.folder = 'inbox'; args.first = 0; }, true);
    }
  },
};
// An envelope.
TAB_ICONS.email = (g) => {
  artBox(g, 0xffffff, -13, -9, 26, 18);
  g.lineStyle(2, 0x4d65b4).lineBetween(-12, -8, 0, 2).lineBetween(0, 2, 12, -8);
};
BOTTOM_BUTTONS.push({ label: 'Email', key: 'E', icon: 'email', order: 4, action: (ui) => ui.toggleWindow('email'), show: (ui) => ui.school.phase !== 'planning',
  red: (ui) => ui.school.openEmails().length });
