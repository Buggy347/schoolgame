// data/systems.js - part of the school game (index.html lists every file).
//  What wears out in a building. Every section has all four, from 100 (new) to 0.
//    years:  how long until it's worn out completely
//    price:  replacing it, for each floor tile (construction money)
//    work:   worker-minutes for each tile
//    noisy:  true: classes nearby hear it
//    repair: a repair, for each tile (running money): cheap, but doesn't last
//    broken: what the player reads when it breaks down
const SYSTEMS = {
  roof:    { label: 'Roof', years: 10, price: 90, work: 5, noisy: true, repair: 9, broken: 'The roof leaks' },
  heating: { label: 'Heating', years: 8, price: 70, work: 3, repair: 8, broken: 'The heating is broken' },
  pipes:   { label: 'Pipes', years: 9, price: 45, work: 3, repair: 7, broken: 'A water pipe burst' },
  wiring:  { label: 'Wiring', years: 11, price: 55, work: 3, repair: 8, broken: 'The power keeps failing' },
};
const WEAR = {
  worn: 40,            // under this, things break down...
  breakChance: 0.11,   // ...with this chance a day when it's at 0
  maintenance: 0.6,    // with a maintenance worker, it wears this much slower
  ownRepairs: 0.5,     // ...and repairs cost this much
  repaired: 18,        // what a repair adds...
  repairedMost: 62,    // ...and how good it can get that way
  portable: 1.5,       // portable classrooms wear faster...
  portableQuality: -1.5, portablesFine: 2, perPortable: -1.2,   // ...aren't nice, and the town minds more than two of them
  wornQuality: -0.6, brokenQuality: -2.5,
  noMechanical: 1.5, coldQuality: -1.5,   // without a working mechanical room: faster wear, and colder rooms
};
