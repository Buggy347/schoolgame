// moving.js - part of the school game (index.html lists every file).
//  Families who move: students who leave during the year, and new ones who
//  come. It's always announced before it happens. (Methods of the school scene.)
//
//  this.moves: students who'll leave: [{ student (id), day (the evening of
//    that day they're gone), why, sure (false: only if they stay unhappy) }]

const MOVING = {
  leaves: 0.05,      // the share of the students who leave in a year, just because
  arrives: 0.05,     // ...and who come (more when the town likes the school)
  notice: 2,         // days between the news and the last day
  unhappy: 36,       // a mood under this: the family thinks about leaving...
  chance: 0.07,      // ...with this chance each day
  think: 3,          // days in which you can change their mind...
  stays: 42,         // ...by getting the mood up to this
  thinking: 3,       // never more families than this at once
  quiet: 3,          // nobody comes or goes in the last days of the year
  town: -0.8,        // what people say when an unhappy student leaves
};
const MOVE_REASONS = ['A parent has a new job in another town', 'The family bought a house across the state', 'They move in with family far away'];

Object.assign(SchoolScene.prototype, {

  startMoving() {
    this.moves = [];
  },

  moveOf(student) {
    return this.moves.find((m) => m.student === student.id) || null;
  },
  inDays(days) {
    return days <= 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days';
  },

  // Every evening: who leaves now, and what's announced for later.
  movingEvening() {
    for (const m of this.moves.filter((o) => o.day <= this.day)) {
      const s = this.students.find((o) => o.id === m.student);
      this.moves = this.moves.filter((o) => o !== m);
      if (!s) {
        continue;
      }
      if (!m.sure && s.mood >= MOVING.stays) {
        this.addNews(this.nameOf(s) + ' stays after all: it\'s going better here.', 'good');
        continue;
      }
      this.addNews(this.nameOf(s) + ' left the school. ' + m.why + '.', 'bad');
      if (!m.sure) {
        this.rememberTown('Unhappy families leave the school', MOVING.town);
      }
      this.count('left');
      this.studentLeaves(s);
    }
    const last = YEAR.days - MOVING.quiet;
    if (this.day + MOVING.notice <= last) {
      for (const s of this.students.filter((o) => !this.moveOf(o) && chance(MOVING.leaves / YEAR.days))) {
        this.moves.push({ student: s.id, day: this.day + MOVING.notice, why: pick(MOVE_REASONS), sure: true });
        this.addNews(this.nameOf(s) + ' (' + GRADE_NAMES[s.grade].one.toLowerCase() + ') will leave ' + this.inDays(MOVING.notice) + '. ' + this.moveOf(s).why + '.', 'plain');
      }
    }
    if (this.day + MOVING.think <= last) {
      for (const s of this.students.filter((o) => o.mood < MOVING.unhappy && !this.moveOf(o) && chance(MOVING.chance))) {
        if (this.moves.filter((m) => !m.sure).length < MOVING.thinking) {
          this.moves.push({ student: s.id, day: this.day + MOVING.think, why: 'They weren\'t happy here', sure: false });
          this.addNews('The family of ' + this.nameOf(s) + ' is thinking of leaving: ' + s.first + ' is very unhappy here.', 'bad');
        }
      }
    }
    // (They're on the list from tonight, and in class tomorrow: see assignMorning.)
    const liked = 0.5 + this.approval.town / 100;
    if (this.day < last && chance(this.students.length * MOVING.arrives * liked / YEAR.days)) {
      const s = this.makeStudent(pick(GRADE_LEVELS));
      this.count('arrived');
      this.addNews('New tomorrow: ' + this.nameOf(s) + ', a ' + GRADE_NAMES[s.grade].one.toLowerCase() + '.', 'good');
    }
  },

  // Gone in the middle of the year: also from what was still to come.
  studentLeaves(s) {
    this.removeStudent(s);
    this.promises = this.promises.filter((p) => p.student !== s.id);
    this.later = (this.later || []).filter((l) => !l.students.includes(s.id));
  },
  // The year is over: whoever was thinking about it stays.
  forgetMoves() {
    this.moves = [];
  },
});

NEW_GAME_STEPS.push('startMoving');
EVENING.push('movingEvening');
YEAR_END.push('forgetMoves');
SAVED.push('moves');

// The list on the left: families you can still change the mind of.
SIDE_SOURCES.push((school) => (school.phase !== 'school' ? [] : school.moves.filter((m) => !m.sure).flatMap((m) => {
  const s = school.students.find((o) => o.id === m.student);
  return s ? [{ text: school.nameOf(s) + ' may leave ' + school.inDays(m.day - school.day) + ' (mood ' + Math.round(s.mood) + ', stays from ' + MOVING.stays + ')', color: '#f9c22b',
    action: (ui) => ui.openWindow('plus', { tab: 'students', person: s.id }) }] : [];
})));
