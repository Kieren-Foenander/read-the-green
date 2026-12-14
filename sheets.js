import { Download, Flame, Play, Share, X, createElement } from "lucide";
import { greenName, practiceCount } from "./golf.js";
import { standing } from "./api.js";
import { clearStatistics, save, state, statistics, total } from "./store.js";
import {
  applyMotion,
  countUp,
  enableAudio,
  applyHaptics,
  haptic,
  hapticSupport,
  isApple,
  isTouch,
  reducedMotion,
  silence,
} from "./feedback.js";
import { scoreColour } from "./scoring.js";
import { drawPlan, planRatio, shareCard, shareText } from "./share.js";

const $ = (selector) => document.querySelector(selector);
export const sheet = $("dialog");

const article = $("article"),
  grab = $("#grab");

$("#close").replaceChildren(createElement(X));

$("#close").onclick = () => sheet.close();

sheet.onclick = (event) => {
  if (event.target === sheet) sheet.close();
};

function open(html, kind = "") {
  article.innerHTML = html;
  article.className = kind;
  article.scrollTop = 0;
  sheet.style.translate = "";

  if (!sheet.open) sheet.showModal();
}

// Pull the sheet down by its handle to put it away.
let pull = null;

grab.onpointerdown = (event) => {
  grab.setPointerCapture(event.pointerId);
  pull = { y: event.clientY, time: event.timeStamp, offset: 0 };
  sheet.classList.add("pulling");
};

grab.onpointermove = (event) => {
  if (!pull) return;
  pull.offset = Math.max(0, event.clientY - pull.y);
  sheet.style.translate = `0 ${pull.offset}px`;
};

grab.onpointerup = grab.onpointercancel = (event) => {
  if (!pull) return;
  const speed = pull.offset / Math.max(1, event.timeStamp - pull.time);
  sheet.classList.remove("pulling");
  sheet.style.translate = "";

  if (event.type === "pointerup" && (pull.offset > 110 || speed > 0.6)) {
    haptic(6);
    sheet.close();
  }

  pull = null;
};

let toastTimer;

export function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  // The top layer keeps it above an open sheet.
  element.hidePopover();
  element.showPopover();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.hidePopover(), 2600);
}

const two = (value) => String(value).padStart(2, "0");

function untilMidnight() {
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const seconds = Math.max(0, Math.floor((midnight - Date.now()) / 1000));

  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

export const countdown = () => `<b data-countdown>${untilMidnight()}</b>`;

export function tickCountdowns() {
  for (const element of document.querySelectorAll("[data-countdown]"))
    element.textContent = untilMidnight();
}

export function openHelp() {
  open(
    `<small>How to play</small>
    <h2 id="sheet-title">One green, three putts</h2>
    <ol class="how">
      <li><b>Read it.</b> The grid bends with the ground. Overview shows the whole green from above and Pan looks around from the ball.</li>
      <li><b>Pull back.</b> Down adds power. Left aims right and right aims left, like drawing back a slingshot. Lift your finger and the shot stays set.</li>
      <li><b>Putt.</b> The dotted line shows direction, not the break. Give it more uphill and less downhill.</li>
    </ol>
    <p>The cup is worth 100. A miss scores by how close you finish for the length of the putt. Finish no closer than you started and it’s 0.</p>
    <p>The fringe costs you points, the rough takes most of them and running off the course scores 0. Three putts make a round out of 300.</p>
    <p>Everyone gets the same daily green and one try at it. A new one opens at midnight your time. Practice has ${practiceCount} more greens and never affects your daily score.</p>
    <p>After a putt, switch between Chase, Side and Aerial to watch it again.</p>
    <p class="keys"><span><kbd>←</kbd> <kbd>→</kbd> aim</span><span><kbd>↑</kbd> <kbd>↓</kbd> power</span><span><kbd>Enter</kbd> putt</span><span><kbd>Esc</kbd> start over</span></p>
    <button class="primary" id="got">Got it</button>`,
  );
  $("#got").onclick = () => sheet.close();
}

let installPrompt = null;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  toast("Read the Green is on your home screen");
});

const installed =
  matchMedia("(display-mode: standalone)").matches || navigator.standalone;

function installRow() {
  if (installed) return "";

  if (installPrompt)
    return `<button class="row" id="install"><span><b>Install the game</b><small>Opens full screen and works offline</small></span><em>Install</em></button>`;

  if (isApple)
    return `<div class="row"><span><b>Add to your home screen</b><small>In Safari, tap Share, then Add to Home Screen</small></span></div>`;

  return "";
}

export function openSettings({ today, cleared }) {
  const row = (id, name, detail, on, disabled = false) =>
    `<label class="row"><span><b>${name}</b><small>${detail}</small></span><input type="checkbox" ${hapticSupport === "basic" ? "switch" : ""} role="switch" id="${id}" ${on ? "checked" : ""} ${disabled ? "disabled" : ""} /></label>`;

  const { settings } = state;

  const support = {
    full: "Feel the power build, the strike and the cup",
    basic: "Feel buttons and the power build",
    none: "This device can’t vibrate",
  };

  open(
    `<h2 id="sheet-title">Settings</h2>
    <div class="rows">
      ${row("set-sound", "Sound", "Putter strikes and the cup", settings.sound)}
      ${row("set-haptics", "Haptics", support[hapticSupport], settings.haptics && hapticSupport !== "none", hapticSupport === "none")}
      ${row("set-motion", "Reduced motion", "Cuts camera sweeps and celebrations", reducedMotion())}
      ${installRow()}
    </div>
    <button class="quiet" id="clear">Clear statistics</button>
    <p class="fine">No account needed. Settings and history stay on this device. Daily rounds are ranked with an anonymous cookie.</p>`,
    "settings",
  );

  const onChange = (id, apply) => {
    $(id).onchange = (event) => {
      apply(event.target.checked);
      save();
    };
  };

  onChange("#set-sound", (on) => {
    settings.sound = on;

    if (on) enableAudio();
    else silence();
    haptic(8);
  });
  onChange("#set-haptics", (on) => {
    settings.haptics = on;
    applyHaptics();
    haptic(14, 60, 22);
  });
  onChange("#set-motion", (on) => {
    settings.reduced = on;
    applyMotion();
    haptic(8);
  });
  const install = $("#install");

  if (install)
    install.onclick = async () => {
      await installPrompt.prompt();
      installPrompt = null;
      install.remove();
    };

  const clear = $("#clear");
  clear.onclick = () => {
    if (!clear.classList.contains("armed")) {
      clear.classList.add("armed");
      clear.textContent = "Tap again to clear. This can’t be undone";
      haptic(12, 60, 12);

      return;
    }

    clearStatistics(today);
    cleared();
    sheet.close();
    toast("Statistics cleared");
  };
}

const bands = [
  ["300", 300, 300],
  ["270–299", 270, 299],
  ["240–269", 240, 269],
  ["200–239", 200, 239],
  ["Under 200", 0, 199],
];

export function openStatistics({ today, showScorecard }) {
  const daily = statistics(today, standing),
    { practice } = state;

  const counts = bands.map(
    ([, low, high]) =>
      daily.totals.filter((score) => score >= low && score <= high).length,
  );

  const most = Math.max(1, ...counts);

  const week = Array.from({ length: 7 }, (_, i) => {
    const date = today - 6 + i,
      score = daily.rounds.get(date);

    const name = new Intl.DateTimeFormat(undefined, {
      weekday: "narrow",
      timeZone: "UTC",
    }).format(date * 86400000);

    const long = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      timeZone: "UTC",
    }).format(date * 86400000);

    return `<li class="${score === undefined ? "" : "played"} ${date === today ? "today" : ""}"><span class="sr-only">${long}: ${score ?? "not played"}</span><b aria-hidden="true">${score ?? "–"}</b><span aria-hidden="true">${name}</span></li>`;
  });

  open(
    `<h2 id="sheet-title">Your golf</h2>
    <div class="tiles">
      <div><strong>${daily.streak}</strong><span>Day streak</span></div>
      <div><strong>${daily.bestStreak}</strong><span>Best streak</span></div>
      <div><strong>${daily.best || "–"}</strong><span>Best round</span></div>
      <div><strong>${daily.average || "–"}</strong><span>Average</span></div>
    </div>
    <h3>Last seven days</h3>
    <ol class="week">${week.join("")}</ol>
    ${
      daily.totals.length
        ? `<h3>Daily scores <span>${daily.played > daily.totals.length ? "On this device" : `${daily.played} played`}</span></h3>
    <dl class="bands">${bands
      .map(
        ([name], i) =>
          `<div><dt>${name}</dt><dd><i style="--share:${counts[i] / most}"></i>${counts[i]}</dd></div>`,
      )
      .join("")}</dl>`
        : ""
    }
    <h3>Practice</h3>
    <div class="tiles three">
      <div><strong>${practice.rounds}</strong><span>Rounds</span></div>
      <div><strong>${practice.rounds ? Math.round(practice.sum / practice.rounds) : "–"}</strong><span>Average</span></div>
      <div><strong>${practice.cups}</strong><span>In the cup</span></div>
    </div>
    ${
      daily.playedToday
        ? `<button class="primary" id="today">Today’s scorecard</button>`
        : `<p class="fine">Today’s green closes in ${countdown()}</p>`
    }`,
    "statistics",
  );
  const button = $("#today");

  if (button) button.onclick = showScorecard;
}

const verdict = (sum) =>
  sum === 300
    ? "A perfect round"
    : sum >= 285
      ? "Beautifully read"
      : sum >= 255
        ? "A sharp eye"
        : sum >= 210
          ? "Solid putting"
          : sum >= 150
            ? "Finding the line"
            : "A tricky green";

// A percentage of two or three people says nothing.
const smallField = 5;

function rankHtml(rank) {
  if (rank === undefined)
    return `<p class="rank waiting">Checking today’s field…</p>`;

  // Without scores the server hasn't heard about this round, whatever else it said.
  if (!rank?.scores)
    return `<p class="rank">Saved on this device. Your rank appears when you’re back online.</p>`;

  const { topPercent, players } = rank;

  if (players === 1)
    return `<p class="rank">You’re the first one in today. Check back for your rank.</p>`;

  const field = `${players.toLocaleString()} players today`;

  if (players < smallField || !topPercent)
    return `<p class="rank">One of ${field}. Check back for your rank.</p>`;

  const place =
    topPercent <= 50
      ? `<b>Top ${topPercent}%</b> of ${field}`
      : topPercent < 100
        ? `<b>Ahead of ${100 - topPercent}%</b> of ${field}`
        : `One of ${field}. Tomorrow’s another green.`;

  return `<div class="rank field"><p>${place}</p><div class="track" aria-hidden="true"><i style="--at:${100 - topPercent}%"></i></div></div>`;
}

function distance(metres) {
  const cm = Math.max(1, Math.round(metres * 100));

  return cm < 100 ? `${cm} cm` : `${metres.toFixed(2)} m`;
}

// Say when the ball left the green, since that costs points.
const lies = {
  fringe: "On the fringe",
  rough: "In the rough",
  off: "Off the course",
};

export function describe({ sunk, leave, lipOut, lie }) {
  if (sunk) return "In the cup!";

  const how = lies[lie] ?? (lipOut && "Lipped out");

  return how ? `${how}, ${distance(leave)}` : `${distance(leave)} away`;
}

/**
 * Shows a finished round. `rank` resolves later for daily rounds and is omitted for practice.
 */
export function openScorecard({
  date,
  title,
  scores,
  results,
  rank,
  fresh,
  watch,
  playAgain,
  nextGreen,
}) {
  const sum = total(scores),
    practice = !rank;

  const streak = statistics(date, standing).streak;
  open(
    `<small>${title} · ${greenName}</small>
    <h2 id="sheet-title" class="total"><span id="sum">${sum}</span><em> / 300</em></h2>
    <p class="verdict">${verdict(sum)}</p>
    <div id="rank" aria-live="polite">${practice ? "" : rankHtml(undefined)}</div>
    ${results.length ? `<canvas id="plan" role="img" aria-label="Your three putts from above"></canvas>` : ""}
    <ol class="card">${scores
      .map((score, i) => {
        // The server can settle a marginal lip-out differently from this browser.
        const detail =
          results[i]?.sunk === (score === 100)
            ? describe(results[i])
            : score === 100
              ? "In the cup!"
              : "Missed";

        const { fill, ink } = scoreColour(score);
        const inside = `<i style="background: ${fill}; color: ${ink}">${i + 1}</i><span>${detail}</span><b>${score}</b>`;

        return `<li>${results[i] ? `<button data-putt="${i}" aria-label="Watch putt ${i + 1}. ${detail}. ${score} points">${inside}</button>` : `<div>${inside}</div>`}</li>`;
      })
      .join("")}</ol>
    ${
      practice
        ? `<button class="primary" id="next-green">New green</button><button class="quiet" id="again">Play this green again</button>`
        : `<div class="actions"><button class="primary" id="share"></button><button id="picture" aria-label="Share as a picture" title="Share as a picture"></button></div>
    <button class="quiet" id="again">Play again for practice</button>
    <p class="fine" id="streak-line"></p>`
    }`,
    "scorecard",
  );

  if (fresh) countUp($("#sum"), sum, 900, true);

  const plan = $("#plan");

  if (plan) {
    const width = 640;
    plan.width = width;
    plan.height = Math.round(width / planRatio);
    drawPlan(
      plan.getContext("2d"),
      0,
      0,
      width,
      scores,
      results.map((result) => result.path),
    );
  }

  for (const button of article.querySelectorAll("[data-putt]")) {
    button.append(createElement(Play));
    button.onclick = () => {
      sheet.close();
      watch(Number(button.dataset.putt));
    };
  }

  $("#again").onclick = () => {
    sheet.close();
    playAgain();
  };

  if (practice) {
    $("#next-green").onclick = () => {
      sheet.close();
      nextGreen();
    };

    return;
  }

  const share = $("#share"),
    picture = $("#picture"),
    streakLine = $("#streak-line");

  share.append(createElement(Share), "Share result");
  picture.append(createElement(Download));

  // Safari only opens its share panel straight after a tap, so draw the picture early.
  let topPercent = null,
    card = shareCard(title, scores, null);

  const showStreak = (days) => {
    streakLine.innerHTML = `Next green in ${countdown()}`;

    if (days < 2) return;
    const badge = document.createElement("span");
    badge.append(createElement(Flame), `${days} days in a row`);
    streakLine.prepend(badge);
  };

  showStreak(streak);
  void rank.then((reply) => {
    if (!streakLine.isConnected) return;
    topPercent = reply?.players >= smallField ? reply.topPercent : null;
    card = shareCard(title, scores, topPercent);
    $("#rank").innerHTML = rankHtml(reply ?? null);
    showStreak(Math.max(streak, reply?.streak ?? 0));
  });
  share.onclick = async () => {
    haptic(8);
    const text = shareText(title, scores, topPercent);

    try {
      if (isTouch && navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        share.textContent = "Copied. Paste it anywhere";
      }
    } catch (error) {
      if (error.name === "AbortError") return;
      const area = document.createElement("textarea");
      area.value = text;
      area.ariaLabel = "Result to copy";
      area.readOnly = true;
      share.parentElement.after(area);
      area.select();
    }
  };

  picture.onclick = async () => {
    haptic(8);
    const blob = await card;
    const file = new File([blob], "read-the-green.png", { type: "image/png" });

    if (isTouch && navigator.canShare?.({ files: [file] })) {
      // Closing the share panel rejects too. There is nothing to recover.
      await navigator.share({ files: [file] }).catch(() => {});

      return;
    }

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    toast("Picture saved");
  };
}
