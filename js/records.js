// records.js - part of the school game (index.html lists every file).
//  Who the students are: making them, what's on their record, and helpers to
//  ask about them. What they do all day: students.js. (Methods of the school
//  scene.)
//
//  A student is plain data:
//    id, first, last, gender ('boy' or 'girl'), grade (9 to 12), schedule and picks (see schedule.js), since (year), look,
//    traits, backgrounds (keys), talents ({ Math: -4 }),
//    courses: { Math: { grade, target, causes, lessons, late, missed } }  this year
//    past: [{ year, grade, average, courses }], mood, moodCauses,
//    memories: [{ text, amount, days }], record: [{ day, text }],
//    days ({ present, late, absent }), trouble (how often this year)

Object.assign(SchoolScene.prototype, {

  startPeople() {
    this.students = [];
    this.nextPersonId = 1;
    this.schoolName = this.schoolName || pick(SCHOOL_NAMES);
    this.graduates = 0;   // since the school opened
  },

  makeStudent(grade) {
    const traits = [pick(Object.keys(TRAITS))];
    if (chance(TRAIT_CHANCES.secondTrait)) {
      traits.push(pick(Object.keys(TRAITS).filter((t) => t !== traits[0])));
    }
    const backgrounds = [];
    if (chance(TRAIT_CHANCES.background)) {
      backgrounds.push(pick(Object.keys(BACKGROUNDS)));
      if (chance(TRAIT_CHANCES.secondBackground)) {
        backgrounds.push(pick(Object.keys(BACKGROUNDS).filter((b) => b !== backgrounds[0])));
      }
    }
    const general = bell(0, 4);   // good at school in general, or not
    const talents = {};
    for (const subject of Object.keys(SUBJECTS)) {
      talents[subject] = Math.round(clamp(general + bell(0, 5), -15, 15));
    }
    const gender = chance(0.5) ? 'boy' : 'girl';
    const student = {
      id: this.nextPersonId++,
      first: pick(chance(0.1) ? EITHER_NAMES : gender === 'boy' ? BOY_NAMES : GIRL_NAMES),
      gender: gender,
      last: pick(LAST_NAMES),
      grade: grade,
      schedule: null,
      picks: null,
      since: this.year,
      traits: traits,
      backgrounds: backgrounds,
      talents: talents,
      courses: {},
      past: [],
      mood: Math.round(bell(62, 6)),
      moodCauses: [],
      memories: [],
      record: [],
      days: { present: 0, late: 0, absent: 0 },
      trouble: 0,
      suspended: 0,       // school days still to stay away
      slot: null,         // the part of the day they're in (see students.js)
    };
    this.makeWalker(student, 'school', WALK_SPEED.student * (0.92 + Math.random() * 0.16), this.randomLook(pick(SHIRT_COLORS), false));
    this.students.push(student);
    this.assignOld = true;
    this.scheduleOld = true;
    return student;
  },

  personById(id) {
    return this.students.find((s) => s.id === id) || this.workers().find((s) => s.id === id) || (this.visitors || []).find((v) => v.id === id) || null;
  },
  nameOf(person) {
    return person ? person.first + ' ' + person.last : 'Nobody';
  },

  // Everything a student's traits and backgrounds say about one thing, as
  // causes: kind 'grade' (with the subject) or 'mood'.
  traitCauses(student, kind, subject) {
    const causes = [];
    const add = (entry, share) => {
      const amount = (entry[kind] || 0) + (kind === 'grade' && entry.subject && entry.subject[subject] ? entry.subject[subject] : 0);
      if (amount) {
        causes.push({ text: entry.name, amount: Math.round(amount * share * 10) / 10 });
      }
    };
    student.traits.forEach((t) => add(TRAITS[t], 1));
    for (const key of student.backgrounds) {
      const b = BACKGROUNDS[key];
      // Some get easier with the years, and with help.
      let share = b.years ? Math.max(0, 1 - (this.year - student.since) / b.years) : 1;
      if (b.help && share > 0 && this.hasRole(b.help)) {
        share *= b.helped;
      }
      add(b, share);
    }
    return causes;
  },

  // Everything they multiply: 'trouble' or 'absent'.
  traitFactor(student, kind) {
    return student.traits.map((t) => TRAITS[t][kind] || 1).concat(student.backgrounds.map((b) => BACKGROUNDS[b][kind] || 1))
      .reduce((a, b) => a * b, 1);
  },

  // A memory changes someone's mood for some school days.
  remember(person, text, amount, days = 4) {
    this.addMemory(person.memories, text, amount, days);
  },
  // The same thing again doesn't count double: half of the old one stays.
  addMemory(memories, text, amount, days) {
    const same = memories.find((m) => m.text === text);
    if (same) {
      same.amount = amount + same.amount * 0.5;
      same.days = Math.max(same.days, days);
    } else {
      memories.push({ text: text, amount: amount, days: days });
    }
  },

  // A line on a student's record.
  addRecord(student, text) {
    student.record.unshift({ day: this.shortDate(), text: text });
    student.record.length = Math.min(student.record.length, 30);
  },
  shortDate() {
    return this.phase === 'summer' ? 'Y' + this.year + ' summer' : 'Y' + this.year + ' day ' + this.day;
  },

  // The average of a student's grades this year (null before the first class).
  averageOf(student) {
    const grades = Object.values(student.courses).map((c) => c.grade);
    return grades.length > 0 ? average(grades) : null;
  },
});

// A grade as a letter: 91 is an A.
function letterOf(grade) {
  grade = grade === null || grade === undefined ? null : Math.round(grade);
  return grade === null || grade === undefined ? '–' : grade >= 90 ? 'A' : grade >= 80 ? 'B' : grade >= 70 ? 'C' : grade >= 60 ? 'D' : 'F';
}
function gradeColor(grade) {
  grade = grade === null || grade === undefined ? null : Math.round(grade);
  return grade === null || grade === undefined ? '#9babb2' : grade >= 80 ? '#91db69' : grade >= 70 ? '#ffffff' : grade >= 60 ? '#f9c22b' : '#fca790';
}

NEW_GAME_STEPS.push('startPeople');

SAVED.push('students', 'nextPersonId', 'schoolName', 'graduates');
