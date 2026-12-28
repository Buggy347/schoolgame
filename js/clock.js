// clock.js - part of the school game (index.html lists every file).
//  The date, the time of day, and the game speed. What happens on which day:
//  calendar.js. (Methods of the school scene.)
//
//  this.phase: 'planning' (before opening day: the clock stands still),
//  'school', 'summer' or 'over' (fired).

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

// Minutes after midnight as text: 450 becomes "7:30 am".
function clockText(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = Math.floor(minutes % 60);
  return (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') + (hour < 12 ? ' am' : ' pm');
}

// What happens at a time of day: [minute, function(school)]. (Each file adds
// its own.)
const DAY_EVENTS = [];

// The bell: at the start and the end of every class (not at high speed: it
// would never stop).
PERIODS.forEach((p) => [p.start, p.end].forEach((at) => DAY_EVENTS.push([at, (school) => {
  if (school.phase === 'school' && school.speed <= 2) {
    playSound(school, 'bell');
  }
}])));

Object.assign(SchoolScene.prototype, {

  startClock() {
    this.phase = 'planning';
    this.year = 1;
    this.day = 1;                  // 1 to YEAR.days, or 1 to YEAR.summer in summer
    this.minute = TIME.dayStart;   // the time now, in minutes after midnight
    this.speed = 1;                // 0 = paused (see GAME_SPEEDS in settings.js)
    this.lastSpeed = 1;            // the speed to go back to after a pause
  },

  // Let "ms" of game time go by. At the end of the day, the next one begins.
  advanceClock(ms) {
    if (this.phase === 'planning' || this.phase === 'over') {
      return;
    }
    const before = this.minute;
    this.minute += ms / TIME.msPerMinute;
    for (const [at, run] of DAY_EVENTS) {
      if (before < at && this.minute >= at) {
        run(this);
      }
    }
    if (this.minute >= TIME.dayEnd) {
      this.minute = TIME.dayStart;
      this.endDay();
    }
  },

  quarter() {
    return Math.min(4, Math.floor((this.day - 1) / YEAR.quarter) + 1);
  },
  half() {
    return this.day <= YEAR.half ? 0 : 1;
  },
  isSchoolDay() {
    return this.phase === 'school';
  },

  // Days since opening, summers included: for "how long ago" and saves.
  dayNumber() {
    return (this.year - 1) * (YEAR.days + YEAR.summer) + this.day + (this.phase === 'summer' ? YEAR.days : 0);
  },

  dateText() {
    if (this.phase === 'planning') {
      return 'Planning';
    }
    if (this.phase === 'summer') {
      return 'Year ' + this.year + ' · Summer ' + this.day + '/' + YEAR.summer;
    }
    return 'Year ' + this.year + ' · Q' + this.quarter() + ' ' + DAY_NAMES[(this.day - 1) % 5];
  },

  setSpeed(speed) {
    this.speed = speed;
    if (speed > 0) {
      this.lastSpeed = speed;
    }
  },

  togglePause() {
    this.setSpeed(this.speed === 0 ? this.lastSpeed : 0);
  },
});

SAVED.push('phase', 'year', 'day', 'minute', 'lastSpeed');
