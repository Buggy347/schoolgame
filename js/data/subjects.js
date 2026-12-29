// data/subjects.js - part of the school game (index.html lists every file).
//  What is taught, and the rules of the schedule.

// One entry per subject:
//   core:  true: in the state tests
//   set:   which semester it's in: 0 and 1 swap for every other grade,
//          so teachers have work all year
//   rooms: the kinds of room it can be taught in, the best first. In any
//          other than the first, "without" is what it costs the grade.
//   elective: true: a class only takes two of these
const SUBJECTS = {
  'English':        { core: true, set: 0, rooms: ['classroom'], color: 0x4d9be6 },
  'Math':           { core: true, set: 0, rooms: ['classroom'], color: 0xe83b3b },
  'PE':             { set: 0, rooms: ['gym', 'classroom'], without: -6, noRoom: 'No gym', color: 0xf79617 },
  'Science':        { core: true, set: 1, rooms: ['lab', 'classroom'], without: -4, noRoom: 'No science lab', color: 0x1ebc73 },
  'Social Studies': { core: true, set: 1, rooms: ['classroom'], color: 0xa884f3 },
  'Art':            { set: 1, rooms: ['art', 'classroom'], without: -4, noRoom: 'No art room', color: 0xf04f78 },
  'Spanish':        { elective: true, rooms: ['classroom'], color: 0xf9c22b },
  'Drama':          { elective: true, rooms: ['music', 'classroom'], without: -1, noRoom: 'No stage', color: 0x905ea9 },
  'Music':          { elective: true, rooms: ['music'], fun: 2, color: 0x8ff8e2 },
  'Computers':      { elective: true, rooms: ['computers'], fun: 2, color: 0x4d65b4 },
  'Shop':           { elective: true, rooms: ['workshop'], fun: 2, color: 0xab947a },
};
const CORE_SUBJECTS = Object.keys(SUBJECTS).filter((s) => SUBJECTS[s].core);

// What a teacher of one subject can teach as well.
const SECOND_SUBJECTS = {
  'English': ['Social Studies', 'Drama'],
  'Math': ['Science', 'Computers'],
  'PE': ['Social Studies', 'Spanish'],
  'Science': ['Math', 'PE'],
  'Social Studies': ['English', 'PE'],
  'Art': ['Drama', 'Shop'],
  'Spanish': ['English', 'Art'],
  'Drama': ['English', 'Music'],
  'Music': ['Drama', 'Art'],
  'Computers': ['Math', 'Science'],
  'Shop': ['Art', 'Math'],
};

const SCHEDULE_RULES = {
  tries: 40,          // how many schedules to try; the best one stays
  goodLoad: 3,        // classes a day for a teacher, so there's time to prepare
  mostLoad: 4,        // never more than this (the day has five periods)
  zoneFits: 2.5,      // how much a class likes a room in its own wing (see zones.js)
  zoneOther: 1.5,     // ...and dislikes one in someone else's
  classSize: 24,      // the most students in one class (the player can change it)
  classSizes: [16, 20, 24, 28, 32],
};
