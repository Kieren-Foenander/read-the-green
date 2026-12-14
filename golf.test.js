import { daily, practice } from "./terrain/schedule.js";
import { surface, greens } from "./terrain/greens.js";

import { createHash } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import {
  starts,
  courseForDay,
  launchDay,
  setCourse,
  day,
  cup,
  simulate,
  radius,
  cupDepth,
  ballRadius,
  cupRadius,
} from "./golf.js";

for (const [i, start] of starts.entries()) {
  const bearing = Math.atan2(cup[0] - start[0], start[1] - cup[1]);
  test("Position " + (i + 1) + " has a makeable putt", () => {
    for (let power = 0.4; power <= 1; power += 0.01) {
      for (let j = -25; j <= 25; j++) {
        if (simulate(start, bearing + j * 0.012, power).sunk) return;
      }
    }

    assert.fail("No route to cup");
  });
  test("Full power stays on island from position " + (i + 1), () => {
    for (let j = 0; j < 64; j++) {
      const shot = simulate(start, (j * Math.PI) / 32, 1);
      assert.ok(radius(...shot.path.at(-1)) <= 1);
      assert.ok(shot.score >= 0 && shot.score <= 100);
    }
  });
}

test("A centred putt falls below the rim, bounces and rests on the liner floor", () => {
  const shot = simulate([cup[0], cup[1] + 0.25], 0, 0.25);
  assert.equal(shot.sunk, true);
  assert.ok(shot.impact > 0);
  assert.ok(shot.path[shot.impact + 2][2] > shot.path[shot.impact][2]);
  assert.ok(Math.abs(shot.path.at(-1)[2] + cupDepth) < 0.001);
  assert.ok(
    shot.path
      .slice(shot.impact)
      .every(
        ([x, z]) =>
          Math.hypot(x - cup[0], z - cup[1]) <= cupRadius - ballRadius + 0.001,
      ),
  );
});

test("Speed and entry angle change rim outcomes", () => {
  const shoot = (offset, power) =>
    simulate([cup[0] + offset, cup[1] + 0.17], 0, power);

  assert.ok(shoot(0, 0.44).sunk);
  assert.ok(shoot(0.112, 0.44).lipOut);
  assert.ok(shoot(0.112, 0.21).sunk);
  assert.ok(shoot(0, 0.84).lipOut);
});

test("The catalogue wraps without exhausting daily or practice rounds", () => {
  for (const [first, count, delta] of [
    [launchDay + 1, daily.length, 1],
    [-1, practice.length, -1],
  ]) {
    const a = courseForDay(first);
    const b = courseForDay(first + count * delta);
    assert.deepEqual(a.cup, b.cup);
    assert.deepEqual(a.starts, b.starts);
    assert.equal(a.greenName, b.greenName);
  }

  assert.throws(() => courseForDay(NaN), RangeError);
});

test("Switching to practice leaves independent server simulations unchanged", () => {
  const previous = day;
  const saved = courseForDay(launchDay + 7);
  const play = () => saved.simulate(saved.starts[1], -0.8, 0.55);
  const original = play();

  try {
    setCourse(-17);
    assert.equal(day, -17);
    assert.deepEqual(starts, courseForDay(-17).starts);
    assert.deepEqual(play(), original);
  } finally {
    setCourse(previous);
  }
});

test("Each green's analytic break matches its rendered elevation", () => {
  for (let id = 0; id < greens.length; id++) {
    const { greenName, height, downhill } = surface(id);
    const e = 0.0001;

    for (let x = -5; x <= 5; x += 0.4) {
      for (let z = -3; z <= 3; z += 0.4) {
        const [dx, dz] = downhill(x, z);
        assert.ok(
          Math.abs(dx - (height(x - e, z) - height(x + e, z)) / (2 * e)) < 1e-7,
          greenName,
        );
        assert.ok(
          Math.abs(dz - (height(x, z - e) - height(x, z + e)) / (2 * e)) < 1e-7,
          greenName,
        );
        assert.ok(
          Math.hypot(dx, dz) * 5 < 1.32,
          greenName + " cannot hold a stationary ball",
        );
      }
    }
  }
});

// Snapshot the first calendar independently of the generator. New rotations
// can be appended without silently changing an existing ranked round.
test("Published pins, starts, outlines and elevations stay stable", () => {
  const hash = createHash("sha256");

  for (let offset = 0; offset <= 720; offset++) {
    const { greenName, cup, starts, height, edge } = courseForDay(
      launchDay + offset,
    );

    const sample = [];

    for (let i = 0; i < 32; i++) {
      const t = i * 0.82,
        r = 1 + (i % 5);

      sample.push(
        Math.round(edge(t) * 1e6),
        Math.round(height(r * Math.cos(t), r * 0.65 * Math.sin(t)) * 1e6),
      );
    }

    hash.update(JSON.stringify([greenName, cup, starts, sample]));
  }

  assert.equal(
    hash.digest("hex"),
    "06097be2399a6a270f0be5cc4a6daa15f1ecd759e38e75f55459441108fff5ac",
  );
});

test("Scenery changes at midnight, even after the daily schedule wraps", () => {
  const weeks = 2 * Math.ceil(daily.length / 7);
  const previousWeek = [];
  let previous;

  for (let w = 0; w < weeks; w++) {
    const names = new Set();

    for (let weekday = 0; weekday < 7; weekday++) {
      const date = launchDay + w * 7 + weekday;
      const { environment } = courseForDay(date);
      assert.notEqual(environment, previous);
      assert.notEqual(environment, previousWeek[weekday]);
      previousWeek[weekday] = environment;
      previous = environment;
      names.add(environment);
    }

    assert.equal(names.size, 7);
  }
});

test("Practice has all environments without repeating at the boundary", () => {
  const names = new Set();
  let last = courseForDay(-practice.length).environment;

  for (let i = 1; i <= practice.length; i++) {
    const { environment } = courseForDay(-i);
    assert.notEqual(environment, last);
    names.add(environment);
    last = environment;
  }

  assert.equal(names.size, 7);
});
