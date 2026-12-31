// data/rooms.js - part of the school game (index.html lists every file).
//  The kinds of room. The player closes in an area with walls and doors, and
//  picks what it's for. A room works once it has everything it needs.
//
//   label:   its name;  short: on the map
//   needs:   furniture it can't do without: { desk: 6 }
//   doors:   how many doors it needs, one of them to the outside (nothing: any door will do)
//   seat:    the furniture students use here (their number = how many fit).
//            'floor': they stand anywhere (a gym)
//   water:   true: it needs water pipes
//   minSize: the fewest floor tiles
//   goodSize: smaller than this many tiles, and it's cramped: it works, but
//            the people in it like it less (see crampedAmount in rooms.js)
//   text:    what it's good for
//   front, bottom, side, fill: how "Auto Furnish" fills it (see furnish.js):
//            along the top wall, along the bottom wall, in the middle of the
//            left and right walls, and in rows in between. tables: true:
//            cafeteria tables, with room to walk around them. line: along the
//            longest wall. facing: true: the seats face each other in pairs of rows
//            desk: true: it faces the room ('up': the top wall)
//   restroom: true: people can go to the toilet here.  adults: true: only the staff
//   items:   what else fits here: the room panel shows it too
const ROOM_TYPES = {
  classroom:  { label: 'Classroom', short: 'Room', teaching: true, seat: 'desk', needs: { desk: 6, teacherdesk: 1, board: 1 }, minSize: 16, goodSize: 30,
    text: 'Any subject can be taught here.', front: ['board', 'bookshelf', 'plant', 'bin'], desk: true, fill: 'desk' },
  lab:        { label: 'Science lab', short: 'Lab', teaching: true, seat: 'labbench', water: true, needs: { labbench: 6, teacherdesk: 1, board: 1, sink: 1 }, minSize: 16, goodSize: 36,
    text: 'Students learn science better here.', front: ['board', 'sink', 'sink', 'bin'], desk: true, fill: 'labbench' },
  art:        { label: 'Art room', short: 'Art', teaching: true, seat: 'easel', water: true, needs: { easel: 6, teacherdesk: 1, sink: 1 }, minSize: 16, goodSize: 36,
    text: 'Students learn art better here.', front: ['sink', 'sink', 'bookshelf', 'bin'], desk: true, fill: 'easel' },
  computers:  { label: 'Computer room', short: 'Computers', teaching: true, seat: 'computer', needs: { computer: 6, teacherdesk: 1, board: 1 }, minSize: 16, goodSize: 30,
    text: 'Makes Computers possible as an elective.', front: ['board', 'plant', 'bin'], desk: true, fill: 'computer' },
  workshop:   { label: 'Workshop', short: 'Shop', teaching: true, seat: 'workbench', needs: { workbench: 6, teacherdesk: 1 }, minSize: 16, goodSize: 42,
    text: 'Makes Shop possible as an elective.', front: ['bookshelf', 'bin'], desk: true, fill: 'workbench' },
  music:      { label: 'Music room', short: 'Music', teaching: true, seat: 'instrument', needs: { instrument: 6, teacherdesk: 1 }, minSize: 16, goodSize: 36,
    text: 'Makes Music possible as an elective.', front: ['board', 'bookshelf', 'bin'], desk: true, fill: 'instrument' },
  gym:        { label: 'Gym', short: 'Gym', teaching: true, seat: 'floor', needs: { hoop: 2 }, minSize: 60, goodSize: 120,
    text: 'Students learn PE better here.', side: 'hoop' },
  boys:       { label: 'Boys\' restroom', short: 'Boys', restroom: true, water: true, needs: { stall: 2, sink: 1 }, minSize: 6,
    text: 'You need a girls\' restroom too, or single-stall ones.', line: 'stall', bottom: ['sink', 'sink'] },
  girls:      { label: 'Girls\' restroom', short: 'Girls', restroom: true, water: true, needs: { stall: 2, sink: 1 }, minSize: 6,
    text: 'You need a boys\' restroom too, or single-stall ones.', line: 'stall', bottom: ['sink', 'sink'] },
  single:     { label: 'Single-stall restroom', short: 'Restroom', restroom: true, water: true, needs: { stall: 1, sink: 1 }, minSize: 4,
    text: 'For everyone, one person at a time. One for every 20 students can replace the boys\' and girls\' rooms.', front: ['stall'], bottom: ['sink'] },
  staffrestroom: { label: 'Staff restroom', short: 'Staff WC', restroom: true, adults: true, water: true, needs: { stall: 1, sink: 1 }, minSize: 4,
    text: 'For the adults. You can\'t open without it, or a single-stall restroom.', front: ['stall', 'stall'], bottom: ['sink'] },
  cafeteria:  { label: 'Cafeteria', short: 'Cafeteria', seat: 'bench', needs: { bench: 12, cafetable: 6, counter: 1 }, minSize: 30, goodSize: 60,
    text: 'Classes eat lunch here in turns. The food comes from a kitchen, close by if you can.', front: ['counter', 'counter', 'counter', 'bin'], tables: true },
  kitchen:    { label: 'Kitchen', short: 'Kitchen', water: true, needs: { stove: 1, fridge: 1, counter: 1 }, minSize: 8, goodSize: 24,
    text: 'A cook makes lunch here, and brings it to the counter in the cafeteria. No kitchen, no lunch.', items: ['sink'], front: ['stove', 'fridge', 'counter', 'counter'] },
  secure:     { label: 'Secure entrance', short: 'Entrance', needs: {}, doors: 2, minSize: 6, goodSize: 12,
    text: 'Parents come in here. They may walk alone from here to offices that are joined to it by a door. Anywhere else, someone has to walk with them. You can build more than one.', items: ['sofa'], front: ['chair', 'chair', 'plant', 'bin'] },
  office:     { label: 'Principal\'s office', short: 'Principal', needs: { teacherdesk: 1, chair: 1 }, minSize: 6, goodSize: 16,
    text: 'Yours. You can\'t open without it. Visitors wait for you here.', front: ['bookshelf', 'plant'], desk: true, bottom: ['chair', 'chair'] },
  assistantoffice: { label: 'Assistant principal\'s office', short: 'Assistant', needs: { teacherdesk: 1, chair: 1 }, minSize: 6, goodSize: 16,
    text: 'An assistant principal works here: they take the issues you can\'t get to.', front: ['bookshelf', 'plant'], desk: true, bottom: ['chair', 'chair'] },
  mainoffice: { label: 'Main office', short: 'Main office', needs: { teacherdesk: 1, chair: 2 }, minSize: 8, goodSize: 20,
    text: 'A secretary works here. Visitors check in and wait longer, and being late costs students less.', front: ['bookshelf', 'plant', 'bin'], desk: true, bottom: ['chair', 'chair', 'chair'] },
  security:   { label: 'Security office', short: 'Security', needs: { teacherdesk: 1, monitor: 1 }, minSize: 6, goodSize: 12,
    text: 'A guard starts from here and walks the hallways: less trouble around them.', front: ['monitor', 'monitor', 'bookshelf'], desk: 'up' },
  conference: { label: 'Conference room', short: 'Conference', needs: { table: 4, board: 1 }, minSize: 12, goodSize: 20,
    text: 'Talks with parents and upset staff happen here, and go a bit better.', front: ['board', 'plant'], fill: 'table', facing: true },
  staffroom:  { label: 'Staff room', short: 'Staff', needs: { table: 1, sofa: 1 }, minSize: 6, goodSize: 20,
    text: 'Staff rest here between classes, and like you for it.', items: ['bookshelf', 'counter', 'chair'], front: ['sofa', 'sofa', 'plant'], bottom: ['table', 'table', 'table'] },
  custodian:  { label: 'Custodian\'s office', short: 'Custodian', water: true, needs: { shelf: 1, mopsink: 1, teacherdesk: 1 }, minSize: 6, goodSize: 9,
    text: 'Where custodians keep their things. You can do without, but cleaning is slower.', front: ['shelf', 'mopsink'], desk: true },
  mechanical: { label: 'Mechanical room', short: 'Mechanical', water: true, needs: { boiler: 1, electric: 1 }, minSize: 6,
    text: 'Heat, water and power come from here. Without one, rooms are cold and the building wears out faster.', front: ['boiler', 'electric'] },
  library:    { label: 'Library', short: 'Library', seat: 'table', needs: { bookshelf: 4, table: 4 }, minSize: 20, goodSize: 48,
    text: 'Raises every grade a little: twice as much with a librarian.', items: ['sofa', 'board', 'teacherdesk'], frontFill: 'bookshelf', fill: 'table', facing: true },
  nurse:      { label: 'Nurse\'s office', short: 'Nurse', water: true, needs: { cot: 1, teacherdesk: 1 }, minSize: 6, goodSize: 16,
    text: 'A nurse works here: fewer sick days.', front: ['cot', 'cot', 'sink'], desk: true },
  counseling: { label: 'Counselor\'s office', short: 'Counselor', needs: { teacherdesk: 1, chair: 1 }, minSize: 6, goodSize: 12,
    text: 'A counselor works here: calmer, happier students.', front: ['bookshelf', 'plant'], desk: true, bottom: ['chair', 'chair'] },
};

// The tabs of the Construction panel, in two rows: things are grouped by what they
// are, and everything is in exactly one place (keys of TOOLS).
const BUILD_TABS = [
  { key: 'walls', row: 'Building', label: 'Walls, Windows, Doors', tools: ['wall', 'window', 'door', 'tempwall', 'removewalls'] },
  { key: 'floors', row: 'Building', label: 'Floors and Paths', tools: Object.keys(COVERS).concat('portable', 'removefloor') },
  { key: 'fences', row: 'Building', label: 'Fences', tools: ['metalfence', 'gate', 'fence', 'removefence'] },
  { key: 'classroom', row: 'Furniture', label: 'Classroom Furniture', tools: ['desk', 'board', 'teachereasel', 'labbench', 'easel', 'computer', 'workbench', 'instrument', 'hoop'] },
  { key: 'seating', row: 'Furniture', label: 'Tables and Seating', tools: ['lunchtable', 'table', 'chair', 'sofa'] },
  { key: 'office', row: 'Furniture', label: 'Office and Nurse', tools: ['teacherdesk', 'monitor', 'cot'] },
  { key: 'kitchen', row: 'Furniture', label: 'Kitchen', tools: ['counter', 'stove', 'fridge'] },
  { key: 'utility', row: 'Furniture', label: 'Restroom and Utility', tools: ['stall', 'sink', 'mopsink', 'boiler', 'electric'] },
  { key: 'storage', row: 'Furniture', label: 'Storage and Decor', tools: ['locker', 'bookshelf', 'shelf', 'bin', 'plant'] },
];
BUILD_TABS.filter((t) => t.row === 'Furniture').forEach((t) => t.tools.push('removefurniture'));
// The tabs of the Room and Wing Zoning panel (zones.js). 'hall': rooms without a use are hallways.
const ROOM_GROUPS = [
  { key: 'teaching', label: 'Teaching', rooms: ['classroom', 'lab', 'art', 'computers', 'workshop', 'music', 'gym', 'library'] },
  { key: 'offices', label: 'Offices', rooms: ['office', 'secure', 'assistantoffice', 'mainoffice', 'counseling', 'nurse', 'security', 'conference'] },
  { key: 'shared', label: 'Food, Staff and Restrooms', rooms: ['cafeteria', 'kitchen', 'staffroom', 'boys', 'girls', 'single', 'staffrestroom'] },
  { key: 'care', label: 'Building Care', rooms: ['custodian', 'mechanical'] },
];
// The tool that places a kind of building. (Benches come with their table.)
function toolFor(kind) {
  return kind === 'bench' || kind === 'cafetable' ? 'lunchtable' : kind;
}
// Their colours on the map (see overlays.js) and in the panels.
const ROOM_COLORS = {
  classroom: 0x4d9be6, lab: 0x30e1b9, art: 0xf04f78, computers: 0x4d65b4, workshop: 0xcd683d, music: 0xa884f3, gym: 0xf79617, library: 0x9e4539,
  office: 0xf9c22b, assistantoffice: 0xfbb954, mainoffice: 0xfbff86, secure: 0x8ff8e2, counseling: 0xeaaded, nurse: 0xf68181, security: 0x484a77, conference: 0xe6904e,
  kitchen: 0x91db69, staffrestroom: 0x9babb2, cafeteria: 0x1ebc73, staffroom: 0x239063, boys: 0x8fd3ff, girls: 0xfca790, single: 0xc7dcd0, custodian: 0xab947a, mechanical: 0x7f708a,
};

// What makes a kind of room better, but it works without: tool keys (for the room panel).
function roomExtras(use) {
  const t = ROOM_TYPES[use];
  const kinds = [t.fill, t.side, t.frontFill, t.line].concat(t.front || [], t.bottom || [], t.items || [], 'bin', 'plant');
  return [...new Set(kinds.filter((k) => k).map(toolFor))].filter((k) => !Object.keys(t.needs).map(toolFor).includes(k));
}
// The tools that make a room into something: TOOLS['room-lab']...
for (const use of Object.keys(ROOM_TYPES).concat('hall')) {
  TOOLS['room-' + use] = { act: 'room', use: use === 'hall' ? null : use, shape: 'box', label: use === 'hall' ? 'Make it a hallway' : 'Make it: ' + ROOM_TYPES[use].label,
    hint: use === 'hall' ? 'Click a room or a planned zone, or drag over several: they become hallways.' : 'Drag a box to plan the room (walls can come later), or click a closed-in room.' };
}
const HALL = { label: 'Hallway', least: 6 };   // least: tiles, for students to hang around in

const RESTROOMS = Object.keys(ROOM_TYPES).filter((key) => ROOM_TYPES[key].restroom);
const SINGLE_STALL = { students: 20 };   // one single-stall restroom for this many students

const ROOM_QUALITY = { min: -6, max: 6 };   // what a room can do to a grade
// Cramped rooms: too small, or too little floor for each seat. least and most:
// points of quality. students, staff: how much of it their mood feels.
const CRAMPED = { seat: 1.8, least: -0.5, most: -3, students: 2, staff: 2.5 };
