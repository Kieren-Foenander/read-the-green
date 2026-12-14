import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { courseForDay, playable, launchDay } from "../golf.js";
import { greens } from "./greens.js";
import { layout } from "./layout.js";
import { daily, practice } from "./schedule.js";

const { hypot, atan2, sin, cos, round } = Math;
const cycle = 36;
const angleStep = 0.006;
const distance = ([x, z], [a, b]) => hypot(x - a, z - b);

function validGeometry(course) {
  const { cup, starts, radius, downhill, height } = course;

  if (radius(...cup) > 0.58 || hypot(...downhill(...cup)) > 0.15) return false;
  const lengths = starts.map((p) => distance(p, cup));

  if (
    lengths[0] < 2.4 ||
    lengths[0] > 4.2 ||
    lengths[1] < 3.5 ||
    lengths[1] > 5.6 ||
    lengths[2] < 5.15 ||
    lengths[2] > 7.55
  )
    return false;

  if (lengths[0] + 0.42 > lengths[1] || lengths[1] + 0.45 > lengths[2])
    return false;

  for (const [x, z] of starts) {
    if (radius(x, z) > 0.66) return false;
    const theta = atan2(cup[0] - x, z - cup[1]);
    // Check the sight line from the fixed low camera across the rolling green.
    const eyeX = x + 2 * sin(theta) - 4.62 * sin(theta - 0.155);
    const eyeZ = z - 2 * cos(theta) + 4.62 * cos(theta - 0.155);
    const eyeY = height(x, z) + 0.693;
    // Exclude the only tall pine bordering a rear camera position.
    const pineScale = 0.915 / radius(-7.49, 0.14);

    if (hypot(eyeX + 7.49 * pineScale, eyeZ - 0.14 * pineScale) < 0.72)
      return false;

    for (const [tx, tz] of [[x, z], cup]) {
      const ty = height(tx, tz) + 0.035;

      for (let j = 1; j < 40; j++) {
        const t = j / 40,
          u = eyeX * (1 - t) + tx * t,
          v = eyeZ * (1 - t) + tz * t;

        const clearance = eyeY * (1 - t) + ty * t - height(u, v);

        if (
          clearance < 0.009 ||
          (radius(u, v) > 0.8 && clearance < (v > 0.42 ? 0.36 : 0.61))
        )
          return false;
      }
    }
  }

  return true;
}

// Find a real sink directly on the keyboard lattice. Use the lateral miss
// near the cup to correct the next trial, then perturb both controls.
function solve(course, start) {
  const { simulate, cup, height } = course;
  const length = distance(start, cup);
  const bearing = atan2(cup[0] - start[0], start[1] - cup[1]);
  const energy = 2 * 1.32 * length + 10 * (height(...cup) - height(...start));
  const base = round((100 * Math.sqrt(Math.max(energy + 1.15, 1))) / 5.6);
  const shoot = (a, p) => simulate(start, bearing + a * angleStep, p / 100);
  let a = 0;

  for (const shift of [0, 1, -1, 2, 3, -2, 4, 5]) {
    const p = base + shift;

    if (p < 6 || p > 99) continue;

    for (let iter = 0; iter < 5; iter++) {
      const trial = shoot(a, p);

      if (trial.sunk) {
        for (const tweak of [0, 1, -1, 2, -2]) {
          const k = a + tweak;

          if (Math.abs(k) > 78) continue;

          const neighbours = [
            [0, 0],
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ];

          if (
            neighbours.every(([da, dp]) => {
              const result = shoot(k + da, p + dp);

              return (
                result.sunk &&
                result.score === 100 &&
                result.path.length < 720 &&
                result.path.every(
                  ([x, z, lift]) =>
                    course.radius(x, z) < 0.73 && Number.isFinite(lift),
                )
              );
            })
          )
            return { angle: k, power: p };
        }

        break;
      }

      let nearest = Infinity,
        offset = 0;

      for (const [x, z] of trial.path) {
        const dx = x - cup[0],
          dz = z - cup[1],
          gap = hypot(dx, dz);

        if (gap < nearest) {
          nearest = gap;
          offset = cos(bearing) * dx + sin(bearing) * dz;
        }
      }

      const correction = round(offset / (length * angleStep));

      if (!correction) break;
      a = Math.min(78, Math.max(-78, a - correction));
    }
  }

  return null;
}

function check(course) {
  const shots = [];

  for (const start of course.starts) {
    const hit = solve(course, start);

    if (!hit) return null;
    shots.push(hit);
  }

  return shots;
}

function createSchedule(rounds, offset, entries = [], excluded = []) {
  for (let round = 0; round < rounds; round++) {
    for (let n = 0; n < cycle; n++) {
      const index = (n * 13 + (round + offset) * 7) % cycle;
      const begin = (round + offset) * 10000000 + index * 100000;
      let found = false;

      for (let attempt = 1; attempt <= 99999; attempt++) {
        const seed = begin + attempt;
        const course = playable(layout(index, seed));

        if (!validGeometry(course)) continue;

        if (
          [...entries, ...excluded].some(
            ([i, s]) =>
              i === index && distance(layout(i, s).cup, course.cup) < 0.15,
          )
        )
          continue;
        const shots = check(course);

        if (!shots || !shots.some((s) => Math.abs(s.angle) >= 7)) continue;
        entries.push([index, seed]);
        found = true;
        break;
      }

      assert.ok(found, "No suitable layout for " + greens[index][0]);
    }

    console.log("Generated", entries.length, "layouts");
  }

  return entries;
}

const extend = process.argv.includes("--extend");

if (process.argv.includes("--generate") || extend) {
  const serialize = (entries) =>
    entries.map((pair) => "  [" + pair.join(", ") + "],").join("\n");

  // --extend preserves every published seed. Old rounds must stay reproducible.
  const games = extend
    ? createSchedule(1, daily.length / cycle, [...daily], practice)
    : createSchedule(daily.length / cycle, 0);

  const drills = extend ? practice : createSchedule(7, 100);

  const output =
    "// Generated by node terrain/verify.mjs --generate. No shot solutions are shipped.\nexport const daily = [\n" +
    serialize(games) +
    "\n];\nexport const practice = [\n" +
    serialize(drills) +
    "\n];\n";

  writeFileSync(new URL("./schedule.js", import.meta.url), output);
} else {
  assert.equal(greens.length, cycle);
  assert.equal(new Set(greens.map(([name]) => name)).size, cycle);
  const signatures = new Set();
  assert.ok(check(courseForDay(launchDay)), "Cedar Bend");

  for (const [pool, rounds] of [
    [daily, 20],
    [practice, 7],
  ]) {
    assert.ok(pool.length >= rounds * cycle);
    assert.equal(pool.length % cycle, 0);

    for (let i = 0; i < pool.length; i++) {
      if (i % cycle === 0)
        assert.equal(
          new Set(pool.slice(i, i + cycle).map(([id]) => id)).size,
          cycle,
        );
      const [id, seed] = pool[i];
      const day = pool === daily ? launchDay + 1 + i : -1 - i;
      const course = courseForDay(day);
      const label = course.greenName + " day " + day;
      assert.equal(course.greenName, greens[id][0], label);
      assert.deepEqual(course.starts, layout(id, seed).starts, label);
      const signature = JSON.stringify([id, course.cup]);
      assert.ok(!signatures.has(signature), "Duplicate pin " + label);
      signatures.add(signature);
      assert.ok(validGeometry(course), "Invalid geometry " + label);
      const shots = check(course);
      assert.ok(shots, "Unverified putt on " + label);
      assert.ok(
        shots.some((s) => Math.abs(s.angle) >= 7),
        "Insufficient break " + label,
      );
    }
  }

  console.log(
    "Verified " +
      daily.length +
      " daily and " +
      practice.length +
      " practice layouts plus Cedar Bend. All " +
      (signatures.size + 1) * 3 +
      " putts sank at five neighbouring control settings.",
  );
}
