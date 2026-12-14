// Coordinates are metres. Each feature is [x, z, rise, width, depth, rotation°].
// Negative rise cuts a basin. Wide features form ridges and angled shelves.
const ridge = (x, z, rise, angle = 0) => [x, z, rise, 3.7, 0.96, angle];
const bank = (x, z, rise, angle = 0) => [x, z, rise, 3.8, 1.95, angle];
const knoll = (x, z, rise) => [x, z, rise, 1.18, 1.18, 0];
const bowl = (x, z, depth) => [x, z, -depth, 2.5, 1.8, 0];

export const greens = [
  [
    "The Saddle",
    ridge(-3, 0, 0.22, 74),
    ridge(3, 0, 0.22, 106),
    bowl(0, 0, 0.12),
  ],
  ["Copper Creek", ridge(0, 0, -0.21, -22), bank(-2, -3, 0.18, -22)],
  [
    "Twin Peaks",
    knoll(-1.9, -0.7, 0.24),
    knoll(1.8, 0.9, 0.24),
    bank(0, 3, -0.12),
  ],
  ["Long Beach", bank(1, -3, 0.33, -10), ridge(-2, 2, 0.12, 25)],
  ["The Punchbowl", bowl(0, 0, 0.38), bank(-3, -2, 0.14, 35)],
  [
    "Gull Wing",
    ridge(-2, -0.3, 0.18, 32),
    ridge(2, -0.3, 0.18, -32),
    bowl(0, 2, 0.18),
  ],
  ["High Tide", bank(3, 0, 0.3, 80), bank(-3, 0, -0.26, 80)],
  ["Juniper Hill", knoll(0.35, -0.4, 0.25), bank(-3, 2, 0.2, -34)],
  [
    "The Narrows",
    ridge(-1.7, 0, 0.17, 96),
    ridge(1.7, 0, 0.19, 81),
    ridge(0, 0, -0.09, 90),
  ],
  ["Moon Bay", bowl(-1, -1, 0.29), ridge(2, 1, 0.19, 42), knoll(3, -2, 0.11)],
  ["The Spillway", ridge(0.4, 0.6, -0.16, 63), bank(-2, 1, 0.27, 63)],
  [
    "Wattle Flat",
    bank(0, 3, 0.24, -8),
    knoll(-3, -1, 0.14),
    knoll(2, 0, -0.11),
  ],
  [
    "Devil’s Elbow",
    ridge(-2, 0.5, 0.18, -31),
    ridge(1, -1, 0.17, 68),
    bowl(3, 1, 0.18),
  ],
  ["Sandy Hollow", bowl(2, 0.3, 0.3), bank(-3, -2, 0.2, -46)],
  [
    "Stone Bridge",
    ridge(0, 0, 0.2, 0),
    bowl(0, 2.8, 0.17),
    bowl(0, -2.8, 0.13),
  ],
  [
    "Foxglove",
    knoll(-2, 1, -0.17),
    knoll(0.1, 0.3, 0.18),
    knoll(2.3, -1, -0.17),
  ],
  ["Switchback", ridge(0, -1, 0.16, 20), ridge(0, 1, -0.16, 20)],
  ["South Bluff", bank(0, 2.3, 0.34, 24), ridge(-2, -1, -0.11, -38)],
  [
    "The Basin",
    bowl(0, -1.9, 0.34),
    bank(3, 1, 0.23, 104),
    knoll(-3, 0.7, 0.15),
  ],
  [
    "Crosswind",
    bank(0, 0, 0.25, -39),
    ridge(0, 2, -0.14, -39),
    ridge(0, -2, -0.13, -39),
  ],
  [
    "Five Pines",
    knoll(-3, 0, 0.17),
    knoll(-1, -2, 0.17),
    knoll(1, 1, 0.17),
    knoll(3, -1, 0.17),
    knoll(-2, 2, 0.17),
  ],
  [
    "The Horseshoe",
    ridge(-2, 0, 0.15, 90),
    ridge(2, 0, 0.15, 90),
    ridge(0, -2, 0.12),
    bowl(0, 1, 0.22),
  ],
  [
    "Fern Gully",
    ridge(-1, 0, -0.21, 76),
    knoll(2, 1, 0.21),
    bank(-4, 0, 0.17, 90),
  ],
  [
    "The Terrace",
    bank(-2, -2, 0.25, 0),
    bank(2, 2, -0.26, 0),
    knoll(2, -2, 0.15),
  ],
  ["Glass Lake", bowl(0, 1.8, 0.25), knoll(-2, -1, 0.22), knoll(2, -1, 0.13)],
  [
    "North Point",
    ridge(0, -2, 0.19, 8),
    knoll(0, 1, -0.21),
    bank(4, 0, 0.24, 90),
  ],
  [
    "The Fold",
    ridge(0, 0, 0.25, 91),
    bank(-3, 0, -0.22, 98),
    knoll(3, -1, 0.12),
  ],
  [
    "Bonfire Bend",
    knoll(-2, 0, 0.14),
    ridge(1, 1, 0.13, 12),
    ridge(2, -1, -0.11, 25),
  ],
  [
    "Hidden Valley",
    ridge(-2, 0, -0.18, -57),
    ridge(1, 0, -0.16, 57),
    bank(0, -3, 0.17),
  ],
  ["The Crown", bank(0, 0, 0.32, 17), knoll(3, 1, -0.17), knoll(-3, -1, -0.17)],
  ["Whaleback", ridge(0, 0, 0.25, -9), knoll(-2, 2, 0.15), knoll(3, -2, 0.14)],
  [
    "Split Rock",
    knoll(-1.3, 0, 0.23),
    knoll(1.3, 0, 0.23),
    ridge(0, 0, -0.13, 90),
  ],
  [
    "Summer Dunes",
    ridge(-2, 0, 0.16, 48),
    ridge(1, 0, -0.15, 48),
    ridge(4, 0, 0.15, 48),
  ],
  [
    "The Keyhole",
    bowl(0, -1.6, 0.28),
    ridge(0, 2, -0.14, 90),
    bank(-3, 1, 0.22, 80),
  ],
  [
    "Windmill",
    ridge(-2, -1, 0.16, 18),
    ridge(2, 1, 0.16, 18),
    ridge(0, 0, -0.15, 106),
  ],
  [
    "Last Light",
    bank(-3, -1, -0.29, -52),
    bank(3, 1, 0.29, -52),
    knoll(0, 0, 0.16),
  ],
];

// Compile once per round. Height and its analytic derivatives use the same
// rotated elliptical Gaussians, so the visual grid matches the rolling surface.
export function surface(index) {
  const [name, ...features] = greens[index];

  const terms = features.map(([x, z, rise, width, depth, deg]) => {
    const c = Math.cos((deg * Math.PI) / 180),
      s = Math.sin((deg * Math.PI) / 180);

    const a = 1 / (width * width),
      b = 1 / (depth * depth);

    return {
      x,
      z,
      rise,
      xx: a * c * c + b * s * s,
      zz: a * s * s + b * c * c,
      xz: (a - b) * c * s,
    };
  });

  function height(x, z) {
    let sum = 0;

    for (const t of terms) {
      const u = x - t.x,
        v = z - t.z;

      sum +=
        t.rise *
        Math.exp(-0.5 * (u * u * t.xx + 2 * u * v * t.xz + v * v * t.zz));
    }

    return sum;
  }

  function downhill(x, z) {
    let dx = 0,
      dz = 0;

    for (const t of terms) {
      const u = x - t.x,
        v = z - t.z;

      const gx = u * t.xx + v * t.xz,
        gz = v * t.zz + u * t.xz;

      const value = t.rise * Math.exp(-0.5 * (u * gx + v * gz));
      dx += value * gx;
      dz += value * gz;
    }

    return [dx, dz];
  }

  const phase = index * 2.39996;

  function edge(t) {
    return (
      1 +
      0.06 * Math.cos(3 * t + phase) +
      0.045 * Math.sin(4 * t - phase) +
      0.022 * Math.sin(7 * t + phase / 2)
    );
  }

  function radius(x, z) {
    return Math.hypot(x / 8, z / 5.35) / edge(Math.atan2(z / 5.35, x / 8));
  }

  return { greenName: name, height, downhill, edge, radius };
}
