import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import { Miniflare } from "miniflare";
import { courseForDay } from "../../golf.js";
import { handleApi } from "./api.ts";
import getField from "./sql/get_field.sql";
import type { Stats } from "./stats.ts";

// Noon UTC on 14 December 2026, the launch day. At that hour UTC+14 is already on the next day.
const today = 20801;
const noon = (day: number) => day * 86_400_000 + 12 * 3_600_000;
const migrations = new URL("../../migrations/", import.meta.url);

const server = new Miniflare({
  workers: [
    {
      config: {
        name: "api-test",
        compatibilityDate: "2026-11-24",
        manifest: {
          mainModule: "index.js",
          modules: {
            "index.js": { type: "esm", contents: "export default {}" },
          },
        },
        env: {
          DB: { type: "d1", id: "test" },
          EMPTY: { type: "d1", id: "empty" },
        },
      },
    },
  ],
});

let db: D1Database;

async function migrate(file: string) {
  const sql = await readFile(new URL(file, migrations), "utf8");

  // D1's exec() ends a command at each newline, so send the whole file as one line.
  await db.exec(sql.replace(/--.*$/gm, "").replace(/\s+/g, " "));
}

// A real D1 in workerd, held in memory and built from the shipped migrations.
before(async () => {
  db = await server.getD1Database("DB");
  const [first = "", ...rest] = (await readdir(migrations)).sort();

  await migrate(first);
  await seed("before the histogram", today, 150);
  await seed("tied before the histogram", today, 150);

  for (const file of rest) await migrate(file);
});

after(async () => {
  mock.timers.reset();
  await server.dispose();
});

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: noon(today) });
});

afterEach(() => db.prepare("delete from daily_scores").run());

interface Reply {
  readonly status: number;
  readonly headers: Headers;
  readonly cookie: string;
  readonly json: Stats & { error?: string };
}

async function send(
  path: string,
  init: RequestInit = {},
  origin = "https://green.test",
) {
  const response = await handleApi(new Request(origin + path, init), {
    DB: db,
  });

  const reply: Reply = {
    status: response.status,
    headers: response.headers,
    cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "",
    json: await response.json(),
  };

  return reply;
}

const stats = (day: number | string, cookie = "") =>
  send(`/api/stats?day=${day}`, { headers: { cookie } });

const post = (body: string, cookie: string, type = "application/json") =>
  send("/api/scores", {
    method: "POST",
    headers: { cookie, "content-type": type },
    body,
  });

/** Aims straight at the cup. The power decides how good the round is. */
function round(day: number, power = 0.5) {
  const { starts, cup, simulate } = courseForDay(day);

  const shots = starts.map(([x, z]: [number, number]) => ({
    angle: Math.atan2(cup[0] - x, z - cup[1]),
    power,
  }));

  const scores: number[] = shots.map(
    (shot: { angle: number; power: number }, hole: number) =>
      simulate(starts[hole], shot.angle, shot.power).score,
  );

  return { body: JSON.stringify({ day, shots }), scores };
}

const visit = async () => (await stats(today)).cookie;

async function seed(player: string, day: number, total: number) {
  const first = Math.min(100, total);
  const second = Math.min(100, total - first);

  await db
    .prepare(
      "insert into daily_scores (player, day, first, second, third) values (?, ?, ?, ?, ?)",
    )
    .bind(player, day, first, second, total - first - second)
    .run();
}

test("The histogram migration counts rounds that were already saved", async () => {
  const { results } = await db.prepare("select * from daily_totals").all();

  assert.deepEqual(results, [{ day: today, total: 150, players: 2 }]);
});

test("A first visit gets empty stats and a locked-down cookie", async () => {
  const { status, headers, json } = await stats(today);

  assert.equal(status, 200);
  assert.deepEqual(json, {
    day: today,
    scores: null,
    total: null,
    players: 0,
    topPercent: null,
    streak: 0,
    bestStreak: 0,
    daysPlayed: 0,
    best: 0,
    average: 0,
  });
  assert.match(
    headers.get("set-cookie") ?? "",
    /^__Host-rtg=[0-9a-f-]{36}; Path=\/; Max-Age=34560000; HttpOnly; SameSite=Lax; Secure$/,
  );
  assert.equal(headers.get("cache-control"), "no-store");
});

test("Plain HTTP development still gets a usable cookie", async () => {
  const { headers } = await send(
    `/api/stats?day=${today}`,
    {},
    "http://localhost:3000",
  );

  assert.match(
    headers.get("set-cookie") ?? "",
    /^rtg=[0-9a-f-]{36}; (?!.*Secure)/,
  );
});

test("The server scores the shots itself and stores only a hash of the cookie", async () => {
  const cookie = await visit();
  const { body, scores } = round(today);

  const cheat = JSON.stringify({
    ...JSON.parse(body),
    scores: [100, 100, 100],
    total: 300,
  });

  const { status, json, cookie: renewed } = await post(cheat, cookie);

  assert.equal(status, 200);
  assert.deepEqual(json.scores, scores);
  assert.equal(
    json.total,
    scores.reduce((a, b) => a + b),
  );
  assert.equal(json.players, 1);
  assert.equal(json.topPercent, null);
  assert.equal(json.streak, 1);
  assert.equal(renewed, cookie);

  const row = await db
    .prepare("select player from daily_scores")
    .first<{ player: string }>();

  assert.match(row?.player ?? "", /^[0-9a-f]{64}$/);
  assert.ok(!cookie.includes(row?.player ?? ""));
  assert.deepEqual((await stats(today, cookie)).json, json);
});

test("Only the first round of the day counts, even when two arrive together", async () => {
  const cookie = await visit();
  const rounds = [round(today, 0.5), round(today, 0.3)];

  const replies = await Promise.all(
    rounds.map(({ body }) => post(body, cookie)),
  );

  assert.deepEqual(replies[0]?.json, replies[1]?.json);
  assert.equal(replies[0]?.json.players, 1);

  const later = await post(round(today, 0.7).body, cookie);

  assert.deepEqual(later.json, replies[0]?.json);
});

test("Submitting without a cookie is refused but hands one over for the retry", async () => {
  const { body } = round(today);
  const refused = await post(body, "");

  assert.equal(refused.status, 401);
  assert.equal((await stats(today)).json.players, 0);
  assert.equal((await post(body, refused.cookie)).status, 200);
});

test("A day is open only while it is today somewhere on Earth", async () => {
  const cookie = await visit();

  for (const day of [today - 1, today + 2]) {
    const { status, json } = await post(round(day).body, cookie);

    assert.equal(status, 409);
    assert.ok(json.error);
  }

  assert.equal((await post(round(today + 1).body, cookie)).status, 200);

  mock.timers.setTime(noon(today) - 1);
  assert.equal((await post(round(today - 1).body, cookie)).status, 200);

  mock.timers.setTime(noon(today + 9));
  assert.equal(
    (await post(round(today + 1).body, cookie)).status,
    200,
    "saved rounds stay readable",
  );
});

test("Top percent counts ties against the player and never rounds in their favour", async () => {
  const cookie = await visit();
  const { total } = (await post(round(today).body, cookie)).json;

  assert.ok(total !== null && total > 0 && total < 300);

  await seed("tied", today, total);
  assert.equal((await stats(today, cookie)).json.topPercent, 100);

  await seed("lower", today, total - 1);
  assert.equal((await stats(today, cookie)).json.topPercent, 67);

  await seed("higher", today, total + 1);
  await seed("another day", today - 1, 300);

  const { json } = await stats(today, cookie);

  assert.equal(json.players, 4);
  assert.equal(json.topPercent, 75);
  assert.equal((await stats(today)).json.topPercent, null);
});

test("The histogram always matches the saved scores", async () => {
  const counted =
    "select day, total, players from daily_totals where players > 0 order by day, total";

  const actual =
    "select day, total, count(*) as players from daily_scores group by day, total order by day, total";

  const check = async (players: number) => {
    const histogram = (await db.prepare(counted).all<{ players: number }>())
      .results;

    assert.deepEqual(histogram, (await db.prepare(actual).all()).results);
    assert.equal(
      histogram.reduce((sum, bucket) => sum + bucket.players, 0),
      players,
    );
  };

  const cookies = await Promise.all(Array.from({ length: 8 }, visit));

  const bodies = cookies.flatMap((cookie, i) => {
    const { body } = round(today, 0.3 + (i % 3) * 0.1);

    return [
      { body, cookie },
      { body, cookie },
      { body, cookie },
    ];
  });

  // Every browser sends its round three times at once.
  await Promise.all(bodies.map(({ body, cookie }) => post(body, cookie)));
  await check(8);

  await db
    .prepare(
      "delete from daily_scores where player = (select min(player) from daily_scores)",
    )
    .run();
  await check(7);
});

test("Ranking a round reads at most one row per possible total", async () => {
  await db
    .prepare(
      `with recursive n(i) as (select 0 union all select i + 1 from n where i < 4999)
       insert into daily_scores (player, day, first, second, third)
       select 'player ' || i, ?, min(100, i % 301), max(0, min(100, i % 301 - 100)), max(0, i % 301 - 200) from n`,
    )
    .bind(today)
    .run();

  const { results, meta } = await db
    .prepare(getField.sql)
    .bind("player 300", today)
    .all<{ players: number; at_or_above: number }>();

  // 5000 = 16 * 301 + 184, so the top total has exactly 16 players.
  assert.deepEqual(results, [{ players: 5000, at_or_above: 16 }]);
  assert.ok(meta.rows_read <= 310, `read ${meta.rows_read} rows`);
});

test("Streaks survive until a day is missed", async () => {
  const cookie = await visit();

  for (const day of [today, today + 1, today + 2, today + 4]) {
    mock.timers.setTime(noon(day));
    assert.equal((await post(round(day).body, cookie)).status, 200);
  }

  const streaks = async (day: number) => {
    mock.timers.setTime(noon(day));

    const { json } = await stats(day, cookie);

    return [json.streak, json.bestStreak, json.daysPlayed];
  };

  assert.deepEqual(await streaks(today + 4), [1, 3, 4]);
  assert.deepEqual(await streaks(today + 5), [1, 3, 4], "not played yet today");
  assert.deepEqual(await streaks(today + 6), [0, 3, 4], "missed a day");
  assert.deepEqual(await streaks(today + 2), [3, 3, 4]);

  mock.timers.setTime(noon(today + 4));

  const { json } = await stats(today + 4, cookie);

  const totals = [today, today + 1, today + 2, today + 4].map((day) =>
    round(day).scores.reduce((a, b) => a + b),
  );

  assert.equal(json.best, Math.max(...totals));
  assert.equal(json.average, Math.round(totals.reduce((a, b) => a + b) / 4));
});

test("Bad input is rejected and nothing is saved", async () => {
  const cookie = await visit();
  const shot = { angle: 0, power: 0.5 };

  const submission = (
    day: number,
    shots: Array<{ angle: number | string; power: number }>,
  ) => JSON.stringify({ day, shots });

  const bad: Array<[string, number]> = [
    ["", 400],
    ["{", 400],
    ["null", 400],
    [submission(today, [shot, shot]), 400],
    [submission(today, [shot, shot, shot, shot]), 400],
    [submission(today, [shot, shot, { angle: 0, power: 1.01 }]), 400],
    [submission(today, [shot, shot, { angle: 0, power: -0.01 }]), 400],
    [submission(today, [shot, shot, { angle: 7, power: 0.5 }]), 400],
    [submission(today, [shot, shot, { angle: "0", power: 0.5 }]), 400],
    [
      `{"day":${today},"shots":[{"angle":1e999,"power":0.5},{"angle":0,"power":0.5},{"angle":0,"power":0.5}]}`,
      400,
    ],
    [submission(today + 0.5, [shot, shot, shot]), 400],
    [submission(-5, [shot, shot, shot]), 400],
    [" ".repeat(4096), 413],
  ];

  for (const [body, status] of bad) {
    const reply = await post(body, cookie);

    assert.equal(reply.status, status, body.slice(0, 80));
    assert.ok(reply.json.error);
  }

  const { body } = round(today);

  assert.equal((await post(body, cookie, "text/plain")).status, 415);

  for (const day of ["", "abc", "1.5", "-3", "0", "1e999", today + 2])
    assert.equal((await stats(day)).status, 400, `day ${day}`);

  assert.equal((await send("/api/stats")).status, 400);
  assert.equal((await send("/api/nope")).status, 404);
  assert.equal((await send("/api/scores")).status, 405);
  assert.equal((await send("/api/stats", { method: "POST" })).status, 405);
  assert.equal((await stats(today, "__Host-rtg=' or 1=1")).json.daysPlayed, 0);
  assert.equal((await stats(today)).json.players, 0);
});

test("A database failure is a generic 500", async () => {
  const log = mock.method(console, "log", () => {});

  // Nothing has been migrated here, so every query fails.
  const empty = await server.getD1Database("EMPTY");

  const response = await handleApi(
    new Request(`https://green.test/api/stats?day=${today}`),
    {
      DB: empty,
    },
  );

  log.mock.restore();
  assert.equal(log.mock.callCount(), 1);
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /daily|table|SQL/i);
});
