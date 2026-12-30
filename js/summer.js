// summer.js - part of the school game (index.html lists every file).
//  Summer: who leaves the staff, what there is to do before the next year,
//  and the button that lets the summer go by. (Methods of the school scene.)

const LEAVING = {
  mood: 44,        // staff less happy than this may leave...
  perPoint: 0.03,  // ...with this much more chance for each point below it
  anyway: 0.03,    // and anyone can move to another town
  learn: 2,        // everyone who stays gets about this much better each year
};

Object.assign(SchoolScene.prototype, {

  staffSummer() {
    this.leftStaff = [];
    for (const p of this.staff.slice()) {
      const unhappy = Math.max(0, LEAVING.mood - p.mood) * LEAVING.perPoint;
      if (chance(unhappy + LEAVING.anyway)) {
        const why = unhappy > LEAVING.anyway ? 'was unhappy here' : 'moves to another town';
        this.leftStaff.push(this.nameOf(p) + ' (' + this.jobText(p) + ') ' + why);
        this.leaveStaff(p);
      } else {
        p.skill = Math.min(98, Math.round(p.skill + Math.random() * LEAVING.learn * 2 * (1 - p.skill / 110)));
        if (p.role === 'teacher') {
          p.management = Math.min(98, Math.round(p.management + Math.random() * LEAVING.learn * 2 * (1 - p.management / 110)));
        }
      }
    }
    this.leftStaff.forEach((text) => this.addNews(text + ', and leaves.', 'bad'));
    this.ask('summer');
  },

  jobText(p) {
    return p.role === 'teacher' ? p.main : ROLES[p.role].label.toLowerCase();
  },

  // What should be done before the next year starts: [{ text, open(ui) }].
  summerTasks() {
    const tasks = [];
    const needs = this.hiringNeeds();
    if (needs.length > 0) {
      tasks.push({ text: 'Hire: ' + [...new Set(needs.map((n) => n.subject || ROLES[n.role].label.toLowerCase()))].join(', '),
        open: (ui) => ui.openWindow('plus', { tab: 'staff' }) });
    }
    const lacking = this.classroomsLacking(false);
    if (lacking > 0) {
      tasks.push({ text: counted(lacking, 'classroom') + ' too few for ' + this.students.length + ' students', open: (ui) => ui.openPanel('build') });
    }
    const after = this.money.running - sumCauses(this.runningCosts());
    if (after < 0) {
      tasks.push({ text: 'Running costs are ' + moneyText(-after) + ' too high for next year', open: (ui) => ui.openWindow('budget', { tab: 'now' }) });
    }
    return tasks;
  },
});

SUMMER_START.push('staffSummer');

function yearResultsText(r) {
  return !r ? 'The seniors have left.' : counted(r.graduated, 'senior') + ' graduated. ' + counted(r.up, 'student') + ' moved up' +
    (r.repeats > 0 ? ', and ' + r.repeats + ' failed: they repeat the year.' : '.');
}

QUESTIONS.summer = {
  title: (school) => 'Summer after year ' + school.year,
  text: (school) => yearResultsText(school.yearResults) + ' ' + school.students.filter((s) => s.since === school.year + 1).length + ' new students are coming: ' +
    school.students.length + ' in all next year.\nWithout students in the building, crews work twice as fast and need no temporary walls.',
  draw(page, args, y) {
    const school = page.school;
    page.plain(16, y, 'Running money: ' + moneyText(school.money.running) + '     Construction: ' + moneyText(school.money.construction), 'small', { color: THEME.color.title });
    y += 20;
    for (const text of school.leftStaff || []) {
      y += page.words(16, y, page.width - 32, '•  ' + text, 'small', { color: '#fca790' }).height + 3;
    }
    const tasks = school.summerTasks();
    page.text(16, y + 4, tasks.length ? 'Before the next year starts' : 'Everything is ready for next year', 'panelTitle');
    y += 24;
    for (const t of tasks) {
      y += page.words(16, y, page.width - 32, '•  ' + t.text, 'small').height + 3;
    }
    return y + 8;
  },
  options: () => OK_OPTION,
};

// The list on the left: what's still to do. (Worked out again now and then only.)
SIDE_SOURCES.push((school) => {
  if (school.phase !== 'summer') {
    return [];
  }
  const now = performance.now();
  if (!school.taskList || now > school.tasksUntil) {
    school.taskList = school.summerTasks();
    school.tasksUntil = now + 2000;
  }
  return school.taskList.map((t) => ({ text: '• ' + t.text, color: '#f9c22b', action: () => t.open(school.scene.get('UI')) }));
});

BOTTOM_BUTTONS.push({ label: 'Start the school year', key: 'N', icon: 'start', order: 0.5, gold: true,
  show: (ui) => ui.school.phase === 'summer', action: (ui) => ui.school.finishSummer() });

SAVED.push('leftStaff');
