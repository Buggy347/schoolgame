// data/surprises.js - part of the school game (index.html lists every file).
//  What can hide in the walls of an old, badly kept part of the school. It comes out when a crew tears
//  down a wall or lays pipes close by, or in a survey beforehand.
//    nice:     true: a good one
//    options:  the first is the best way. cost: construction money; days: how
//              long the work stands still; town, students: what they think of
//              it; wear: { roof: -20 } on the wing; mural: true (it stays, and
//              makes the room nicer); skip: true (this spot stays as it is)
const SURPRISES = {
  wiring: {
    label: 'Dangerous wiring', icon: '↯', text: 'The wires behind this wall are worn through, and warm.',
    options: [
      { label: 'Replace them properly', cost: 6500, days: 1 },
      { label: 'Tape them up', cost: 600, days: 0, wear: { wiring: -25 } },
    ],
  },
  water: {
    label: 'Water damage', icon: '≈', text: 'The wall is wet inside, and smells like an old sponge.',
    options: [
      { label: 'Dry it and fix it', cost: 8000, days: 1 },
      { label: 'Paint over it', cost: 700, days: 0, wear: { roof: -15, pipes: -20 }, students: -1 },
    ],
  },
  mural: {
    label: 'A hidden mural', icon: '★', nice: true, text: 'Behind the plaster is a mural, painted by students long ago.',
    options: [
      { label: 'Restore it', cost: 7000, days: 1, town: 4, students: 2, mural: true },
      { label: 'Take a photo and carry on', cost: 100, days: 0, town: 0.5 },
    ],
  },
  capsule: {
    label: 'A time capsule', icon: '★', nice: true, text: 'A metal box with letters: "To the students of the future".',
    options: [
      { label: 'Open it at a party', cost: 1500, days: 0, town: 3, students: 3 },
      { label: 'Read it quietly', cost: 0, days: 0, students: 1 },
    ],
  },
};
const SURPRISE_RULES = {
  reach: 1.5,          // how close to it the work has to be, in tiles
  known: 0.6,          // found in a survey: fixing it as part of the plan costs this much, and stops nothing
  surveyPrice: 18, surveyLeast: 3000, surveyFinds: 0.85,   // for each tile; at the least; the share it finds
  kinds: ['water', 'water', 'wiring', 'wiring', 'mural', 'capsule'],   // what can hide in a wall; twice = more often
};
