// data/problems.js - part of the school game (index.html lists every file).
//  What can go wrong during a school day, and what the principal can do.
//
//   label:    its name in the list;  icon: on the map
//   size:     'small': being there for "minutes" is enough. 'big': the player
//             picks one of "options"
//   patience: minutes until it's too late: then "ignored" happens, or it
//             becomes something "worse"
//   solved:   for small ones, what happens when someone dealt with it
//   helpers:  staff roles that can deal with it without the principal
//   trouble:  true: it starts less often where an adult watches (see supervision.js)
//   holds:    true: the students stay where it happens. Without it they go on
//             with their day, and the issue goes with them. roams: they skip
//             class and hang around
//   inClass:  true: when it happens again, that's in the middle of a lesson
//   email:    a kind of EMAILS: some write that, instead of coming (see email.js)
//   visitor:  a kind of VISITORS who walks in with it;  talk: true: goes better in a conference room
//   question: true: a student asks something: a yellow box with a "?" instead of a bubble
//   mark:     what's drawn on the floor or the wall: 'tray', 'flood' or 'paint'
//   weight(school): how likely it is now, compared to the others
//   make(school):   who and where: { at (a tile number), students, teacher }, or null
//   text(school, p): what happened;  cause(school): what the player could change
//   options:  { label, minutes, effects (or a function that gives them), safe }
//
//  EFFECTS: students (mood of those involved), teacher (mood of the teacher
//  involved), everyone (mood of all students), staff (mood of all staff), town
//  (opinion), cost (operating money), grade (on the current course), record (a
//  line on the student's record), suspend (days), again (the chance it happens
//  again soon), sendHome ('sick' or 'suspended': a parent picks them up),
//  clean (all trash is gone), detention ('all', or 'first': only the first student), dirt (in the room), off (the teacher's days off), closeRoom
//  (the room is out of use today), follow (another problem that comes of it,
//  with its chance), promise (see problems.js).

const PROBLEMS = {
  spill: {
    label: 'Spill', icon: '~', size: 'small', minutes: 4, patience: 50, helpers: ['custodian'], mark: 'tray',
    weight: (school) => (school.lunchOn() ? 3 : 1.2),
    make: (school) => ({ at: school.lunchOn() && chance(0.7) && school.spotIn('cafeteria') || school.spotInHall() }),
    text: () => 'Someone dropped a full tray.',
    ignored: { dirt: 30, everyone: -0.5 },
  },
  graffiti: {
    label: 'Graffiti', icon: '#', size: 'small', minutes: 6, patience: 90, helpers: ['custodian'], mark: 'paint', trouble: true,
    weight: (school) => 0.8 + Math.max(0, 55 - school.approval.students) / 15,
    make: (school) => ({ at: school.spotByWall() }),
    text: () => 'Somebody wrote on the wall. It isn\'t even funny.',
    ignored: { dirt: 25, town: -0.7 },
  },
  locker: {
    label: 'Jammed locker', icon: '▯', size: 'small', minutes: 4, patience: 30, helpers: ['maintenance'], holds: true,
    weight: (school) => (school.hasFurniture('locker') ? 1.5 : 0),
    make: (school) => school.withStudents(1, { at: school.spotNear('locker') }),
    text: (school, p) => school.namesIn(p) + ' can\'t get at their books.',
    ignored: { students: -4 },
  },
  lost: {
    label: 'Lost student', icon: '?', question: true, size: 'small', minutes: 3, patience: 25, helpers: ['counselor', 'guard', 'secretary'], holds: true,
    weight: (school) => (school.day <= 4 ? 4 : 0),
    make: (school) => school.withStudents(1, { at: school.spotInHall(), test: (s) => s.since === school.year }),
    text: (school, p) => school.namesIn(p) + ' is new, and can\'t find the way.',
    ignored: { students: -5 },
  },
  sick: {
    label: 'Sick student', icon: '+', size: 'small', minutes: 5, patience: 35, helpers: ['nurse'], holds: true,
    weight: () => 1.5,
    make: (school) => school.withStudents(1),
    text: (school, p) => school.namesIn(p) + ' doesn\'t feel well.',
    cause: () => 'They go home afterwards. With a nurse, some feel better after a rest.',
    solved: { students: 1, sendHome: 'sick' },
    ignored: { students: -6, town: -0.6 },
  },
  skipping: {
    label: 'Skipping class', icon: '»', size: 'small', minutes: 3, patience: 55, helpers: ['guard', 'counselor'], trouble: true, roams: true,
    weight: (school) => (school.inClassTime() ? 2 : 0),
    make: (school) => school.withStudents(1, { test: (s) => typeof s.slot === 'number' }),
    text: (school, p) => school.namesIn(p) + ' should be in class, but hangs around.',
    ignored: { town: -0.8, record: 'Skipped class' },
  },
  argument: {
    label: 'Argument', icon: '!', size: 'small', minutes: 4, patience: 18, helpers: ['guard', 'counselor'], worse: 'fight', trouble: true, holds: true,
    weight: (school) => (school.lunchOn() ? 1.4 : school.inClassTime() ? 0.4 : 3) * school.crowding(),
    make: (school) => school.withFreeStudents(2),
    text: (school, p) => school.namesIn(p) + ' are shouting at each other. It could turn into a fight.',
    cause: () => 'Crowds without an adult and unhappy students bring more of these.',
  },
  fight: {
    label: 'Fight', icon: '✶', size: 'big', patience: 22, trouble: true, holds: true,
    weight: (school) => (school.lunchOn() ? 0.4 : school.inClassTime() ? 0 : 0.8) * school.crowding(),
    make: (school) => school.withFreeStudents(2),
    text: (school, p) => school.namesIn(p) + ' are fighting.',
    cause: () => 'Crowds without an adult and unhappy students bring more fights. A counselor helps. The Supervision overlay (O) shows where no adult is near.',
    ignored: { students: -8, everyone: -1.5, town: -2.5, staff: -1.5, record: 'In a fight that nobody stopped' },
    options: [
      { label: 'Talk it out', minutes: 14, effects: { students: 3, again: 0.35, record: 'A fight, talked out' } },
      { label: 'Detention', minutes: 5, safe: true, effects: { students: -4, staff: 0.5, again: 0.15, detention: 'all', record: 'Detention for fighting' } },
      { label: 'Suspend them for 2 days', minutes: 6, effects: { students: -9, staff: 1.5, town: -0.8, suspend: 2, sendHome: 'suspended', again: 0.05, record: 'Suspended for fighting' } },
    ],
  },
  bullying: {
    label: 'Bullying', icon: '☹', size: 'big', patience: 60, trouble: true,
    weight: (school) => 0.7 * school.crowding(),
    make: (school) => school.withStudents(2),
    text: (school, p) => {
      const [a, b] = p.students.map((id) => school.nameOf(school.personById(id)));
      return a + ' has been picking on ' + b + ' for a while. ' + b + ' finally told someone.';
    },
    ignored: { students: -8, everyone: -1, town: -1.5, record: 'Bullying that nobody stopped' },
    options: [
      { label: 'Talk with both of them', minutes: 16, safe: true, effects: { students: 2, again: 0.25, record: 'A talk about bullying' } },
      { label: 'Detention for the bully', minutes: 6, effects: { students: -2, staff: 0.5, again: 0.2, detention: 'first', record: 'Bullying' } },
      { label: 'Ask the counselor to follow up', minutes: 5, needs: 'counselor', effects: { students: 5, again: 0.05, record: 'Sees the counselor about bullying' } },
    ],
  },
  disrupting: {
    label: 'Disrupting class', icon: '♫', size: 'small', minutes: 3, patience: 30, helpers: ['counselor'], trouble: true,
    weight: (school) => (school.inClassTime() ? 2 : 0),
    make: (school) => school.withClassStudent(true),
    text: (school, p) => school.namesIn(p) + ' won\'t let anyone work in the class of ' + school.nameOf(school.personById(p.teacher)) + '.',
    cause: () => 'A teacher with better classroom management keeps it quieter, and so do you in the room.',
    ignored: { teacher: -3, grade: -1, record: 'Disrupted a class' },
  },
  cheating: {
    label: 'Cheating', icon: '✎', size: 'big', patience: 60, trouble: true, inClass: true,
    weight: (school) => (school.inClassTime() ? 1.3 : 0),
    make: (school) => school.withClassStudent(),
    text: (school, p) => school.namesIn(p) + ' was caught with the answers. ' + school.nameOf(school.personById(p.teacher)) + ' wants you to decide.',
    ignored: { teacher: -7, record: 'Cheated on a test' },
    options: [
      { label: 'Fail the test', minutes: 4, effects: { grade: -8, students: -6, teacher: 4, again: 0.03, record: 'Failed a test for cheating' } },
      { label: 'Take the test again', minutes: 5, effects: { grade: -2, students: 1, teacher: -4, again: 0.25, record: 'Cheated, took the test again' } },
      { label: 'Call home', minutes: 7, safe: true, effects: { grade: -4, students: -3, teacher: 1, again: 0.08, follow: ['parent', 0.15], record: 'Cheated, parents called' } },
    ],
  },
  parent: {
    label: 'Angry parent', icon: '☎', size: 'big', patience: 100, visitor: 'parent', talk: true, email: 'grades',
    weight: (school) => 0.8 + Math.max(0, 55 - school.approval.town) / 20,
    make: (school) => school.withUnhappyParent(),
    text: (school, p) => 'A parent of ' + school.namesIn(p) + ' is here. "' + pick(['My child is learning nothing', 'Nobody ever calls me back', 'These grades can\'t be right']) + '!" They blame ' + school.nameOf(school.personById(p.teacher)) + '.',
    cause: () => 'With a secretary in a main office, parents wait longer. In a conference room, talks go better. With a Secure Entrance next to those rooms, nobody has to walk with them.',
    ignored: { town: -2.5 },
    options: [
      { label: 'Listen patiently', minutes: 20, safe: true, effects: { town: 1.2, teacher: -2 } },
      { label: 'Stand by the teacher', minutes: 8, effects: { town: -1.8, teacher: 7, staff: 1.5 } },
      { label: 'Promise better grades', minutes: 8, effects: { town: 2.5, teacher: -3, promise: true } },
    ],
  },
  flood: {
    label: 'Flooded restroom', icon: '≈', size: 'big', patience: 60, helpers: ['maintenance'], mark: 'flood', helperCost: 300,
    weight: (school) => (school.allRestrooms().length > 0 ? 0.12 + school.wearRisk('pipes') * 2.5 : 0),
    make: (school) => ({ at: school.spotInRestroom() }),
    text: () => 'Water everywhere, and it keeps coming.',
    cause: () => 'Worn pipes flood more often. A maintenance worker can fix this alone.',
    ignored: { dirt: 60, everyone: -1.5, town: -0.8, closeRoom: true },
    options: [
      { label: 'Emergency plumber', minutes: 4, effects: { cost: 2500 }, safe: true },
      { label: 'Close it for today', minutes: 4, effects: { closeRoom: true, dirt: 30, everyone: -0.6 } },
    ],
  },
  upset: {
    label: 'Upset staff member', icon: '♥', size: 'big', patience: 90, talk: true,
    weight: (school) => school.staff.filter((p) => p.here && p.mood < 48).length * 0.5 + 0.2,
    make: (school) => school.withUpsetStaff(),
    text: (school, p) => school.nameOf(school.personById(p.teacher)) + ' has had enough today, and wants to talk to you.',
    cause: () => 'Why someone is unhappy is on their page in PlusSchool.',
    ignored: { teacher: -8, staff: -1 },
    options: [
      { label: 'Listen', minutes: 15, safe: true, effects: { teacher: 6 } },
      { label: 'Give them a day off', minutes: 4, effects: { teacher: 13, off: 1, cost: 250 } },
      { label: 'Tell them to carry on', minutes: 3, effects: { teacher: -7, staff: -0.7 } },
    ],
  },
  noise: {
    label: 'Noise complaint', icon: '♪', size: 'big', patience: 60,
    weight: (school) => (school.inClassTime() && school.noisyProject() ? 2.5 : 0),
    make: (school) => school.withNoisyClass(),
    text: (school, p) => school.nameOf(school.personById(p.teacher)) + ' can\'t hear a word over the construction.',
    cause: () => 'Noisy work can wait until after 3:00 (a choice in the plan), or for summer.',
    ignored: { teacher: -6, staff: -1, everyone: -0.5 },
    options: [
      { label: 'Stop the noise for today', minutes: 4, safe: true, effects: { teacher: 4, pauseWork: true } },
      { label: 'Move this class', minutes: 6, effects: { teacher: 1, moveClass: true } },
      { label: 'Carry on', minutes: 3, effects: { teacher: -6, staff: -0.5 } },
    ],
  },
  council: {
    label: 'Student council', icon: '?', question: true, size: 'big', patience: 120,
    weight: () => 0.6,
    make: (school) => school.withStudents(1, { who: 'leader' }),
    text: (school, p) => school.namesIn(p) + ' speaks for the student council. ' + pick(['They want music in the hallways at lunch.', 'They want a costume day.', 'They want the cafeteria to try new food.', 'They want a longer break, just this once.']),
    ignored: { everyone: -1 },
    options: [
      { label: 'Yes', minutes: 4, effects: { everyone: 2, staff: -1.2 } },
      { label: 'Yes, and pay for something special', minutes: 5, effects: { everyone: 3.5, cost: 1500 } },
      { label: 'Not now', minutes: 3, safe: true, effects: { everyone: -0.6, staff: 0.4 } },
    ],
  },
  reporter: {
    label: 'Reporter', icon: '✉', size: 'big', patience: 90, visitor: 'reporter',
    weight: () => 0.4,
    make: (school) => ({ at: school.tileIndex(SCHOOL_PATH.left, SCHOOL_PATH.top) }),
    text: () => 'The town\'s newspaper wants to write about the school.',
    cause: () => 'A clean school with happy students makes a good story.',
    ignored: { town: -1 },
    options: [
      { label: 'Show them around', minutes: 25, effects: (school) => ({ town: school.averageDirt() < 25 && school.approval.students >= 50 ? 3 : -2.5 }) },
      { label: 'A short interview', minutes: 8, safe: true, effects: { town: 0.8 } },
      { label: 'No comment', minutes: 2, effects: { town: -0.8 } },
    ],
  },
};

const PROBLEM_RULES = {
  perDay: 3.4, perStudent: 0.055,    // how many come up a day: this, plus this for every student (not all of them start, see supervision.js)
  open: 2, openPerStudent: 0.025,    // the most at once
  reach: 1.7,                        // how close the principal has to be, in tiles
  together: 8,                       // two students in one issue: at most this far from each other
  late: 30,                          // after an answer, the principal has this many minutes more to get back to it
  waits: 4.5,                        // students stop and wait when the principal is this close
  secretaryTime: 1.5,                // visitors wait this much longer with a secretary
  assistantAfter: 0.25,              // the assistant principal takes what's left alone for this share of its time
  memory: 5,                         // school days these moods last
  townMemory: 9,
  disorder: { fades: 0.85, students: -0.9, staff: -0.8, most: -11 },   // ignored problems add up: each costs this much mood, and a share fades every day
  promise: { days: 6, better: 2, kept: 1.5, broken: -4 },
};
