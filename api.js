import { finished, save, state } from "./store.js";

// The latest reply for a day, or null. The game never waits for it.
export let standing = null;

async function request(path, options) {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    signal: AbortSignal.timeout(9000),
  });

  return { status: response.status, body: await response.json() };
}

export async function loadStanding(day) {
  try {
    const { status, body } = await request(`/api/stats?day=${day}`);

    if (status === 200) return (standing = body);
  } catch {
    // Offline, or running without the Worker. Statistics on this device still work.
  }

  return null;
}

const sending = new Map();

/** Sends a finished daily round once. Safe to call again after a failure. */
export function submitRound(day) {
  const round = state.days[day];

  if (!finished(round) || round.shots.length !== 3 || round.saved)
    return Promise.resolve(standing?.day === day ? standing : null);

  if (!sending.has(day))
    sending.set(
      day,
      send(day, round).finally(() => sending.delete(day)),
    );

  return sending.get(day);
}

async function send(day, round) {
  const post = () =>
    request("/api/scores", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ day, shots: round.shots }),
    });

  try {
    let reply = await post();

    // The first reply sets the anonymous cookie. The second attempt carries it.
    if (reply.status === 401) reply = await post();

    if (reply.status !== 200) {
      // The day has closed everywhere or the round was refused. Don't keep asking.
      if ([400, 409].includes(reply.status)) {
        round.saved = true;
        save();
      }

      return null;
    }

    standing = reply.body;
    round.saved = true;

    // Browsers can differ in the last digit of a sine, so the server has the final say.
    if (standing.scores?.length === 3) round.scores = standing.scores;
    save();

    return standing;
  } catch {
    return null;
  }
}
