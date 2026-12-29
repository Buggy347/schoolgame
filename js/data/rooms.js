// data/rooms.js - part of the school game (index.html lists every file).
//  The kinds of room. The player closes in an area with walls and doors, and
//  picks what it's for. A room works once it has everything it needs.
//
//   label:   its name;  short: on the map
//   needs:   furniture it can't do without: { desk: 6 }
//   seat:    the furniture students use here (their number = how many fit).
//            'floor': they stand anywhere (a gym)
//   water:   true: it needs water pipes
//   minSize: the fewest floor tiles
//   text:    what it's good for
//   front, bottom, side, fill: how "Furnish" fills it (see furnish.js):
//            along the top wall, along the bottom wall, in the middle of the
//            left and right walls, and in rows in between. tables: true:
//            cafeteria tables, with room to walk around them
//   restroom: true: students can go to the toilet here
const ROOM_TYPES = {
  classroom:  { label: 'Classroom', short: 'Room', teaching: true, seat: 'desk', needs: { desk: 6, teacherdesk: 1, board: 1 }, minSize: 16,
    text: 'Any subject can be taught here.', front: ['board', 'bookshelf', 'plant'], desk: true, fill: 'desk' },
  lab:        { label: 'Science lab', short: 'Lab', teaching: true, seat: 'labbench', water: true, needs: { labbench: 6, teacherdesk: 1, board: 1, sink: 1 }, minSize: 16,
    text: 'Students learn science better here.', front: ['board', 'sink', 'sink'], desk: true, fill: 'labbench' },
  art:        { label: 'Art room', short: 'Art', teaching: true, seat: 'easel', water: true, needs: { easel: 6, teacherdesk: 1, sink: 1 }, minSize: 16,
    text: 'Students learn art better here.', front: ['sink', 'sink', 'bookshelf'], desk: true, fill: 'easel' },
  computers:  { label: 'Computer room', short: 'Computers', teaching: true, seat: 'computer', needs: { computer: 6, teacherdesk: 1, board: 1 }, minSize: 16,
    text: 'Makes Computers possible as an elective.', front: ['board', 'plant'], desk: true, fill: 'computer' },
  workshop:   { label: 'Workshop', short: 'Shop', teaching: true, seat: 'workbench', needs: { workbench: 6, teacherdesk: 1 }, minSize: 16,
    text: 'Makes Shop possible as an elective.', front: ['bookshelf', 'bin'], desk: true, fill: 'workbench' },
  music:      { label: 'Music room', short: 'Music', teaching: true, seat: 'instrument', needs: { instrument: 6, teacherdesk: 1 }, minSize: 16,
    text: 'Makes Music possible as an elective.', front: ['board', 'bookshelf'], desk: true, fill: 'instrument' },
  gym:        { label: 'Gym', short: 'Gym', teaching: true, seat: 'floor', needs: { hoop: 2 }, minSize: 60,
    text: 'Students learn PE better here.', side: 'hoop' },
  boys:       { label: 'Boys\' restroom', short: 'Boys', restroom: true, water: true, needs: { stall: 2, sink: 1 }, minSize: 6,
    text: 'You need a girls\' restroom too, or single-stall ones.', frontFill: 'stall', bottom: ['sink', 'sink'] },
  girls:      { label: 'Girls\' restroom', short: 'Girls', restroom: true, water: true, needs: { stall: 2, sink: 1 }, minSize: 6,
    text: 'You need a boys\' restroom too, or single-stall ones.', frontFill: 'stall', bottom: ['sink', 'sink'] },
  single:     { label: 'Single-stall restroom', short: 'Restroom', restroom: true, water: true, needs: { stall: 1, sink: 1 }, minSize: 4,
    text: 'For everyone, one person at a time. One for every 20 students can replace the boys\' and girls\' rooms.', front: ['stall'], bottom: ['sink'] },
  cafeteria:  { label: 'Cafeteria', short: 'Cafeteria', water: true, seat: 'bench', needs: { bench: 12, cafetable: 6, counter: 1 }, minSize: 30,
    text: 'Classes eat lunch here in turns. Needs a cook.', front: ['counter', 'counter', 'counter', 'bin'], tables: true },
  office:     { label: 'Principal\'s office', short: 'Office', needs: { teacherdesk: 1, chair: 1 }, minSize: 6,
    text: 'You meet parents here. Problems in it wait longer.', front: ['bookshelf', 'plant'], desk: true, bottom: ['chair', 'chair'] },
  staffroom:  { label: 'Staff room', short: 'Staff', needs: { table: 1, sofa: 1 }, minSize: 6,
    text: 'Staff rest here between classes, and like you for it.', front: ['sofa', 'sofa', 'plant'], bottom: ['table', 'table', 'table'] },
  custodian:  { label: 'Custodian\'s office', short: 'Custodian', water: true, needs: { shelf: 1, mopsink: 1, teacherdesk: 1 }, minSize: 6,
    text: 'Where custodians keep their things. Without one, cleaning is much slower.', front: ['shelf', 'mopsink'], desk: true },
  mechanical: { label: 'Mechanical room', short: 'Mechanical', water: true, needs: { boiler: 1, electric: 1 }, minSize: 6,
    text: 'Heat, water and power come from here. Without one, rooms are cold and the building wears out faster.', front: ['boiler', 'electric'] },
  library:    { label: 'Library', short: 'Library', seat: 'table', needs: { bookshelf: 4, table: 4 }, minSize: 20,
    text: 'Raises every grade a little.', frontFill: 'bookshelf', fill: 'table' },
  nurse:      { label: 'Nurse\'s office', short: 'Nurse', water: true, needs: { cot: 1, teacherdesk: 1 }, minSize: 6,
    text: 'A nurse works here: fewer sick days.', front: ['cot', 'cot', 'sink'], desk: true },
  counseling: { label: 'Counselor\'s office', short: 'Counselor', needs: { teacherdesk: 1, chair: 1 }, minSize: 6,
    text: 'A counselor works here: calmer, happier students.', front: ['bookshelf', 'plant'], desk: true, bottom: ['chair', 'chair'] },
};

const RESTROOMS = Object.keys(ROOM_TYPES).filter((key) => ROOM_TYPES[key].restroom);
const SINGLE_STALL = { students: 20 };   // one single-stall restroom for this many students

const ROOM_QUALITY = { min: -6, max: 6 };   // what a room can do to a grade
