import { courseEdge, lieAt, missScore } from "./scoring.js";
import { environmentForDay } from "./terrain/environments.js";
import { layout } from "./terrain/layout.js";
import { daily, practice } from "./terrain/schedule.js";

const { sin, cos, hypot } = Math;
export const launchDay = 20801;
export const practiceCount = practice.length;
export const cupRadius = 0.15;
export const ballRadius = 0.059;
export const cupDepth = 0.235;

// The ball and cup are drawn oversized so they read on a phone. Distances are
// shown at their scale, taking the cup as a regulation 10.8 cm across.
const metresPerUnit = 0.054 / cupRadius;

/** Real metres from the ball's centre to the lip, the point where it would drop. */
export function metresToLip([x, z], [cupX, cupZ]) {
  return Math.max(0, hypot(x - cupX, z - cupZ) - cupRadius) * metresPerUnit;
}

// Preserve the original game for people who played before the catalogue shipped.
function cedarBend() {
  const phase = launchDay * 2.4;
  const cup = [0.6 + 0.45 * sin(phase), -1.85 + 0.25 * cos(phase)];

  const starts = [
    [-0.95, 2.55],
    [4.85, 0.65],
    [-4.55, 1.25],
  ];

  function height(x, z) {
    return (
      0.095 * sin(0.85 * x + phase + 0.3 * z) +
      0.066 * cos(1.1 * z - 0.32 * x + phase) +
      0.035 * sin(x + z) +
      0.012 * z
    );
  }

  function downhill(x, z) {
    return [
      (height(x - 0.01, z) - height(x + 0.01, z)) * 50,
      (height(x, z - 0.01) - height(x, z + 0.01)) * 50,
    ];
  }

  function edge(t) {
    return (
      1 +
      0.046 * cos(3 * t + 0.6) +
      0.052 * sin(4 * t - 0.7) +
      0.023 * sin(7 * t)
    );
  }

  function radius(x, z) {
    return hypot(x / 8, z / 5.35) / edge(Math.atan2(z / 5.35, x / 8));
  }

  return {
    greenName: "Cedar Bend",
    cup,
    starts,
    height,
    downhill,
    edge,
    radius,
  };
}

export function playable(terrain) {
  return {
    ...terrain,
    simulate: (start, angle, power) => roll(terrain, start, angle, power),
  };
}

// Workers use this pure factory. No request reads another player's chosen day.
export function courseForDay(date) {
  if (!Number.isSafeInteger(date))
    throw new RangeError("Expected an integer calendar day");
  const pool = date < 0 ? practice : daily;
  const slot = date < 0 ? -date - 1 : date - launchDay - 1;

  const [index, seed] =
    pool[((slot % pool.length) + pool.length) % pool.length];

  const terrain = date === launchDay ? cedarBend() : layout(index, seed);

  return {
    day: date,
    environment: environmentForDay(date, launchDay),
    ...playable(terrain),
  };
}

// The browser renderer imports live bindings and switches only between rounds.
export let day,
  environment,
  greenName,
  cup,
  starts,
  height,
  downhill,
  edge,
  radius,
  simulate;

export function setCourse(date) {
  const course = courseForDay(date);

  ({
    day,
    environment,
    greenName,
    cup,
    starts,
    height,
    downhill,
    edge,
    radius,
    simulate,
  } = course);

  return course;
}

setCourse(
  Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000),
);

const rollingResistance = 1.32,
  maxSpeed = 5.6;

export const dt = 1 / 120;

function roll({ cup, downhill, radius }, start, angle, power) {
  let [x, z] = start;
  const speed = maxSpeed * power;

  let vx = sin(angle) * speed,
    vz = -cos(angle) * speed;

  // Samples store horizontal position and vertical displacement from the turf.
  const path = [[x, z, 0]];

  let sunk = false,
    touchedLip = false,
    impact = -1;

  let y = ballRadius,
    vy = 0;

  for (let i = 0; i < 1200; i++) {
    const [dx, dz] = downhill(x, z);
    const near = Math.hypot(x - cup[0], z - cup[1]) < cupRadius + 0.065;

    const count = near ? 12 : 1,
      h = dt / count;

    for (let k = 0; k < count; k++) {
      const ground = y >= ballRadius - 1e-6 && vy <= 0;

      if (ground) {
        vx += dx * 5 * h;
        vz += dz * 5 * h;
        const v = hypot(vx, vz);

        const friction =
          rollingResistance + Math.max(0, radius(x, z) - 0.73) * 50;

        const drag = v ? Math.max(0, 1 - (friction * h) / v) : 0;
        vx *= drag;
        vz *= drag;
      }

      x += vx * h;
      z += vz * h;
      vy -= 9.81 * h;
      y += vy * h;

      const a = x - cup[0],
        b = z - cup[1],
        d = hypot(a, b);

      if (d >= cupRadius) {
        if (y <= ballRadius) {
          y = ballRadius;
          vy = 0;
        }

        continue;
      }

      touchedLip = true;

      // Closest point on the circular lip above the opening, or on
      // the vertical liner below it. Resolve only inward velocity.
      const inward = cupRadius - d,
        up = Math.max(y, 0);

      const separation = hypot(inward, up);

      if (separation < ballRadius && d > 0) {
        const nx = ((-a / d) * inward) / separation,
          nz = ((-b / d) * inward) / separation,
          ny = up / separation;

        const overlap = ballRadius - separation;
        x += nx * overlap;
        z += nz * overlap;
        y += ny * overlap;
        const vn = Math.min(0, vx * nx + vz * nz + vy * ny);
        const bounce = y < 0 ? 0.36 : 0.22;
        vx -= (1 + bounce) * vn * nx;
        vz -= (1 + bounce) * vn * nz;
        vy -= (1 + bounce) * vn * ny;
        const loss = Math.max(0, 1 - h * 1.8);
        vx *= loss;
        vz *= loss;
      }

      if (y <= ballRadius - cupDepth) {
        if (!sunk) impact = path.length;
        sunk = true;
        y = ballRadius - cupDepth;
        vy = Math.abs(vy) > 0.09 ? -vy * 0.28 : 0;
        const loss = Math.exp(-h * 18);
        vx *= loss;
        vz *= loss;
      }
    }

    path.push([x, z, y - ballRadius]);

    if (sunk && i + 1 - impact >= 0.48 / dt) break;

    if (
      !sunk &&
      y >= ballRadius &&
      vy === 0 &&
      hypot(vx, vz) < 0.0001 &&
      hypot(x - cup[0], z - cup[1]) >= cupRadius
    )
      break;

    if (radius(x, z) > courseEdge) break;
  }

  const leave = sunk ? 0 : metresToLip([x, z], cup);
  const length = metresToLip(start, cup);
  const rest = radius(x, z);

  return {
    path,
    sunk,
    score: sunk ? 100 : missScore(leave, length, rest),
    leave,
    lie: sunk ? "cup" : lieAt(rest),
    impact,
    lipOut: touchedLip && !sunk,
  };
}
