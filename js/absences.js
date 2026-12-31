// absences.js - part of the school game (index.html lists every file).
//  Who isn't where they'd normally be: staff who are sick and the substitutes
//  who take their place, the breaks of the staff (lunch, restroom), students who
//  wait until a parent takes them home, and detention. (Methods of the school
//  scene.)
//
//  this.subs: today's substitutes: people like the staff, with subFor (the id
//    of who they stand in for)
//  Someone on the staff: off (days still away), dayOff (days off from tomorrow), sick (that's why), rest: { kind:
//    a key of BREAKS, room (id, or 0: where they are), until }, ate, wcAt
//    (when they'll need the restroom: a list of minutes)
//  A student who goes home early: sentHome: { why: 'sick' or 'suspended', callAt
//    (the parent comes then), restUntil (or: better by then), parent (id) }
//  this.detention: { room, teacher } today, or null. The student: detention
//    (the dayNumber it's on)

const STAFF_SICK = 0.025;   // the chance of a sick day, each day
// Substitutes: what a day costs, who gets one, and how good they are.
const SUBS = { pay: 1000, roles: ['teacher', 'cook'], skill: 34, control: 34, spread: 8 };
// minutes: how long;  spare: minutes a teacher wants to be back before class
const BREAKS = {
  lunch: { minutes: 20, spare: 4 },
  toilet: { minutes: 2, spare: 2 },
};
// When they need lunch and the restroom. (cook: the morning, before they serve.)
const STAFF_DAY = { lunch: [10.75 * 60, 13.25 * 60], toilet: [[8.7 * 60, 11.5 * 60], [12.5 * 60, 14.5 * 60]], cook: [8.5 * 60, 9.75 * 60] };
// A parent takes this long to come. Being ill, with a nurse: "better" of them
// feel well again after "rest" minutes on a cot.
const PICKUP = { least: 20, most: 45, secretary: 0.6, rest: 40, better: 0.5 };
const DETENTION = { starts: PERIODS[PERIODS.length - 1].end, until: 16 * 60, mood: -1.5, days: 3 };

Object.assign(SchoolScene.prototype, {

  startAbsences() {
    this.subs = [];
    this.detention = null;
  },

  // Everyone who works here today, substitutes too.
  workers() {
    return this.staff.concat(this.subs);
  },

  // ----- SICK STAFF AND SUBSTITUTES -----

  dropSubs() {
    this.subs.forEach((p) => this.dropPicture(p));
    this.subs = [];
    this.detention = null;
  },
  // (A day off on the last day of the year is a day of summer.)
  dropDaysOff() {
    this.staff.forEach((p) => { p.dayOff = 0; });
  },
  absencesMorning() {
    this.dropSubs();
    for (const p of this.staff) {
      if (!(p.off > 0)) {
        p.sick = this.dayNumber() > 1 && chance(STAFF_SICK);
        p.off = p.sick ? 1 : 0;
      }
      p.starts = false;
      p.rest = null;
      p.ate = false;
      p.wcAt = (p.role === 'cook' ? [STAFF_DAY.cook, STAFF_DAY.toilet[1]] : STAFF_DAY.toilet).map(([from, to]) => from + Math.random() * (to - from));
      p.lunchAt = STAFF_DAY.lunch[0] + Math.random() * (STAFF_DAY.lunch[1] - STAFF_DAY.lunch[0]);
      if (p.off > 0) {
        const sub = this.callSub(p);
        this.addNews(this.nameOf(p) + ' (' + this.jobText(p) + ') ' + (p.sick ? 'is sick today' : 'has a day off') + (sub ? ': a substitute comes.' : '.'), sub ? 'plain' : 'bad');
      }
    }
    for (const s of this.students) {
      s.sentHome = null;
      s.wentHome = null;
    }
  },

  // Someone to stand in for them today, or null.
  callSub(p) {
    if (this.policy.subs === false || !SUBS.roles.includes(p.role) || (p.role === 'teacher' && this.loadOf(p.id) === 0)) {
      return null;
    }
    const sub = this.makeApplicant(p.role, p.main);
    sub.sub = true;
    sub.subFor = p.id;
    sub.skill = Math.round(clamp(bell(SUBS.skill, SUBS.spread), 10, 60));
    if (p.role === 'teacher') {
      sub.second = p.second;
      sub.management = Math.round(clamp(bell(SUBS.control, SUBS.spread), 10, 60));
    }
    Object.assign(sub, { arriveAt: p.arriveAt, leaveAt: p.leaveAt, lastDay: 0, rest: null, ate: false, lunchAt: p.lunchAt, wcAt: p.wcAt.slice() });
    this.subs.push(sub);
    this.spend('running', SUBS.pay);
    this.count('subs');
    return sub;
  },
  subOf(id) {
    return this.subs.find((p) => p.subFor === id) || null;
  },
  // Who teaches this class today: its teacher, or their substitute.
  teacherOf(lesson) {
    const own = lesson.teacher ? this.personById(lesson.teacher) : null;
    return own && own.off > 0 ? this.subOf(own.id) : own;
  },

  // ----- BREAKS OF THE STAFF -----

  // The restrooms adults use: their own, or the single-stall ones.
  staffRestrooms() {
    const own = this.roomsFor('staffrestroom');
    return (own.length > 0 ? own : this.roomsFor('single')).filter((r) => this.canReachRoom(r));
  },
  // How long someone walks to a room, in minutes (null: no way).
  minutesTo(p, room, from = this.tileIndex(p.tileX, p.tileY)) {
    const path = this.followMap(this.tileX(from), this.tileY(from), this.distanceMap('room-' + room.id, () => room.tiles));
    return path ? path.length / p.speed / (TIME.msPerMinute / 1000) * 1.2 : null;
  },
  // How long a break in this room takes, with the walk there and on to the next class
  // (or back, for everyone else). Null: no way.
  breakTakes(p, room, minutes) {
    const walk = room ? this.minutesTo(p, room) : 0;   // (no room: they eat where they are)
    const next = this.nextClassRoom(p);
    const on = walk !== null && next ? this.minutesTo(p, next, room ? room.tiles[0] : undefined) : walk;
    return walk === null || on === null ? null : walk + minutes + on;
  },
  // The room of the class a teacher has now or next today.
  nextClassRoom(p) {
    const now = p.role === 'teacher' ? this.periodNow() : -1;
    for (let n = now; now >= 0 && n < PERIODS.length; n++) {
      const lesson = this.lessonOfTeacher(p.id, n);
      if (lesson) {
        return this.rooms[lesson.room] || null;
      }
    }
    return null;
  },
  // Until when is someone free now? (Before the class of a teacher; a cook
  // serves lunch first.)
  freeUntil(p) {
    if (p.role === 'cook') {
      const [first, last] = [PERIODS[LUNCH_PERIODS[0]].start - 12, PERIODS[LUNCH_PERIODS[LUNCH_PERIODS.length - 1]].end];
      return this.minute < first ? first : this.minute < last ? this.minute : p.leaveAt;
    }
    if (p.role !== 'teacher') {
      return p.leaveAt;
    }
    const now = this.periodNow();
    if (now < 0) {
      return p.leaveAt;
    }
    for (let n = now; n < PERIODS.length; n++) {
      if (this.lessonOfTeacher(p.id, n)) {
        return PERIODS[n].start;
      }
    }
    return p.leaveAt;
  },
  // A teacher who has all three lunch periods full can't eat.
  noLunchBreak(p) {
    return p.role === 'teacher' && LUNCH_PERIODS.every((n) => this.lessonOfTeacher(p.id, n));
  },

  // The break someone takes now: a place for staffPlace, or null.
  staffBreak(p) {
    if (this.phase !== 'school' || !p.wcAt) {
      return null;
    }
    if (p.rest) {
      const place = 'break-' + p.rest.room;
      const there = p.place === place && this.hasArrived(p);
      if (there && p.rest.until === null) {
        p.rest.until = this.minute + BREAKS[p.rest.kind].minutes;
      }
      const over = p.rest.until !== null && this.minute >= p.rest.until;
      // (Class comes first, also before they're done.)
      if (!over && !p.lost && this.freeUntil(p) - this.minute > 1) {
        return place;
      }
      if (p.rest.kind === 'lunch' && p.rest.until !== null) {
        p.ate = true;
      }
      p.rest = null;
      return null;
    }
    const left = this.freeUntil(p) - this.minute;
    const lunch = !p.ate && this.minute >= (p.role === 'teacher' ? STAFF_DAY.lunch[0] : p.role === 'cook' ? PERIODS[LUNCH_PERIODS[LUNCH_PERIODS.length - 1]].end : p.lunchAt);
    const toilet = p.wcAt.length > 0 && this.minute >= p.wcAt[0];
    if ((!lunch && !toilet) || this.minute < (p.restNext || 0) && p.restNext < this.minute + 2) {
      return null;
    }
    p.restNext = this.minute + 1;   // (can't now: look again in a minute)
    if (toilet) {
      const rooms = this.staffRestrooms();
      const room = rooms.find((r) => r.tiles.some((i) => this.buildings[i] === 'stall' && !this.taken[i]));
      const takes = room ? this.breakTakes(p, room, BREAKS.toilet.minutes + BREAKS.toilet.spare) : null;
      if (rooms.length === 0) {
        p.wcAt.shift();
      } else if (takes !== null && takes <= left) {
        p.wcAt.shift();
        p.rest = { kind: 'toilet', room: room.id, until: null };
        return 'break-' + room.id;
      }
    }
    if (lunch) {
      // The staff room, a cafeteria with places to spare, or where they are.
      const seats = (r) => r.tiles.filter((i) => ['table', 'sofa', 'bench'].includes(this.buildings[i]) && !this.taken[i]).length;
      const room = this.roomsFor('staffroom').find((r) => seats(r) > 0) || this.roomsFor('cafeteria').find((r) => seats(r) >= 6 && !this.lunchOn()) || null;
      const takes = this.breakTakes(p, room, BREAKS.lunch.minutes + BREAKS.lunch.spare);
      if (takes !== null && takes <= left) {
        p.rest = { kind: 'lunch', room: room ? room.id : 0, until: null };
        return 'break-' + p.rest.room;
      }
    }
    return null;
  },
  goOnBreak(p) {
    const room = this.rooms[p.rest ? p.rest.room : 0];
    if (!room) {
      // They eat where they are, so they stop walking (but not in a restroom).
      const stop = p.path.findIndex((t) => !(ROOM_TYPES[(this.roomAt(t.x, t.y) || {}).use] || {}).restroom);
      p.path = p.path.slice(0, stop + 1);
      return;
    }
    const kinds = p.rest.kind === 'toilet' ? ['stall'] : ['table', 'sofa', 'bench'];
    const seats = room.tiles.filter((i) => kinds.includes(this.buildings[i]) && !this.taken[i]);
    p.lost = (p.rest.kind === 'toilet' && seats.length === 0) || !this.walkIntoRoom(p, room, seats);
  },

  // ----- STUDENTS WHO GO HOME -----

  // They wait in an office until a parent comes. (Suspension days: from tomorrow.)
  sendHome(s, why) {
    if (!s.here || s.sentHome) {
      return;
    }
    const nurse = why === 'sick' && this.staffAtWork('nurse').some((p) => p.here);
    const wait = (PICKUP.least + Math.random() * (PICKUP.most - PICKUP.least)) * (this.staffAtWork('secretary').length > 0 ? PICKUP.secretary : 1);
    s.sentHome = { why: why, callAt: this.minute + wait, restUntil: nurse && chance(PICKUP.better) ? this.minute + PICKUP.rest : null, parent: null };
    s.nextSlot = null;
    s.slot = null;
    this.addNews(this.nameOf(s) + (s.sentHome.restUntil ? ' rests at the nurse\'s office.' : why === 'sick' ? ' is sick: a parent is on the way.' : ' is suspended: a parent is on the way.'), 'plain', { x: s.tileX, y: s.tileY });
  },
  // Where they wait: the sick on a cot if there is one.
  goToOffice(s) {
    const uses = (s.sentHome.why === 'sick' ? ['nurse'] : []).concat('mainoffice', 'office', 'assistantoffice');
    for (const room of uses.flatMap((use) => this.roomsFor(use))) {
      const seats = room.tiles.filter((i) => ['cot', 'chair'].includes(this.buildings[i]));
      if (this.walkIntoRoom(s, room, seats)) {
        return;
      }
    }
    this.walkToHall(s);
  },
  updateSentHome() {
    if (this.phase !== 'school') {
      return;
    }
    for (const s of this.students) {
      const h = s.sentHome;
      if (!h || !s.here || s.slot !== 'waiting') {
        continue;
      }
      if (h.restUntil !== null) {
        if (this.minute >= h.restUntil) {
          s.sentHome = null;   // better: back to class
          s.slot = null;
          s.nextSlot = null;
        }
      } else if (h.parent === null) {
        if (this.minute >= h.callAt && this.hasArrived(s)) {
          h.parent = this.callPickup(s);
        }
      } else {
        const parent = this.personById(h.parent);
        const there = parent && parent.here;
        if (there && !this.hasArrived(parent)) {
          continue;
        }
        if (there && !h.meet && !this.isClose(s, parent)) {
          h.meet = true;   // to the parent, who waits at the entrance
          this.leaveSeat(s);
          s.path = this.findPathToAny(s.tileX, s.tileY, this.spotsBy(this.tileIndex(parent.tileX, parent.tileY))) || [];
        } else if (!there || this.isClose(s, parent) || this.hasArrived(s)) {
          h.done = true;   // together to the gate
          s.wentHome = h.why;
        }
      }
    }
  },

  // ----- DETENTION -----

  // Who gets detention now stays today, or on the next school day if it's too late.
  detentionDay() {
    return this.dayNumber() + (this.minute < DETENTION.starts ? 0 : this.day < YEAR.days ? 1 : YEAR.summer + 1);
  },
  // Classes are over: who stays, where, and who watches them?
  startDetention() {
    const list = this.students.filter((s) => s.here && s.detention === this.dayNumber() && !s.sentHome);
    if (this.phase !== 'school' || list.length === 0) {
      return;
    }
    const room = Object.values(this.rooms).filter((r) => r.works && r.use === 'classroom' && !this.isRoomClosed(r) && this.canReachRoom(r)).sort((a, b) => b.seats.length - a.seats.length)[0];
    const teacher = this.staff.filter((p) => p.role === 'teacher' && p.here && !p.busy).sort((a, b) => (a.detentions || 0) - (b.detentions || 0))[0];
    if (!room || !teacher) {
      this.addNews('No teacher is free to watch detention: everyone goes home.', 'bad');
      return;
    }
    this.detention = { room: room.id, teacher: teacher.id };
    teacher.detentions = (teacher.detentions || 0) + 1;
    teacher.leaveAt = Math.max(teacher.leaveAt, DETENTION.until + 8);
    this.remember(teacher, 'Had to watch detention', DETENTION.mood, DETENTION.days);
    this.addNews('Detention until 4:00 in ' + this.roomName(room) + ': ' + list.map((s) => this.nameOf(s)).join(', ') + '. ' + this.nameOf(teacher) + ' watches.', 'plain', room.middle);
  },
  detentionOn() {
    return !!this.detention && this.minute < DETENTION.until;
  },

  // The part of the day for one student: lunch, waiting to go home...
  slotOf(s, now) {
    if (s.sentHome) {
      return s.sentHome.done || now === 'home' ? 'home' : 'waiting';
    }
    if (now === 'home' && s.detention === this.dayNumber() && this.detentionOn()) {
      return 'detention';
    }
    return s.schedule && s.schedule[now] === 'lunch' ? 'lunch' : now;
  },
});

NEW_GAME_STEPS.push('startAbsences');
MORNING.push('absencesMorning');
TIME_STEPS.push('updateSentHome');
DAY_EVENTS.push([DETENTION.starts, (school) => school.startDetention()]);
SUMMER_START.push('dropSubs', 'dropDaysOff');
SAVED.push('subs', 'detention');
