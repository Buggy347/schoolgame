// data/subjects.js - part of the school game (index.html lists every file).
//  What is taught, and the rules of the schedule. Every subject is a course in
//  each grade: Freshman English, Sophomore English...

// One entry per subject:
//   core:  true: in the state tests
//   short: in the small boxes of the schedule
//   rooms: the kinds of room it can be taught in, the best first. In any
//          other than the first, "without" is what it costs the grade.
//   elective: true: every student has two of these, and all of the others
const SUBJECTS = {
  'English':        { core: true, rooms: ['classroom'], color: 0x4d9be6 },
  'Math':           { core: true, rooms: ['classroom'], color: 0xe83b3b },
  'Science':        { core: true, rooms: ['lab', 'classroom'], without: -4, noRoom: 'No science lab', color: 0x1ebc73 },
  'Social Studies': { core: true, short: 'Social St.', rooms: ['classroom'], color: 0xa884f3 },
  'PE':             { rooms: ['gym', 'classroom'], without: -6, noRoom: 'No gym', color: 0xf79617 },
  'Art':            { elective: true, rooms: ['art', 'classroom'], without: -4, noRoom: 'No art room', color: 0xf04f78 },
  'Spanish':        { elective: true, rooms: ['classroom'], color: 0xf9c22b },
  'Drama':          { elective: true, rooms: ['music', 'classroom'], without: -1, noRoom: 'No stage', color: 0x905ea9 },
  'Music':          { elective: true, rooms: ['music'], fun: 2, color: 0x8ff8e2 },
  'Computers':      { elective: true, rooms: ['computers'], fun: 2, color: 0x4d65b4 },
  'Shop':           { elective: true, rooms: ['workshop'], fun: 2, color: 0xab947a },
};
const CORE_SUBJECTS = Object.keys(SUBJECTS).filter((s) => SUBJECTS[s].core);
const REQUIRED_SUBJECTS = Object.keys(SUBJECTS).filter((s) => !SUBJECTS[s].elective);
const ELECTIVES_EACH = 2;
const CLASSES_EACH = REQUIRED_SUBJECTS.length + ELECTIVES_EACH;   // classes a day for a student: seven, and a lunch

const GRADE_LEVELS = [9, 10, 11, 12];
const GRADE_NAMES = {
  9: { one: 'Freshman', many: 'Freshmen', short: 'Fr' }, 10: { one: 'Sophomore', many: 'Sophomores', short: 'So' },
  11: { one: 'Junior', many: 'Juniors', short: 'Jr' }, 12: { one: 'Senior', many: 'Seniors', short: 'Sr' },
};
// "Junior Math", and "Jr Math" for small boxes. (A lesson, or anything with a grade and a subject.)
function courseName(lesson) {
  return GRADE_NAMES[lesson.grade].one + ' ' + lesson.subject;
}
function courseShort(lesson) {
  return GRADE_NAMES[lesson.grade].short + ' ' + (SUBJECTS[lesson.subject].short || lesson.subject);
}

// What a teacher of one subject can teach as well.
const SECOND_SUBJECTS = {
  'English': ['Social Studies', 'Drama'],
  'Math': ['Science', 'Computers'],
  'PE': ['Social Studies', 'Science'],
  'Science': ['Math', 'Computers'],
  'Social Studies': ['English', 'Spanish'],
  'Art': ['Drama', 'Shop'],
  'Spanish': ['English', 'Social Studies'],
  'Drama': ['English', 'Music'],
  'Music': ['Drama', 'Art'],
  'Computers': ['Math', 'Science'],
  'Shop': ['Art', 'Math'],
};

const SCHEDULE_RULES = {
  tries: 40,          // how many schedules to try; the best one stays
  assignTries: 6,     // the same for giving students their classes
  goodLoad: 5,        // classes a day for a teacher, so there's time to prepare
  mostLoad: 6,        // never more than this (the day has eight periods)
  noLunch: 4,         // what it costs when a teacher has no lunch period free
  firstElectives: ['Art', 'Spanish'],   // what's planned when nobody can teach an elective yet
  zoneFits: 2.5,      // how much a class likes a room in its own wing (see zones.js)
  zoneOther: 1.5,     // ...and dislikes one in someone else's
  classSize: 24,      // the most students in one class (the player can change it)
  classSizes: [16, 20, 24, 28, 32],
};
