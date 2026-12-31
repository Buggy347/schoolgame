// data/emails.js - part of the school game (index.html lists every file).
//  The emails the principal gets, from parents, teachers and students. A new
//  one is one more entry here.
//
//   from:    'parent', 'teacher' or 'student': who writes
//   subject: the line in the list;  about: how people remember it ("An email about ...")
//   weight(school): how likely it is now, compared to the others (0: it can't come)
//   make(school):   who it's about: { students: [id], teacher (id), period (of the class
//                   it's about) }, or null. For a parent, students[0] is their child
//   text(school, who): what it says. who: { student, teacher } (the people, or null)
//   options: three answers: { label, effects, safe (what autorespond picks), memory
//            (what people remember, instead of "about") }. EFFECTS: see data/problems.js
//   ignored: the effects when nobody answers in time;  comes: true: then the
//            parent comes to the school in person, the next day

const EMAIL_RULES = {
  perDay: 1, perStudent: 0.015,   // how many come on a school day: this, plus this for every student
  from: 7 * 60 + 30, to: 15 * 60, // when they come
  days: 1,                        // days you have after the day it came, to answer
  open: 8,                        // never more than this wait for an answer
  again: 5,                       // days before the same kind comes again
  keep: 40,                       // how many stay in the list
  parents: 0.5,                   // this share of the angry parents writes, instead of coming to the school
  auto: 45,                       // with autorespond on, the principal answers after this many minutes
};

const EMAILS = {
  // ----- PARENTS -----
  grades: {
    from: 'parent', subject: 'These grades can\'t be right', about: 'grades',
    weight: () => 0,   // (comes in the place of an angry parent: see rollProblems)
    make: (school) => school.withUnhappyParent(),
    text: (school, who) => 'I looked at ' + who.student.first + '\'s grades last night, and I am not happy. I think ' + school.nameOf(who.teacher) + ' isn\'t doing a good job. What are you going to do about it?',
    options: [
      { label: 'Thank them, and look into it', safe: true, effects: { town: 0.8, teacher: -1.5 } },
      { label: 'Stand by the teacher', effects: { town: -1.2, teacher: 5 } },
      { label: 'Promise better grades', effects: { town: 2, teacher: -2, promise: true } },
    ],
    ignored: { town: -0.8 }, comes: true,
  },
  hungry: {
    from: 'parent', subject: 'No lunch today?', about: 'lunch',
    weight: (school) => (school.students.some((s) => s.here && s.ate === false) ? 3 : 0),
    make: (school) => school.emailStudent((s) => s.ate === false),
    text: (school, who) => who.student.first + ' sent me a message: no lunch today! How can anyone learn on an empty stomach?',
    options: [
      { label: 'Say sorry, and explain', safe: true, effects: { town: 0.4 } },
      { label: 'Pay for snacks', effects: { cost: 300, town: 1, students: 4 } },
      { label: 'They can pack a lunch', effects: { town: -1.2, students: -2 } },
    ],
    ignored: { town: -1 },
  },
  safety: {
    from: 'parent', subject: 'Is the school safe?', about: 'safety',
    weight: (school) => Math.min(3, school.disorder * 1.5),
    make: (school) => school.emailStudent(),
    text: (school, who) => who.student.first + ' tells me there is trouble at school, and that nobody comes to stop it. Should I be worried?',
    options: [
      { label: 'Explain what you\'re doing', safe: true, effects: { town: 0.5 } },
      { label: 'Hold a parents\' evening', effects: { cost: 800, town: 2.2, staff: -0.6 }, memory: 'A parents\' evening' },
      { label: 'It isn\'t that bad', effects: { town: -1 } },
    ],
    ignored: { town: -1.2 },
  },
  homework: {
    from: 'parent', subject: 'Too much homework', about: 'homework',
    weight: () => 0.8,
    make: (school) => school.emailClass(),
    text: (school, who) => who.student.first + ' sat over homework from ' + school.nameOf(who.teacher) + ' until midnight. Again! Children need to sleep, too.',
    options: [
      { label: 'Ask the teacher to give less', effects: { town: 0.8, students: 3, teacher: -3 } },
      { label: 'Say that homework helps', effects: { town: -0.6, students: -1.5, teacher: 2 } },
      { label: 'Suggest that they talk', safe: true, effects: { town: 0.3 } },
    ],
    ignored: { town: -0.6 },
  },
  thanks: {
    from: 'parent', subject: 'Thank you!', about: 'a thank-you',
    weight: (school) => (school.students.some((s) => s.mood >= 65) ? 0.8 : 0),
    make: (school) => school.emailClass((s) => s.mood >= 65),
    text: (school, who) => who.student.first + ' loves going to school this year, and ' + school.nameOf(who.teacher) + ' is a big reason for it. I just wanted you to know.',
    options: [
      { label: 'Thank them', safe: true, effects: { town: 0.4 } },
      { label: 'Pass it on to the teacher', effects: { teacher: 5 } },
      { label: 'Put it in the newsletter', effects: { town: 0.8, cost: 100 } },
    ],
    ignored: {},
  },

  // ----- TEACHERS -----
  bigclass: {
    from: 'teacher', subject: 'My class is too big', about: 'big classes',
    weight: (school) => (school.lessons.some((l) => school.studentsIn(l).length > 22) ? 1.5 : 0),
    make: (school) => school.emailTeacher((t) => school.lessons.some((l) => l.teacher === t.id && school.studentsIn(l).length > 22)),
    text: (school, who) => 'I have ' + Math.max(...school.lessons.filter((l) => l.teacher === who.teacher.id).map((l) => school.studentsIn(l).length)) + ' students in one class. I can\'t help them all. Another teacher would make a big difference.',
    options: [
      { label: 'Thank them for telling you', safe: true, effects: { teacher: 1.5 } },
      { label: 'Pay for extra materials', effects: { cost: 600, teacher: 5 } },
      { label: 'Everyone has big classes', effects: { teacher: -4 } },
    ],
    ignored: { teacher: -4 },
  },
  dirty: {
    from: 'teacher', subject: 'The school is dirty', about: 'the dirt',
    weight: (school) => Math.max(0, school.averageDirt() - 20) / 8,
    make: (school) => school.emailTeacher(),
    text: () => 'Have you looked at the floors lately? There is trash everywhere. It\'s hard to be proud of a school like this.',
    options: [
      { label: 'Pay for a big cleanup', effects: { cost: 1200, clean: true, teacher: 4 } },
      { label: 'Ask everyone to pick up trash', safe: true, effects: { teacher: 1.5, everyone: -0.4 } },
      { label: 'It looks fine to me', effects: { teacher: -4, staff: -0.4 } },
    ],
    ignored: { teacher: -3 },
  },
  supplies: {
    from: 'teacher', subject: 'We need more supplies', about: 'supplies',
    weight: (school) => ({ none: 2.5, basic: 1 }[school.policy.supplies] || 0),
    make: (school) => school.emailTeacher(),
    text: () => 'We\'re out of paper again, and half of the markers are dry. I bought some with my own money. Could the school help?',
    options: [
      { label: 'Order what they need', effects: { cost: 700, teacher: 6 } },
      { label: 'Pay back what they spent', safe: true, effects: { cost: 150, teacher: 2 } },
      { label: 'There\'s no money for that', effects: { teacher: -4 } },
    ],
    ignored: { teacher: -4 },
  },
  trip: {
    from: 'teacher', subject: 'An idea: a museum trip', about: 'the museum trip',
    weight: () => 0.7,
    make: (school) => school.emailTeacher(),
    text: () => 'I would love to take some students to the museum on a Saturday. They would talk about it for weeks. What do you think?',
    options: [
      { label: 'Yes, the school pays', effects: { cost: 1500, teacher: 5, everyone: 1.5, town: 0.5 }, memory: 'A museum trip' },
      { label: 'Yes, if the families pay', safe: true, effects: { teacher: 2, everyone: 0.6, town: -0.5 }, memory: 'A museum trip' },
      { label: 'Not this year', effects: { teacher: -2.5 } },
    ],
    ignored: { teacher: -3 },
  },
  coffee: {
    from: 'teacher', subject: 'An idea for the staff room', about: 'a coffee machine',
    weight: (school) => (school.roomsFor('staffroom').length > 0 ? 0.6 : 0),
    make: (school) => school.emailTeacher(),
    text: () => 'The coffee machine in the staff room makes a sad noise, and sadder coffee. A new one would make everybody\'s morning better.',
    options: [
      { label: 'Buy a really good one', effects: { cost: 900, staff: 1.8 }, memory: 'A new coffee machine' },
      { label: 'Buy a simple one', safe: true, effects: { cost: 250, staff: 0.7 }, memory: 'A new coffee machine' },
      { label: 'Bring your own coffee', effects: { teacher: -2, staff: -0.4 } },
    ],
    ignored: { teacher: -2 },
  },
  falling: {
    from: 'teacher', subject: 'I\'m worried about a student', about: 'bad grades',
    weight: (school) => (school.students.some((s) => (school.averageOf(s) || 100) < 68) ? 1.4 : 0),
    make: (school) => school.emailClass((s) => (school.averageOf(s) || 100) < 68, true),
    text: (school, who) => school.nameOf(who.student) + ' is falling behind in my class. I don\'t think it\'s laziness. Can we do something before it\'s too late?',
    options: [
      { label: 'Pay for a tutor', effects: { cost: 400, grade: 4, students: 1, teacher: 3 } },
      { label: 'Ask the teacher to help more', safe: true, effects: { grade: 1.5, teacher: -1.5 } },
      { label: 'Wait and see', effects: { students: -2, teacher: -2 } },
    ],
    ignored: { students: -2, teacher: -3 },
  },

  // ----- STUDENTS -----
  locker: {
    from: 'student', subject: 'I don\'t have a locker', about: 'a locker',
    weight: (school) => (school.studentsWithoutLocker() > 0 ? 1.8 : 0),
    make: (school) => school.emailStudent((s) => !school.hasLocker(s)),
    text: () => 'I carry all my books around, all day. My back hurts. My friends have a locker. Why don\'t I?',
    options: [
      { label: 'Say sorry: you\'re working on it', safe: true, effects: { students: 1 } },
      { label: 'Give them a second set of books', effects: { cost: 200, students: 5 } },
      { label: 'It\'s good exercise', effects: { students: -4 } },
    ],
    ignored: { students: -3 },
  },
  food: {
    from: 'student', subject: 'The cafeteria food', about: 'the food',
    weight: (school) => (school.hasKitchen() ? 0.8 : 0),
    make: (school) => school.emailStudent(),
    text: () => 'Can we PLEASE have something new for lunch? It\'s always the same. Even my dog looked sad when I told him about it.',
    options: [
      { label: 'Try a new menu', effects: { cost: 800, everyone: 1.5 }, memory: 'A new menu' },
      { label: 'Let the students vote', safe: true, effects: { everyone: 0.7, staff: -0.4 }, memory: 'A vote about lunch' },
      { label: 'The menu stays', effects: { students: -3 } },
    ],
    ignored: { students: -2.5 },
  },
  spirit: {
    from: 'student', subject: 'An idea: spirit week', about: 'spirit week',
    weight: () => 0.7,
    make: (school) => school.emailStudent(),
    text: () => 'What if we had a spirit week? Pajama day, crazy hair day, school colors day... It would be so much fun, and it\'s almost free!',
    options: [
      { label: 'Yes, a whole week', effects: { everyone: 1.6, staff: -1 }, memory: 'Spirit week' },
      { label: 'Yes, but one day', safe: true, effects: { everyone: 0.7, staff: -0.2 }, memory: 'Spirit day' },
      { label: 'No, school is for learning', effects: { students: -3, everyone: -0.4, staff: 0.5 } },
    ],
    ignored: { students: -3 },
  },
  hard: {
    from: 'student', subject: 'I need help with a class', about: 'help with a class',
    weight: () => 0.7,
    make: (school) => school.emailClass((s) => (school.averageOf(s) || 100) < 78, true),
    text: (school, who) => 'I really try in the class of ' + school.nameOf(who.teacher) + ', but I just don\'t get it. I\'m too shy to say it in front of everyone.',
    options: [
      { label: 'Pay for a tutor', effects: { cost: 400, grade: 4, students: 3 } },
      { label: 'Ask the teacher to help', safe: true, effects: { grade: 1.5, students: 2, teacher: -1.5 } },
      { label: 'Study harder', effects: { students: -4 } },
    ],
    ignored: { students: -4 },
  },
  hello: {
    from: 'student', subject: 'Just saying thanks', about: 'a thank-you',
    weight: (school) => (school.students.some((s) => s.mood >= 68) ? 0.5 : 0),
    make: (school) => school.emailStudent((s) => s.mood >= 68),
    text: () => 'I know you mostly get complaints. So here is something else: I like it here. That\'s all. Have a nice day!',
    options: [
      { label: 'Write something nice back', safe: true, effects: { students: 4 } },
      { label: 'Share it with the staff', effects: { staff: 0.6, students: 1 } },
      { label: 'Send a smiley', effects: { students: 2 } },
    ],
    ignored: {},
  },
};
