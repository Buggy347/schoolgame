// The Email tab: who writes, the three answers, and what happens without one.
module.exports = {
  'email: every kind has three answers that do what they say': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.questions = []; s.rollProblems = () => {}; s.newEmail = () => null;
      T.until(() => s.day === 2 && s.minute > PERIODS[2].start + 10);
      const out = { bad: [], sent: 0, answers: 0 };
      const child = s.students.find((x) => x.here && s.lessonsOf(x).some((l) => l.teacher));
      const lesson = s.lessonsOf(child).find((l) => l.teacher && child.courses[l.subject]) || s.lessonsOf(child).find((l) => l.teacher);
      for (const [kind, def] of Object.entries(EMAILS)) {
        if (def.options.length !== 3 || def.options.filter((o) => o.safe).length !== 1) out.bad.push(kind + ': answers');
        if (!def.subject || !def.about || !['parent', 'teacher', 'student'].includes(def.from)) out.bad.push(kind + ': words');
        const who = { students: def.from === 'teacher' && kind !== 'falling' ? [] : [child.id], teacher: def.from === 'student' && kind !== 'hard' ? null : lesson.teacher, period: lesson.period };
        for (let n = 0; n < 3; n++) {
          const e = s.sendEmail(kind, who);
          out.sent++;
          if (/undefined|null|Nobody|NaN/.test([e.text, e.from, e.about].join(' ')) && kind !== 'grades') out.bad.push(kind + ': ' + e.text);
          const words = s.effectsText(def.options[n].effects, s.emailCase(e));
          if (/undefined|NaN/.test(words) || words === 'No side effects') out.bad.push(kind + ' ' + n + ': ' + words);
          const money = s.money.running;
          s.answerEmail(e, n);
          out.answers++;
          if (Math.round(money - s.money.running) !== (def.options[n].effects.cost || 0)) out.bad.push(kind + ' ' + n + ': cost');
          if (e.answer !== n || s.openEmails().includes(e)) out.bad.push(kind + ': not answered');
        }
        if (s.emails.length > EMAIL_RULES.keep) out.bad.push('too many kept');
      }
      // One of them in numbers, and the big cleanup.
      const mood = child.memories.length;
      child.memories = []; s.townMemories = [];
      s.answerEmail(s.sendEmail('hungry', { students: [child.id] }), 1);
      out.child = child.memories.map((m) => m.amount); out.town = s.townMemories.map((m) => m.amount);
      for (let k = 0; k < 40; k++) s.dropLitter(s.tileIndex(40, 36), 'trash');
      const dirt = s.averageDirt();
      s.answerEmail(s.sendEmail('dirty', { students: [], teacher: lesson.teacher }), 0);
      out.dirt = [dirt > 0, s.averageDirt()];
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.bad.length === 0, r.bad.join('; '));
    check(r.child[0] === 4 && r.town[0] === 1, 'the answer changes what they think');
    check(r.dirt[0] && r.dirt[1] === 0, 'the big cleanup cleans');
  },

  'email: they come by themselves, and need an answer in time': async (page, check) => {
    const r = await page.run(() => {
      T.open();
      const s = T.s;
      s.questions = [];
      const out = { days: 5 };
      T.until(() => s.minute > 9 * 60 + 5);
      out.first = s.emails.length;
      T.until(() => s.day === 6);
      out.came = s.counts.emails; out.late = s.emails.filter((e) => e.late).length; out.most = s.openEmails().length;
      const kinds = s.emails.map((e) => e.kind);
      out.from = [...new Set(kinds.map((k) => EMAILS[k].from))];
      out.nobody = s.emails.filter((e) => !e.from || /undefined|Nobody/.test(e.from + e.about)).length;
      // An angry parent nobody answers comes in person.
      s.newEmail = () => null; s.rollProblems = () => {}; s.emails = []; s.later = [];
      T.until(() => s.minute > 560);
      const e = s.sendEmail('grades');
      s.personById(e.students[0]).suspended = 3;   // (the parent comes also when the child isn't there)
      T.until(() => s.day === 7 && s.minute > 560);
      out.open = !e.late;
      T.until(() => s.day === 8);
      out.closed = e.late; out.news = s.news.some((n) => /didn't answer/.test(n.text));
      const seen = [];
      T.until(() => { s.problems.forEach((p) => seen.push(p.kind)); return s.minute > PERIODS[4].end + 10; });
      out.parent = seen.includes('parent');
      // Autorespond answers the safe way.
      s.setAuto(true);
      const a = s.sendEmail('spirit');
      T.minutes(EMAIL_RULES.auto + 5);
      out.auto = a.answer !== null && !!EMAILS.spirit.options[a.answer].safe;
      s.setAuto(false);
      // In a save, and an old save without any.
      const b = s.sendEmail('trip');
      const text = JSON.stringify(s.snapshot().data);
      out.saved = JSON.parse(text).emails.some((x) => x.id === b.id);
      // Half of the angry parents write.
      s.emails = [];
      T.until(() => s.phase === 'summer', 30);
      out.summer = s.emails.length;
      return out;
    });
    page.report(JSON.stringify(r));
    check(r.first >= 1 && r.came >= 3 && r.came <= 18 && r.nobody === 0, 'a few come every day: ' + r.came);
    check(r.late > 0 && r.open && r.closed && r.news, 'you have until the next evening');
    check(r.parent, 'an angry parent comes then');
    check(r.auto && r.saved && r.summer === 0, 'autorespond, saves and summer');
  },

  'email: the tab, its red number and the window, with the mouse': async (page, check) => {
    await page.run(() => {
      T.open();
      const s = T.s;
      s.questions = []; s.rollProblems = () => {}; s.newEmail = () => null; s.hintsSeen = HINTS.map((h) => h.key);
      T.until(() => s.minute > 600);
      s.emails = [];
      ['homework', 'supplies', 'spirit'].forEach((k) => s.sendEmail(k));
      s.setSpeed(0);
      T.ui.closeWindow(true); T.ui.badgesNext = 0;
    });
    await page.wait(400);
    const tab = () => page.run(() => { const t = T.ui.bottomTabs.find((o) => o.def.label === 'Email'); return { x: t.box.x + t.back.width / 2, y: t.box.y + 30, shown: t.shown, red: t.red.visible, n: t.redText.text, others: T.ui.bottomTabs.filter((o) => o !== t && o.red.visible).length, inside: t.red.x + 9 < t.key.x - t.key.width }; });
    const t = await tab();
    check(t.shown && t.red && t.n === '3' && t.others === 0 && t.inside, 'a red 3 on the Email tab: ' + JSON.stringify(t));
    await page.picture('email-tab');
    await page.click(t.x, t.y);
    await page.wait(200);
    check(await page.run('T.ui.window && T.ui.window.name === "email"'), 'a click opens it');
    for (const w of await page.run('T.audit()')) check(false, w);
    await page.picture('email');
    const label = await page.run('EMAILS.spirit.options[1].label');
    const b = await page.run((l) => T.clickables('').find((c) => c.label.toLowerCase() === l.toLowerCase()), label);
    check(!!b, 'three answers');
    await page.click(b.x, b.y);
    await page.wait(200);
    check(await page.run('T.s.emails.find((e) => e.kind === "spirit").answer === 1 && T.s.openEmails().length === 2'), 'a click answers');
    for (const w of await page.run('T.audit()')) check(false, 'answered: ' + w);
    await page.picture('email-answered');
    await page.wait(200);
    check((await tab()).n === '2', 'one less');
    // The folders.
    const folder = await page.run(() => T.clickables('').find((c) => c.label === 'Teachers'));
    await page.click(folder.x, folder.y);
    await page.wait(150);
    check(await page.run('T.ui.window.args.folder === "teacher" && EMAILS[T.s.emails.find((e) => e.id === T.ui.window.args.id).kind].from === "teacher"'), 'a folder shows its emails');
    // The longest texts fit.
    const kinds = await page.run('Object.keys(EMAILS)');
    for (const kind of kinds) {
      const ok = await page.run((k) => {
        const s = T.s;
        s.emails = [];
        const x = s.students[0];
        const l = s.lessonsOf(x).find((o) => o.teacher);
        const e = s.sendEmail(k, { students: [x.id], teacher: l.teacher, period: l.period });
        T.ui.openWindow('email', { id: e.id });
        const low = Math.max(...T.things().filter((o) => o.thing.type === 'Text' && o.root === T.ui.window.win.layer).map((o) => o.box.bottom));
        const card = T.ui.window.win.container.y + T.ui.window.win.height - 12;
        return T.audit().concat(low > card ? ['too long: ' + Math.round(low - card)] : []);
      }, kind);
      for (const w of ok) check(false, kind + ': ' + w);
    }
    await page.run(() => { T.s.emails.forEach((e) => T.s.answerEmail(e, 0)); T.ui.closeWindow(true); T.ui.badgesNext = 0; });
    await page.wait(300);
    check(!(await tab()).red, 'no number when nobody waits');
  },
};
