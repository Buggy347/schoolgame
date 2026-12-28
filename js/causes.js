// causes.js - part of the school game (index.html lists every file).
//  Small helpers without Phaser. The most important idea in the game: a mood,
//  a grade or a vote is a list of CAUSES, { text, amount }, added together. The
//  same list gives the number AND the explanation the player reads.

function sumCauses(causes) {
  return causes.reduce((sum, c) => sum + c.amount, 0);
}

// "+3", "-1.5"
function signed(amount) {
  const n = Math.round(amount * 10) / 10;
  return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
}

// The value that's in the list most often (null for an empty list).
function mostCommon(list) {
  const counts = new Map();
  let best = null;
  let bestCount = 0;
  for (const value of list) {
    const count = (counts.get(value) || 0) + 1;
    counts.set(value, count);
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

function average(list, empty = 0) {
  return list.length > 0 ? list.reduce((a, b) => a + b, 0) / list.length : empty;
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function chance(share) {
  return Math.random() < share;
}

// A random number that's usually near the middle (a bell curve), at most
// three "spreads" away from it.
function bell(middle, spread) {
  let sum = 0;
  for (let i = 0; i < 6; i++) {
    sum += Math.random() - 0.5;
  }
  return middle + clamp(sum * 1.41, -3, 3) * spread;
}

// "$1,250,000"
function moneyText(amount) {
  return (amount < 0 ? '−' : '') + '$' + Math.abs(Math.round(amount)).toString().replace(/\B(?=(\d{3})+$)/g, ',');
}

// Short, for the top bar: "$1.25M", "$84k".
function shortMoney(amount) {
  const a = Math.abs(amount);
  const text = a >= 999500 ? (a / 1e6).toFixed(2) + 'M' : a >= 1000 ? Math.round(a / 1000) + 'k' : String(Math.round(a));
  return (amount < 0 ? '−' : '') + '$' + text;
}

// "1 day", "3 days"
function counted(n, one, many) {
  return n + ' ' + (n === 1 ? one : many || one + 's');
}
