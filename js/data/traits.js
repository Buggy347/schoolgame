// data/traits.js - part of the school game (index.html lists every file).
//  Personality and background of students, and personality of staff. A new one
//  is one more entry. What an entry can do:
//    grade:    points on every grade;  subject: { Science: 3 }: on one subject
//    mood:     points on their own mood
//    trouble:  how often they get into trouble (2 = twice as often)
//    absent:   how often they're away
//    late:     minutes later in the morning
//    help:     who makes it better (a staff role): then "helped" is what's left

const TRAITS = {
  hardWorking: { name: 'Hard-working', text: 'Learns more from every class', grade: 5 },
  clown:       { name: 'Class clown', text: 'Cheerful, not always at the right moment', grade: -2, mood: 5, trouble: 1.6 },
  shy:         { name: 'Shy', text: 'Quiet, rarely in trouble', mood: -3, trouble: 0.5 },
  hotHeaded:   { name: 'Hot-headed', text: 'Gets into fights sooner', trouble: 2.2 },
  curious:     { name: 'Curious', text: 'Asks good questions, best of all in science', grade: 2, subject: { Science: 4, 'Social Studies': 2 } },
  leader:      { name: 'A leader', text: 'Others listen to them', mood: 3, grade: 1 },
  distracted:  { name: 'Easily distracted', text: 'Learns less from every class', grade: -4 },
  kind:        { name: 'Kind', text: 'Calms others down', mood: 3, trouble: 0.3 },
  creative:    { name: 'Creative', text: 'Shines in art, music and drama', subject: { Art: 7, Music: 7, Drama: 7, English: 2 } },
  practical:   { name: 'Practical', text: 'Learns by doing', subject: { Shop: 8, Science: 2, Math: 1, English: -2 } },
};

const BACKGROUNDS = {
  job:       { name: 'Works after school', text: 'Often tired. A counselor helps to plan it.', grade: -3, help: 'counselor', helped: 0.5 },
  bus:       { name: 'Long bus ride', text: 'Comes in later than the others.', late: 14 },
  newcomer:  { name: 'New in town', text: 'Doesn\'t know anyone yet. Passes after a year; a counselor helps.', mood: -8, help: 'counselor', helped: 0.4, years: 1 },
  language:  { name: 'Learning English', text: 'Gets easier every year. A counselor finds extra lessons.', grade: -5, subject: { English: -4, Spanish: 3 }, help: 'counselor', helped: 0.5, years: 3 },
  siblings:  { name: 'Looks after siblings', text: 'Has to miss a day now and then.', absent: 2.5, mood: -1 },
  tutor:     { name: 'Has a tutor', text: 'Extra help at home.', grade: 5 },
  sporty:    { name: 'Sporty family', text: 'Always moving.', subject: { PE: 9 }, mood: 2 },
  readers:   { name: 'A house full of books', text: 'Reads a lot at home.', subject: { English: 5, 'Social Studies': 4 } },
  grandparents: { name: 'Lives with grandparents', text: 'Good stories, early dinners.', mood: 1, subject: { 'Social Studies': 2 } },
};
const TRAIT_CHANCES = { secondTrait: 0.45, background: 0.7, secondBackground: 0.2 };

const STAFF_TRAITS = {
  inspiring: { name: 'Inspiring', text: 'Students learn more', grade: 3 },
  strict:    { name: 'Strict', text: 'Less trouble in class, less fun too', management: 14, studentMood: -1.5 },
  patient:   { name: 'Patient', text: 'Good with students who struggle', grade: 1, management: 6 },
  funny:     { name: 'Funny', text: 'Students like these classes', studentMood: 2 },
  stressed:  { name: 'Easily stressed', text: 'Lower mood', mood: -7 },
  cheerful:  { name: 'Cheerful', text: 'Higher mood', mood: 7 },
  energetic: { name: 'Energetic', text: 'Works faster', speed: 1.3 },
  dry:       { name: 'Dry', text: 'Knows a lot, tells it slowly', studentMood: -2, grade: 1 },
};

// The jobs. salary: a year's pay for someone average.
const ROLES = {
  teacher:     { label: 'Teacher', salary: 52000, text: 'Teaches a main and a second subject.' },
  custodian:   { label: 'Custodian', salary: 34000, text: 'Cleans, and mops up spills. One for about 60 students.' },
  cook:        { label: 'Cook', salary: 32000, text: 'Makes lunch in the cafeteria. One for about 80 students.' },
  maintenance: { label: 'Maintenance worker', salary: 41000, text: 'Slows down the wear of the building and fixes small things.' },
  counselor:   { label: 'Counselor', salary: 48000, room: 'counseling', text: 'Calms and helps students. Needs an office of their own.' },
  nurse:       { label: 'Nurse', salary: 45000, room: 'nurse', text: 'Fewer sick days, and takes care of the ill. Needs a nurse\'s office.' },
  assistant:   { label: 'Assistant principal', salary: 74000, room: 'assistantoffice', text: 'Takes the issues you can\'t get to in time. Needs an office of their own.' },
  secretary:   { label: 'Secretary', salary: 33000, room: 'mainoffice', text: 'Visitors wait longer, and being late costs students less. Needs a main office.' },
  guard:       { label: 'Security guard', salary: 36000, room: 'security', text: 'Walks the hallways: less trouble around them. Needs a security office.' },
  librarian:   { label: 'Librarian', salary: 42000, room: 'library', text: 'Finds every student the right book: the library helps grades twice as much.' },
};
