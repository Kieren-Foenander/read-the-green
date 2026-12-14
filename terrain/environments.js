// One of each environment per seven-day block. Advance the starting theme
// two places each block so weekdays and repeat visits to a green vary.
export const environments = [
  "Coastal Links",
  "Red Canyon",
  "Autumn Grove",
  "Alpine Ridge",
  "Blossom Garden",
  "Palm Cove",
  "Pine Forest",
];

export function environmentForDay(day, epoch) {
  const n = day < 0 ? -day - 1 : day - epoch;
  const count = environments.length;
  const offset = n + 2 * Math.floor(n / count);

  return environments[((offset % count) + count) % count];
}
