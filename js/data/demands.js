// data/demands.js - part of the school game (index.html lists every file).
//  What the town can want from the school in a year. One entry per demand:
//    text(args):          the demand
//    make(school):        its numbers for this year, or null when it doesn't fit now
//    check(school, args): { met, text } (text: how it's going)
//    weight:              how often it's picked

const ROOM_DEMANDS = { gym: 'a real gym', lab: 'a science lab', art: 'an art room', library: 'a library', computers: 'a computer room', workshop: 'a workshop', music: 'a music room' };

const DEMANDS = {
  scores: {
    weight: 3,
    text: (a) => 'Test scores of ' + a.goal + ' or more',
    make: (school) => ({ goal: Math.round(clamp((school.scores[0] ? school.scores[0].average : 70) + 1.5, 70, 88)) }),
    check: (school, a) => {
      const now = school.scores[0] && school.scores[0].year === school.year ? school.scores[0].average : null;
      return { met: now !== null && Math.round(now) >= a.goal, text: now === null ? 'The tests are on day ' + TESTS.day + '.' : 'They were ' + now.toFixed(1) + '.' };
    },
  },
  subject: {
    weight: 2,
    text: (a) => a.subject + ' scores of ' + a.goal + ' or more',
    make: (school) => {
      if (!school.scores[0]) {
        return null;
      }
      const subject = CORE_SUBJECTS.slice().sort((a, b) => school.scores[0][a] - school.scores[0][b])[0];
      return { subject: subject, goal: Math.round(clamp(school.scores[0][subject] + 2, 65, 86)) };
    },
    check: (school, a) => {
      const now = school.scores[0] && school.scores[0].year === school.year ? school.scores[0][a.subject] : null;
      return { met: now !== null && Math.round(now) >= a.goal, text: now === null ? 'The tests are on day ' + TESTS.day + '.' : 'They were ' + now.toFixed(1) + '.' };
    },
  },
  taxes: {
    weight: 2,
    text: () => 'Keep taxes down: ask at most 3% more than last year',
    make: (school) => (school.year > 1 ? { total: school.approved.running + school.approved.construction } : null),
    check: (school, a) => {
      const asked = school.votesDone === school.year ? school.lastAsked : school.requestNow('running') + school.requestNow('construction');
      return { met: asked <= a.total * 1.03, text: 'Asked: ' + moneyText(asked) + ', at most ' + moneyText(a.total * 1.03) + '.' };
    },
  },
  room: {
    weight: 3,
    text: (a) => 'Build ' + ROOM_DEMANDS[a.use],
    make: (school) => {
      const lacking = Object.keys(ROOM_DEMANDS).filter((use) => school.roomsFor(use).length === 0);
      return lacking.length > 0 && school.year > 1 ? { use: pick(lacking) } : null;
    },
    check: (school, a) => ({ met: school.roomsFor(a.use).length > 0, text: school.roomsFor(a.use).length > 0 ? 'It\'s there.' : 'Not yet.' }),
  },
  calm: {
    weight: 1,
    text: (a) => 'At most ' + a.most + ' suspensions this year',
    make: (school) => ({ most: Math.max(2, Math.round(school.students.length / 25)) }),
    check: (school, a) => ({ met: (school.counts.suspensions || 0) <= a.most, text: 'So far: ' + (school.counts.suspensions || 0) + '.' }),
  },
  attendance: {
    weight: 1,
    text: () => 'Attendance of 95% or more',
    make: () => ({}),
    check: (school) => {
      const all = school.students.reduce((sum, s) => sum + s.days.present + s.days.absent, 0);
      const share = all > 0 ? school.students.reduce((sum, s) => sum + s.days.present, 0) / all : 1;
      return { met: share >= 0.95, text: 'Now: ' + (share * 100).toFixed(1) + '%.' };
    },
  },
  clean: {
    weight: 1,
    text: () => 'A clean school',
    make: () => ({}),
    check: (school) => ({ met: school.averageDirt() < 22, text: 'Dirt now: ' + Math.round(school.averageDirt()) + ', at most 22.' }),
  },
  happy: {
    weight: 1,
    text: () => 'Student approval of 60 or more',
    make: () => ({}),
    check: (school) => ({ met: school.approval.students >= 60, text: 'Now: ' + Math.round(school.approval.students) + '.' }),
  },
  classes: {
    weight: 1,
    text: () => 'No class with more than 24 students',
    make: () => ({}),
    check: (school) => {
      const most = Math.max(0, ...school.groups.map((g) => school.groupStudents(g.name).length));
      return { met: most <= 24, text: 'The biggest has ' + most + '.' };
    },
  },
};
const DEMAND_RULES = { met: 6, failed: -7, perYear: [1, 2, 2, 3] };   // perYear: how many in year 1, 2, 3 and after

function demandText(d) {
  return DEMANDS[d.kind].text(d.args);
}
