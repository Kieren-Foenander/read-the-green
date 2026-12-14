import { surface } from "./greens.js";

// Mulberry32. Keep this stream independent of decorative random numbers.
function stream(seed) {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function layout(index, seed) {
  const random = stream(seed);
  const round = (x) => Math.round(x * 100) / 100;
  const side = random() < 0.5 ? 1 : -1;

  const cup = [
    side * round(0.3 + random() * 1.75),
    round(-2.25 + random() * 1.95),
  ];

  const starts = [
    [side * round(-1.55 + random() * 3.1), round(1.55 + random() * 1.13)],
    [side * round(3.24 + random() * 1.55), round(-0.92 + random() * 2.68)],
    [-side * round(3.24 + random() * 1.55), round(-0.3 + random() * 2.25)],
  ];

  return { ...surface(index), cup, starts };
}
