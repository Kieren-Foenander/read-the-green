import { Clock, Effect, Schema } from "effect";
import { batch } from "reylo";
import { courseForDay } from "../../golf.js";
import getField from "./sql/get_field.sql";
import getRounds from "./sql/get_rounds.sql";
import insertScores from "./sql/insert_scores.sql";
import { summarise, type Stats } from "./stats.ts";

const hour = 3_600_000;
const maxBodyBytes = 2048;

const Day = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));
const DayParam = Schema.FiniteFromString.pipe(Schema.decodeTo(Day));

const Shot = Schema.Struct({
  angle: Schema.Finite.check(
    Schema.isBetween({ minimum: -2 * Math.PI, maximum: 2 * Math.PI }),
  ),
  power: Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 })),
});

const Submission = Schema.fromJsonString(
  Schema.Struct({ day: Day, shots: Schema.Tuple([Shot, Shot, Shot]) }),
);

class ApiError extends Schema.TaggedError<ApiError>()("ApiError", {
  status: Schema.Int,
  message: Schema.String,
}) {}

const fail = (status: number, message: string) =>
  Effect.fail(new ApiError({ status, message }));

/** The calendar days that are today somewhere on Earth, from UTC-12 to UTC+14. */
const currentDays = Clock.currentTimeMillis.pipe(
  Effect.map((now) => ({
    first: Math.floor((now - 12 * hour) / (24 * hour)),
    last: Math.floor((now + 14 * hour) / (24 * hour)),
  })),
);

/** Only the hash is stored, so a copy of the database cannot be used to act as a player. */
const hashToken = Effect.fnUntraced(function* (token: string) {
  const bytes = new TextEncoder().encode(token);

  const digest = yield* Effect.promise(() =>
    crypto.subtle.digest("SHA-256", bytes),
  );

  return new Uint8Array(digest).toHex();
});

const readBody = Effect.fnUntraced(function* (request: Request) {
  const type = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();

  // Other sites cannot send this type without a CORS preflight, which this API never grants.
  if (type !== "application/json")
    return yield* fail(415, "Send the scores as JSON.");

  const text = yield* Effect.tryPromise({
    try: async () => {
      const decoder = new TextDecoder();
      let size = 0;
      let body = "";

      for await (const chunk of request.body ?? []) {
        size += chunk.byteLength;

        if (size > maxBodyBytes) return null;
        body += decoder.decode(chunk, { stream: true });
      }

      return body + decoder.decode();
    },
    catch: () =>
      new ApiError({ status: 400, message: "The request was cut short." }),
  });

  if (text === null) return yield* fail(413, "That request is too large.");

  return yield* Schema.decodeEffect(Submission)(text).pipe(
    Effect.mapError(
      () =>
        new ApiError({
          status: 400,
          message: "Send a day and exactly three valid shots.",
        }),
    ),
  );
});

const loadStats = Effect.fnUntraced(function* (
  db: D1Database,
  player: string,
  day: number,
) {
  const [rounds, field] = yield* Effect.promise(() =>
    batch(db, [
      getRounds.bindParams({ player }),
      getField.bindParams({ player, day }),
    ]),
  );

  return summarise(day, rounds, field);
});

const readStats = Effect.fn("readStats")(function* (
  url: URL,
  db: D1Database,
  player: string,
) {
  const day = yield* Schema.decodeUnknownEffect(DayParam)(
    url.searchParams.get("day"),
  ).pipe(
    Effect.mapError(
      () => new ApiError({ status: 400, message: "Choose a valid day." }),
    ),
  );

  const { last } = yield* currentDays;

  if (day > last) return yield* fail(400, "That day has not started yet.");

  return yield* loadStats(db, player, day);
});

const submitScores = Effect.fn("submitScores")(function* (
  request: Request,
  db: D1Database,
  player: string,
) {
  const { day, shots } = yield* readBody(request);
  const saved = yield* loadStats(db, player, day);

  if (saved.scores) return saved;

  const { first, last } = yield* currentDays;

  if (day < first || day > last)
    return yield* fail(409, "That day's green is closed.");

  const { starts, simulate } = courseForDay(day);

  const score = (hole: 0 | 1 | 2): number =>
    simulate(starts[hole], shots[hole].angle, shots[hole].power).score;

  const scores = { first: score(0), second: score(1), third: score(2) };

  const [, rounds, field] = yield* Effect.promise(() =>
    batch(db, [
      insertScores.bindParams({ player, day, ...scores }),
      getRounds.bindParams({ player }),
      getField.bindParams({ player, day }),
    ]),
  );

  return summarise(day, rounds, field);
});

const route = Effect.fnUntraced(function* (
  request: Request,
  url: URL,
  db: D1Database,
  token: string | undefined,
  newToken: string,
) {
  const method = { "/api/stats": "GET", "/api/scores": "POST" }[url.pathname];

  if (!method) return yield* fail(404, "Not found.");

  if (request.method !== method) return yield* fail(405, `Use ${method}.`);

  const player = yield* hashToken(token ?? newToken);

  if (method === "GET") return yield* readStats(url, db, player);

  // Without this, a browser that blocks cookies would count as a new player every time.
  if (!token)
    return yield* fail(
      401,
      "Cookies are needed to save your score. Please try again.",
    );

  return yield* submitScores(request, db, player);
});

export function handleApi(
  request: Request,
  env: { DB: D1Database },
): Promise<Response> {
  const url = new URL(request.url);
  const secure = url.protocol === "https:";
  // Browsers refuse __Host- cookies without HTTPS, which local development does not have.
  const cookie = secure ? "__Host-rtg" : "rtg";

  const token = request.headers
    .get("cookie")
    ?.match(new RegExp(`(?:^|;\\s*)${cookie}=([0-9a-f-]{36})(?:;|$)`))?.[1];

  const newToken = crypto.randomUUID();

  const respond = (status: number, body: Stats | { error: string }) =>
    Response.json(body, {
      status,
      headers: {
        "cache-control": "no-store",
        // Renewed on every visit because browsers cap cookies at 400 days.
        "set-cookie": `${cookie}=${token ?? newToken}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
      },
    });

  return route(request, url, env.DB, token, newToken).pipe(
    Effect.map((stats) => respond(200, stats)),
    Effect.catchTag("ApiError", (error) =>
      Effect.succeed(respond(error.status, { error: error.message })),
    ),
    Effect.catchCause((cause) =>
      Effect.logError("API request failed", cause).pipe(
        Effect.as(
          respond(500, { error: "Something went wrong. Please try again." }),
        ),
      ),
    ),
    Effect.runPromise,
  );
}
