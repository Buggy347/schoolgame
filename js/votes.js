// votes.js - part of the school game (index.html lists every file).
//  The town vote: how many people say yes to a budget, and why. Pure
//  functions, so the tests can hold thousands of votes.

const VOTE = {
  base: 50.5,             // some people always say no
  town: 0.5,            // each point of town approval over 50
  luck: 4,              // the real result is at most this far from the poll
  freeIncrease: 3,      // running: the first 3% more costs nothing...
  running: 0.8,         // ...then each 1% costs this much
  construction: 0.3,    // construction: each 1% of the whole budget
  less: 0.25,           // asking for less: each 1% wins this much
  mostNeed: 13,
  growth: 0.7,          // running: each 1% more students speaks this much for it
  // These come on top of mostNeed:
  debt: [4, 11],        // running: bills the school can't pay: a few, or a lot (see brokeAmount in approval.js)
  again: 6,             // running: last year's "no" left the school short
};

// kind: 'running' or 'construction'. request, last: the amounts asked now and
// approved last. info: { town (0 to 100), total (both amounts approved last),
// needs: [{ text, amount, onTop }] (what speaks for it; onTop: mostNeed doesn't
// limit it), unspent, lowTaxes }.
function voteCauses(kind, request, last, info) {
  const causes = [{ text: 'Voters in general', amount: VOTE.base }];
  const add = (text, amount) => {
    const n = Math.round(amount * 10) / 10;
    if (n) {
      causes.push({ text: text, amount: n });
    }
  };
  add('Town approval (' + Math.round(info.town) + ')', (info.town - 50) * VOTE.town);
  const more = (request - last) / Math.max(1, kind === 'running' ? last : info.total) * 100;
  if (more > 0) {
    const cost = kind === 'running' ? Math.max(0, more - VOTE.freeIncrease) * VOTE.running : more * VOTE.construction;
    add('More money: +' + more.toFixed(more < 10 ? 1 : 0) + '%' + (kind === 'construction' ? ' of all school taxes' : ''), -cost);
  } else {
    add('Less money: ' + signed(more) + '%', Math.min(8, -more * VOTE.less));
  }
  let left = VOTE.mostNeed;
  for (const need of info.needs) {
    const amount = need.onTop ? need.amount : Math.min(left, need.amount);
    add(need.text, amount);
    left -= need.onTop ? 0 : amount;
  }
  add('Unspent construction money', kind === 'construction' ? -clamp((info.unspent - UNSPENT.free) / UNSPENT.perPoint, 0, 15) : 0);
  add('The town wants low taxes', info.lowTaxes && more > VOTE.freeIncrease ? -3 : 0);
  return causes;
}

// What the poll says: { low, high } in percent.
function votePoll(causes) {
  const middle = clamp(sumCauses(causes), 3, 97);
  return { low: Math.round(middle - VOTE.luck), high: Math.round(middle + VOTE.luck) };
}

// The vote itself: { yes (percent), passed }.
function holdVote(causes) {
  const yes = clamp(sumCauses(causes) + (Math.random() * 2 - 1) * VOTE.luck, 1, 99);
  return { yes: Math.round(yes * 10) / 10, passed: yes >= 50 };
}
