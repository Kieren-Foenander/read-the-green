export interface Round {
  readonly day: number;
  readonly first: number;
  readonly second: number;
  readonly third: number;
  readonly total: number;
}

export interface Field {
  readonly players: number;
  readonly at_or_above: number;
}

/** `rounds` must be in day order. */
export function summarise(
  day: number,
  rounds: ReadonlyArray<Round>,
  field: Field,
) {
  const today = rounds.find((round) => round.day === day);
  let streak = 0;
  let bestStreak = 0;
  let run = 0;
  let previous: number | undefined;
  let sum = 0;
  let best = 0;

  for (const round of rounds) {
    run = previous === round.day - 1 ? run + 1 : 1;
    previous = round.day;
    bestStreak = Math.max(bestStreak, run);
    best = Math.max(best, round.total);
    sum += round.total;

    // Yesterday's run is still alive until today ends.
    if (round.day === day || round.day === day - 1) streak = run;
  }

  return {
    day,
    scores: today ? [today.first, today.second, today.third] : null,
    total: today?.total ?? null,
    players: field.players,
    // Ties count against you and fractions round up, so the claim is never better than the truth.
    topPercent:
      today && field.players > 1
        ? Math.ceil((100 * field.at_or_above) / field.players)
        : null,
    streak,
    bestStreak,
    daysPlayed: rounds.length,
    best,
    average: rounds.length ? Math.round(sum / rounds.length) : 0,
  };
}

export type Stats = ReturnType<typeof summarise>;
