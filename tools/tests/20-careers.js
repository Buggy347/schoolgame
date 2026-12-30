// Balance: three kinds of principal, for ten years.
const show = (page, r) => {
  for (const y of r.years) {
    page.report(`Y${y.year} ${y.students} students, ${y.staff} staff, ${y.rooms}  S/T/town ${y.tall}  votes ${y.votes}  running ${y.running}k building ${y.building}k  score ${y.score}  problems ${y.problems}  demands ${y.demands}${y.warned === y.year ? '  WARNED' : ''}${y.phase === 'over' ? '  FIRED' : ''}`);
    page.report('    S: ' + y.why.S + '\n              T: ' + y.why.T + '\n              town: ' + y.why.town);
  }
  page.report('ignored ' + JSON.stringify(r.ignored) + '  built ' + r.built);
};
module.exports = {
  'career: a careful principal': async (page, check) => {
    const r = await page.run(() => T.career('careful', 10));
    show(page, r);
    const last = r.years[r.years.length - 1];
    check(r.years.length === 10 && last.phase !== 'over', 'not fired in ten years');
    check(last.students > 100, 'more than 100 students: ' + last.students);
    check(last.running > -300, 'no hopeless debt: ' + last.running);
  },
  'career: only autorespond': async (page, check) => {
    const r = await page.run(() => T.career('auto', 6));
    show(page, r);
    check(r.years.length >= 5, 'lasted ' + r.years.length + ' years');
  },
};
// (Two of them: how it goes is partly luck.)
for (const n of [1, 2]) {
  module.exports['career: a careless principal, ' + n] = async (page, check) => {
    const r = await page.run(() => T.career('careless', 9));
    show(page, r);
    const last = r.years[r.years.length - 1];
    check(last.phase === 'over', 'fired in the end');
    check(r.years.length >= 3 && r.years.length <= 7, 'after ' + r.years.length + ' years');
    check(r.years[r.years.length - 2].warned === r.years.length - 1, 'warned the year before');
  };
}
