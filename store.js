import { launchDay, practiceCount } from "./golf.js";

// Everything the player owns lives in this one entry. There is no account.
const key = "read-the-green:1";

const emptyPractice = () => ({
  number: 1,
  // A finished daily green can be played again as practice.
  replayOf: null,
  shots: [],
  scores: [],
  rounds: 0,
  sum: 0,
  best: 0,
  cups: 0,
});

const blank = () => ({
  settings: { sound: true, haptics: true, reduced: null, grid: true },
  coached: false,
  // Set when statistics are cleared, so the server copy doesn't bring them back.
  cleared: false,
  days: {},
  practice: emptyPractice(),
});

function read() {
  const base = blank();

  try {
    const saved = JSON.parse(localStorage.getItem(key)) ?? {};

    return {
      ...base,
      ...saved,
      settings: { ...base.settings, ...saved.settings },
      practice: { ...base.practice, ...saved.practice },
    };
  } catch {
    return base;
  }
}

export let state = read();

export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Private windows can refuse storage. The round still plays.
  }
}

/** Follows changes made in another tab, unless this one is mid-putt. */
export function onOtherTab(busy, changed) {
  window.addEventListener("storage", (event) => {
    if (event.key !== key || busy()) return;
    state = read();
    changed();
  });
}

export const today = () =>
  Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

export const dailyName = (day) =>
  "Daily #" + String(Math.max(1, day - launchDay + 1)).padStart(3, "0");

export const total = (scores) => scores.reduce((sum, score) => sum + score, 0);
export const finished = (round) => round?.scores.length === 3;

export function dailyRound(day) {
  return (state.days[day] ??= { shots: [], scores: [], saved: false });
}

export const practiceDay = () =>
  state.practice.replayOf ?? -state.practice.number;

export function startPractice(replayOf = null) {
  const { practice } = state;

  // Coming back from a replayed daily green returns to the green you left.
  if (replayOf === null && practice.replayOf === null)
    practice.number = (practice.number % practiceCount) + 1;
  Object.assign(practice, { replayOf, shots: [], scores: [] });
  save();
}

export function restartPractice() {
  Object.assign(state.practice, { shots: [], scores: [] });
  save();
}

export function recordShot(round, { angle, power, score }) {
  round.shots.push({ angle, power });
  round.scores.push(score);

  if (round === state.practice) {
    if (score === 100) round.cups++;

    if (finished(round)) {
      const sum = total(round.scores);
      round.rounds++;
      round.sum += sum;
      round.best = Math.max(round.best, sum);
    }
  }

  save();
}

export function clearStatistics(day) {
  const current = state.days[day];
  state.days = current ? { [day]: current } : {};
  state.practice = { ...emptyPractice(), number: state.practice.number };
  state.cleared = true;
  save();
}

/** Combines this device's history with the copy behind the anonymous cookie. */
export function statistics(day, remote) {
  const rounds = new Map();

  for (const [date, round] of Object.entries(state.days))
    if (finished(round)) rounds.set(Number(date), total(round.scores));

  const totals = [...rounds.values()];
  let streak = 0;

  for (let date = rounds.has(day) ? day : day - 1; rounds.has(date); date--)
    streak++;

  let bestStreak = 0,
    run = 0,
    previous;

  for (const date of [...rounds.keys()].sort((a, b) => a - b)) {
    run = date - 1 === previous ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    previous = date;
  }

  const local = {
    rounds,
    totals,
    streak,
    bestStreak,
    played: totals.length,
    best: Math.max(0, ...totals),
    average: totals.length ? Math.round(total(totals) / totals.length) : 0,
    playedToday: rounds.has(day),
  };

  if (!remote || remote.day !== day || state.cleared) return local;

  return {
    ...local,
    streak: Math.max(streak, remote.streak),
    bestStreak: Math.max(bestStreak, remote.bestStreak),
    best: Math.max(local.best, remote.best),
    ...(remote.daysPlayed > local.played && {
      played: remote.daysPlayed,
      average: remote.average,
    }),
  };
}
