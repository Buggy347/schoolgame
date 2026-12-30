// Years go by: seniors leave, freshmen arrive, votes count, neglect gets you fired.
module.exports = {
  'years: ten of them': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.setAuto(true);
      const out = [];
      const r2 = {};
      while (out.length < 10 && s.phase !== 'over') {
        const seniors = s.students.filter((x) => x.grade === 12);
        const juniors = s.students.filter((x) => x.grade === 11);
        const r = T.year(() => {
          // (Who failed repeats the grade, and some juniors moved away.)
          const repeats = (x) => x.record.some((r) => /^Repeats/.test(r.text) && r.day.startsWith('Y' + s.year + ' '));
          r2.left = seniors.every((x) => repeats(x) || !s.students.includes(x));
          r2.up = juniors.every((x) => repeats(x) || !s.students.includes(x) || x.grade === 12);
          r2.repeat = s.students.filter(repeats).length;
          s.hireSuggested();
        });
        out.push(Object.assign(r, r2, { fresh: s.students.filter((x) => x.grade === 9).length, next: s.year }));
      }
      return out;
    });
    r.forEach((x) => page.report(JSON.stringify(x).replace(/"/g, '')));
    check(r.length >= 3, 'lasted ' + r.length + ' years');
    check(r.every((x) => x.phase === 'over' || x.left && x.up && x.fresh > 5), 'seniors left, juniors moved up, freshmen came');
    check(r.every((x) => x.phase === 'over' || x.next === x.year + 1), 'the next year began');
  },
  'years: neglect is warned about, then fired': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      // The worst principal: nobody hired, no supplies, low pay, greedy, never answers a problem.
      s.staff.filter((p) => p.role !== 'teacher').forEach((p) => s.leaveStaff(p));
      s.policy = { salary: -10, supplies: 'none' };
      const reviews = [];
      T.choose = (q) => { if (q.kind === 'review') reviews.push(q.args.verdict); return null; };
      while (s.phase !== 'over' && s.year < 9) {
        s.principal.path = [];
        T.until(() => s.phase !== 'school');
        if (s.phase !== 'over') { while (s.asking()) T.answer(); s.finishSummer(); while (s.asking()) T.answer(); }
      }
      while (s.asking() && s.questions[0].kind !== 'over') T.answer();
      return { reviews, phase: s.phase, year: s.year, a: s.approval, over: s.questions.map((q) => q.kind) };
    });
    page.report(JSON.stringify(r));
    check(r.phase === 'over', 'fired');
    check(r.reviews[r.reviews.length - 1] === 'fired' && r.reviews[r.reviews.length - 2] === 'warned', 'a warning the year before: ' + r.reviews);
    check(r.over[0] === 'over', 'the look back is shown');
  },
  'votes: lost means exactly the last amount': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.setAuto(true);
      T.until(() => s.day === 7);
      s.changeRequest('running', 900000);
      s.changeRequest('construction', 2000000);
      const last = Object.assign({}, s.approved);
      T.until(() => s.phase === 'summer');
      const greedy = { last, got: Object.assign({}, s.approved), passed: s.voteResults.map((v) => v.passed), money: s.money.running };
      // A thousand votes for each kind of request.
      const share = (kind, ask, before, info) => {
        let n = 0;
        for (let k = 0; k < 1000; k++) n += holdVote(voteCauses(kind, ask, before, info)).passed ? 1 : 0;
        return n / 1000;
      };
      const info = (town) => ({ town, total: 640000, needs: [], unspent: 100000, lowTaxes: false });
      return { greedy,
        modest60: share('running', 440000 * 1.08, 440000, info(60)), same50: share('running', 440000, 440000, info(50)),
        greedy60: share('running', 440000 * 1.3, 440000, info(60)), wing60: share('construction', 200000, 100000, info(60)),
        wing70: share('construction', 350000, 100000, info(70)), huge60: share('construction', 700000, 100000, info(60)) };
    });
    page.report(JSON.stringify(r));
    check(r.greedy.passed.every((p) => !p) && JSON.stringify(r.greedy.last) === JSON.stringify(r.greedy.got), 'greedy: the last amounts');
    check(r.modest60 > 0.5 && r.modest60 < 0.8, 'modest at 60: ' + r.modest60);
    check(r.greedy60 < 0.05 && r.huge60 < 0.1, 'greedy ones fail');
  },
};
