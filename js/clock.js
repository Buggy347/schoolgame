// clock.js - part of the school game (index.html lists every file).
//  The time of day, and the game speed. (Methods of the school scene.)

// Minutes after midnight as text: 450 becomes "7:30 am".
function clockText(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = Math.floor(minutes % 60);
  return (hour % 12 || 12) + ':' + String(minute).padStart(2, '0') + (hour < 12 ? ' am' : ' pm');
}

Object.assign(SchoolScene.prototype, {

  startClock() {
    this.day = 1;
    this.minute = TIME.dayStart;   // the time now, in minutes after midnight
    this.speed = 1;                // 0 = paused (see GAME_SPEEDS in settings.js)
    this.lastSpeed = 1;            // the speed to go back to after a pause
  },

  // Let "ms" of game time go by. At the end of the day, the next one begins.
  advanceClock(ms) {
    this.minute += ms / TIME.msPerMinute;
    if (this.minute >= TIME.dayEnd) {
      this.minute = TIME.dayStart;
      this.day++;
      // Anyone still here (locked in, maybe) starts again from the gate.
      this.students.forEach((s) => this.takeStudentOff(s));
    }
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
