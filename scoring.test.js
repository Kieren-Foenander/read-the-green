import test from "node:test";
import assert from "node:assert/strict";
import { courseForDay, launchDay, practiceCount } from "./golf.js";
import {
  courseEdge,
  greenEdge,
  lieAt,
  missScore,
  roughEdge,
} from "./scoring.js";

const distance = ([x, z], [a, b]) => Math.hypot(x - a, z - b);

/** Every putt on a spread of daily and practice greens. */
function* putts() {
  const days = [launchDay];

  for (let i = 1; i <= 720; i += 45) days.push(launchDay + i);

  for (let i = 1; i <= practiceCount; i += 45) days.push(-i);

  for (const day of days) {
    const course = courseForDay(day);

    for (const [i, start] of course.starts.entries()) {
      const { cup } = course;

      yield {
        ...course,
        start,
        label: `day ${day} putt ${i + 1}`,
        length: distance(start, cup),
        bearing: Math.atan2(cup[0] - start[0], start[1] - cup[1]),
      };
    }
  }
}

test("Charging the first Cedar Bend putt into the rough no longer earns 33", () => {
  const { starts, cup, simulate } = courseForDay(launchDay);
  const [x, z] = starts[0];
  const bearing = Math.atan2(cup[0] - x, z - cup[1]);
  const charged = simulate(starts[0], bearing - 0.25, 0.95);
  const steady = simulate(starts[0], bearing, 0.55);

  assert.equal(charged.lie, "rough");
  assert.ok(charged.leave > 2.5 && charged.leave < 3);
  assert.ok(charged.score <= 5, `${charged.score} points`);

  // A sensible putt on the same line keeps the score it always had.
  assert.equal(steady.lie, "green");
  assert.equal(steady.score, 71);
});

test("Simulated scores agree with where the ball came to rest", () => {
  const seen = new Set();

  for (const {
    start,
    cup,
    radius,
    simulate,
    length,
    bearing,
    label,
  } of putts())
    for (let j = 0; j < 24; j++)
      for (const power of [0.05, 0.35, 0.5, 0.65, 0.8, 1]) {
        // Half the shots aim near the cup and half go anywhere.
        const turn = j < 12 ? (j - 6) * 0.04 : ((j - 12) * Math.PI) / 6;
        const shot = simulate(start, bearing + turn, power);
        const at = `${label} turn ${turn} power ${power}`;
        const { score, sunk, lie, leave, path } = shot;

        seen.add(lie);
        assert.ok(Number.isInteger(score) && score >= 0 && score <= 100, at);
        assert.equal(score === 100, sunk, at);

        if (sunk) {
          assert.equal(lie, "cup", at);
          continue;
        }

        const [x, z] = path.at(-1);

        assert.equal(lie, lieAt(radius(x, z)), at);
        assert.ok(Math.abs(leave - distance([x, z], cup)) < 1e-9, at);

        if (leave >= length) assert.equal(score, 0, at);

        if (lie === "rough") assert.ok(score <= 25, at);

        if (lie === "off") assert.equal(score, 0, at);
      }

  assert.deepEqual([...seen].sort(), [
    "cup",
    "fringe",
    "green",
    "off",
    "rough",
  ]);
});

test("Barely touching the ball is worth almost nothing from any start", () => {
  for (const { start, simulate, bearing, label } of putts())
    assert.ok(simulate(start, bearing, 0.05).score <= 5, label);
});

test("Closer is never worse and a longer putt forgives the same miss", () => {
  for (const length of [2.4, 4.5, 7.5]) {
    let previous = 100;

    for (let leave = 0.15; leave < 9; leave += 0.05) {
      const score = missScore(leave, length, 0.3);

      assert.ok(score <= previous);
      assert.ok(score <= missScore(leave, length + 1, 0.3));
      previous = score;
    }
  }

  assert.equal(missScore(2.4, 2.4, 0.3), 0);
  assert.ok(missScore(1, 7, 0.3) - missScore(1, 2.5, 0.3) >= 20);
});

test("An equal miss is worth less the further it runs off the green", () => {
  const at = (radius) => missScore(1.5, 5, radius);
  const onGreen = at(0.3);

  // The collar of the green is still the green.
  assert.equal(at(greenEdge), onGreen);
  assert.ok(at(0.79) < onGreen);
  assert.ok(at(0.88) < at(0.79));
  assert.ok(at(0.88) > 0);
  assert.equal(at(courseEdge + 0.001), 0);

  // Crossing a line costs a point of rounding at most, never a chunk.
  for (const line of [greenEdge, roughEdge, courseEdge])
    assert.ok(at(line) - at(line + 1e-6) <= 1);

  for (let radius = 0; radius < 1.1; radius += 0.001)
    assert.ok(at(radius + 0.001) <= at(radius));
});

test("A miss never reads as holed, however close it stops", () => {
  assert.equal(missScore(1e-9, 7, 0.1), 99);
});
