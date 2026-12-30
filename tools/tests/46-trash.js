// Trash: students drop it, trash cans catch most, custodians clean, and what's left stays.
module.exports = {
  'trash: trash cans, custodians and the next morning': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.rollProblems = () => {};
      const custodians = s.staff.filter((p) => p.role === 'custodian');
      const morning = s.absencesMorning;   // (the custodians are never sick here)
      s.absencesMorning = () => { morning.call(s); custodians.forEach((p) => { p.off = 0; p.sick = false; }); };
      const right = () => {   // does every room's number match what lies there?
        const was = Object.values(s.rooms).map((x) => x.dirt);
        s.countDirt();
        return Object.values(s.rooms).every((x, n) => Math.abs(x.dirt - was[n]) < 0.01 || was[n] > 99);
      };
      const on = () => Object.keys(s.litter).reduce((sum, i) => sum + s.piecesAt(i), 0);
      const inCans = () => Object.values(s.binFill).reduce((a, b) => a + b, 0);
      const out = { days: [], right: [] };
      // Without a custodian: a day's trash, and it's still there in the morning.
      s.staff = s.staff.filter((p) => p.role !== 'custodian');
      T.until(() => s.minute > 1010);
      const evening = [on(), inCans(), JSON.stringify(s.litter), JSON.stringify(s.binFill)];
      out.alone = evening.slice(0, 2);
      T.until(() => s.day === 2);
      out.stays = JSON.stringify(s.litter) === evening[2] && JSON.stringify(s.binFill) === evening[3];
      out.right.push(right());
      for (const b of s.bins()) s.binFill[b] = TRASH.can.holds;   // all of them full
      const before = on();
      const seen = s.students.length;
      T.until(() => s.minute > 1010);
      out.fullCans = { onFloor: on() - before, stillFull: s.bins().every((b) => s.isFullBin(b)) };
      out.averageAlone = Math.round(s.averageDirt());
      // With one: everything gets clean, and the cans empty.
      s.staff.push(...custodians);
      T.until(() => s.day === 3);
      for (let d = 0; d < 3; d++) {
        const day = s.day;
        T.until(() => s.minute > 1000);
        out.days.push({ floor: on(), cans: inCans(), dirt: Math.round(s.averageDirt()), most: Math.round(Math.max(...Object.values(s.rooms).map((x) => x.dirt))) });
        T.until(() => s.day !== day);
      }
      out.right.push(right());
      // A can built over it, and a save.
      const a = s.snapshot();
      s.restore(a);
      out.same = JSON.stringify(s.snapshot().data.litter) === JSON.stringify(a.data.litter);
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.alone[0] > 5 && r.alone[1] > r.alone[0] * 0.75, 'about half of it goes in the cans: ' + r.alone);
    check(r.stays, 'it\'s all still there the next morning');
    check(r.fullCans.stillFull && r.fullCans.onFloor > r.alone[0] * 1.5, 'full cans: more on the floor ' + JSON.stringify(r.fullCans));
    check(r.days[2].floor < r.days[0].floor / 2 && r.days[2].dirt < 15, 'a custodian cleans up: ' + JSON.stringify(r.days));
    check(r.right.every((x) => x) && r.same, 'the numbers match what lies there, also after loading');
    await page.run(() => { const s = T.s; s.staff = s.staff.filter((p) => p.role !== 'custodian'); T.until(() => s.day === 7 && s.minute > 700); s.setSpeed(0); s.questions = []; s.hintsSeen = HINTS.map((h) => h.key); T.look(39, 38, 1); s.pickOverlay('trash'); });
    await page.wait(700);
    await page.picture('trash');
    await page.run(() => T.s.pickOverlay('trash'));
    await page.wait(200);
    await page.picture('trash-plain');
  },
};
