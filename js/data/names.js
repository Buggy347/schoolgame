// data/names.js - part of the school game (index.html lists every file).
//  First and last names for students and staff. They're drawn apart from each
//  other and from how someone looks. Students get a first name that fits:
//  BOY_NAMES or GIRL_NAMES; the others are for everyone.

const FIRST_NAMES = ('Aaliyah Abel Ada Aidan Alana Alex Amara Amir Andre Anika Asher Aurora Ava Ben Bianca Blake Brandon Brianna Caleb Camila ' +
  'Carlos Carmen Casey Chloe Claire Cole Connor Dahlia Damian Dana Daniel Daria Darius Devon Diego Eden Eli Elena Elijah Emily Emma Ethan ' +
  'Eva Farah Felix Fiona Gabe Gemma George Grace Hana Harper Hassan Hazel Henry Ian Imani Ines Isaac Isla Ivan Jade Jamal James Jamie ' +
  'Jasmine Jin Joel Jordan Josie Juan Julia Kai Kayla Keisha Kenji Kira Kofi Lara Layla Leah Leo Levi Lily Linh Logan Luca Lucia Malik ' +
  'Marcus Maria Mason Maya Mei Mia Miguel Mila Milo Mina Naomi Nate Nia Nico Nina Noah Noor Nora Oliver Omar Oscar Owen Paige Paulo Penny ' +
  'Priya Quinn Rafael Ravi Reese Rico Riley Rosa Ruby Ryan Sam Samira Sara Sasha Seth Sofia Soren Tara Taylor Theo Tia Tomas Trevor Uma ' +
  'Vera Victor Violet Wes Willa Xavier Yara Yusuf Zane Zara Zoe').split(' ');

const BOY_NAMES = ('Abel Aidan Amir Andre Asher Ben Blake Brandon Caleb Carlos Cole Connor Damian Daniel Darius Diego Eli Elijah Ethan Felix Gabe ' +
  'George Hassan Henry Ian Isaac Ivan Jamal James Jin Joel Juan Kenji Kofi Leo Levi Logan Luca Malik Marcus Mason Miguel Milo Nate Nico ' +
  'Noah Oliver Omar Oscar Owen Paulo Rafael Ravi Rico Ryan Seth Soren Theo Tomas Trevor Victor Wes Xavier Yusuf Zane').split(' ');
const EITHER_NAMES = 'Alex Casey Dana Devon Eden Jamie Jordan Kai Linh Noor Quinn Reese Riley Sam Sasha Taylor'.split(' ');
const GIRL_NAMES = FIRST_NAMES.filter((n) => !BOY_NAMES.includes(n) && !EITHER_NAMES.includes(n));

const LAST_NAMES = ('Abbott Adeyemi Aguilar Ahmed Allen Alvarez Anderson Bailey Baker Banerjee Barnes Bauer Bell Bennett Brooks Brown Burke Campbell ' +
  'Carter Castillo Chan Chavez Chen Clark Cohen Cole Collins Cooper Cruz Danso Davis Delgado Diaz Dixon Dubois Edwards Ellis Evans Farrell ' +
  'Fernandez Fischer Flores Foster Garcia Gibson Gomez Gordon Graham Grant Green Gupta Haddad Hall Hansen Harris Hayes Hernandez Hill Hoang ' +
  'Holmes Howard Hughes Ibrahim Jackson Jensen Johnson Jones Kaya Kelly Khan Kim King Kowalski Kumar Larsen Lee Lewis Lin Lopez Mahmoud ' +
  'Marino Martin Mbeki McCoy Mendoza Meyer Miller Mitchell Moore Morales Morgan Murphy Myers Nakamura Nelson Nguyen Novak OBrien Okafor Olsen ' +
  'Ortiz Osei Owens Park Parker Patel Perez Peterson Phillips Price Quiroga Ramirez Reed Reyes Rivera Roberts Rossi Russo Sanchez Santos Sato ' +
  'Schmidt Scott Shah Silva Singh Smith Stewart Sullivan Suzuki Takeda Taylor Thomas Torres Tran Turner Vargas Vega Walker Wang Ward Watson ' +
  'White Williams Wilson Wong Wood Wright Yamada Yang Young Zhang').split(' ').map((n) => (n === 'OBrien' ? 'O\'Brien' : n));

const SCHOOL_NAMES = ['Maple Hill High', 'Riverside High', 'Oakmont High', 'Lakeview High', 'Cedar Grove High', 'Eastfield High', 'Summit High', 'Fairview High', 'Willow Creek High', 'Northgate High'];
