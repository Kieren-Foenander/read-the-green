import {
  Zap,
  Pause,
  Play,
  RotateCcw,
  ChartNoAxesColumn,
  CircleQuestionMark,
  MousePointer2,
  Grid3X3,
  Map as MapIcon,
  Eye,
  Flame,
  Orbit,
  Plus,
  Minus,
  LocateFixed,
  Settings2,
  Shuffle,
  createElement,
} from "lucide";
import { createCourse } from "./scene.js";
import {
  day,
  cup,
  starts,
  simulate,
  dt,
  greenName,
  setCourse,
  metresToLip,
} from "./golf.js";
import {
  dailyName,
  dailyRound,
  finished,
  onOtherTab,
  practiceDay,
  recordShot,
  restartPractice,
  save,
  startPractice,
  state,
  statistics,
  today,
  total,
} from "./store.js";
import {
  celebrate,
  countUp,
  enableAudio,
  dragHaptics,
  haptic,
  playSound,
  reducedMotion,
} from "./feedback.js";
import { loadStanding, standing, submitRound } from "./api.js";
import {
  countdown,
  describe,
  openHelp,
  openScorecard,
  openSettings,
  openStatistics,
  sheet,
  tickCountdowns,
  toast,
} from "./sheets.js";

const $ = (s) => document.querySelector(s);

const canvas = $("canvas"),
  panel = $("#panel");

const drags = dragHaptics(canvas);
const original = panel.innerHTML;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function icon(id, symbol) {
  $(id).replaceChildren(createElement(symbol));
}

icon("#bolt", Zap);

icon("#stats", ChartNoAxesColumn);

icon("#help", CircleQuestionMark);

icon("#settings", Settings2);

icon("#streak span", Flame);

icon("#new-green span", Shuffle);

icon("#look span", Orbit);

icon("#plus", Plus);

icon("#minus", Minus);

icon("#home", LocateFixed);

icon("#slope", Grid3X3);

icon("#view span", MapIcon);

// Initialise during a gesture, before the animation reaches contact.
window.addEventListener("pointerdown", enableAudio);

window.addEventListener("keydown", enableAudio);

let mode = "daily",
  date = today(),
  round = dailyRound(date),
  course = null,
  start,
  angle,
  power = 0,
  drag,
  ready = false;

const title = () =>
  mode === "daily"
    ? dailyName(date)
    : state.practice.replayOf === null
      ? `Practice green ${state.practice.number}`
      : `Practice · ${dailyName(state.practice.replayOf)}`;

function hint(message) {
  $("#hint").textContent = message;
}

$("#plus").onclick = () => course.zoom(1.25);

$("#minus").onclick = () => course.zoom(0.8);

$("#home").onclick = () => course.home();

let looking = false;

function setLooking(value) {
  looking = value;

  if (overview) {
    if (ready) hint("Inspect the terrain · Return to Ball view to aim");

    return;
  }

  $("#look").ariaPressed = String(value);
  $("#look b").textContent = value ? "Aim" : "Pan";
  icon("#look span", value ? LocateFixed : Orbit);

  if (ready)
    hint(
      value
        ? "Drag left or right to pan · Tap Aim when ready"
        : "Pull opposite your aim · Down for power",
    );
}

$("#look").onclick = () => setLooking(!looking);

let bearing,
  overview = false;

function switchView() {
  drag = null;
  overview = course.switchView();
  $("#course").classList.toggle("overhead", overview);
  icon("#view span", overview ? Eye : MapIcon);
  $("#view b").textContent = overview ? "Ball view" : "Overview";
  setLooking(false);
}

$("#view").onclick = () => {
  if (!ready) return;
  switchView();
  draw();
};

$("#slope").ariaPressed = String(state.settings.grid);

$("#slope").onclick = () => {
  state.settings.grid = course.toggle();
  $("#slope").ariaPressed = String(state.settings.grid);
  save();
};

function draw() {
  const percent = Math.round(power * 100);
  $("#meter").style.setProperty("--fill", power * 100 + "%");
  $("#meter").setAttribute("aria-valuenow", percent);
  $("#putt").disabled = overview || power < 0.05;
  course.update(start, angle, power);
}

function reset() {
  power = 0;
  setLooking(false);
  drag = null;
  angle = bearing;
  hint("Pull opposite your aim · Down for power");
  $("#hint").prepend(createElement(MousePointer2));
  draw();
}

/** Puts the camera and ball at one of the three positions. */
function address(i) {
  cancelAnimationFrame(animation);
  playing = false;
  shot = null;
  drag = null;
  $("#course").classList.remove("following");
  course.trace([]);
  start = starts[i];
  bearing = Math.atan2(cup[0] - start[0], start[1] - cup[1]);
  course.address(start, bearing);
}

function next() {
  const i = round.scores.length;
  address(i);
  panel.innerHTML = original;
  $("#return").onclick = $("#view").onclick;
  ready = true;
  $("#number").textContent = i + 1 + " / 3";
  $("#distance").textContent = metresToLip(start, cup).toFixed(1) + " m";
  panel
    .querySelectorAll("i")
    .forEach(
      (el, k) => (el.className = k < i ? "done" : k === i ? "active" : ""),
    );
  $("#putt").onclick = shoot;
  $("#coach").classList.toggle("shown", !state.coached);
  reset();
}

let opening = 0;

/** Shows the daily or practice green, resuming wherever its round was left. */
function play(nextMode, { instant = false } = {}) {
  cancelAnimationFrame(animation);
  playing = false;

  if (overview) switchView();
  ready = false;
  mode = nextMode;
  date = mode === "daily" ? today() : practiceDay();
  round = mode === "daily" ? dailyRound(date) : state.practice;
  setCourse(date);

  for (const tab of document.querySelectorAll("[role=tab]")) {
    const selected = tab.dataset.mode === mode;
    tab.ariaSelected = String(selected);
    tab.tabIndex = selected ? 0 : -1;
  }

  $("#play").setAttribute("aria-labelledby", mode + "-tab");
  $("#title").textContent = title();
  $("h1").textContent = greenName;
  $("#new-green").hidden = mode === "daily";
  showStreak();
  $("#course").classList.add("swapping");
  // Building a green blocks for a moment. Let the fade and the new title paint first.
  const turn = ++opening;
  setTimeout(
    () => {
      if (turn !== opening) return;

      if (course?.day !== day) {
        course?.dispose();
        course = {
          ...createCourse(canvas, {
            grid: state.settings.grid,
            reduced: reducedMotion,
          }),
          day,
        };
      }

      if (finished(round)) rest();
      else next();
      $("#course").classList.remove("swapping");
    },
    instant ? 0 : 170,
  );
}

for (const tab of document.querySelectorAll("[role=tab]")) {
  tab.onclick = () => {
    if (tab.dataset.mode === mode) return;
    haptic(8);
    play(tab.dataset.mode);
  };

  tab.onkeydown = (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const other = $(mode === "daily" ? "#practice-tab" : "#daily-tab");
    other.focus();
    other.click();
  };
}

$("#new-green").onclick = () => {
  haptic(8);
  startPractice();
  play("practice");
};

function showStreak() {
  const pill = $("#streak");
  pill.hidden = mode !== "daily";
  const { streak, playedToday } = statistics(today(), standing);
  pill.classList.toggle("lit", playedToday);
  pill.querySelector("b").textContent = streak
    ? `${streak} day${streak > 1 ? "s" : ""}`
    : "Start a streak";
  pill.ariaLabel = streak
    ? `${streak} day streak${playedToday ? "" : ". Play today to keep it"}. Open statistics`
    : "No streak yet. Open statistics";
}

const strokeDuration = 0.6;

const timeline = $("#timeline"),
  replay = $("#replay");

let shot = null,
  playing = false,
  elapsed = 0,
  lastTime = 0,
  slow = false,
  angleName = "Chase",
  animation;

function selectCamera(name) {
  angleName = name;

  for (const b of document.querySelectorAll("#angles button"))
    b.ariaPressed = String(b.textContent === name);

  if (!shot) return;
  course.follow(name, shot.approach);

  if (shot.scored && !playing && elapsed >= shot.duration) playFromStart();
  else showFrame();
}

for (const b of document.querySelectorAll("#angles button"))
  b.onclick = () => {
    haptic(6);
    selectCamera(b.textContent);
  };

$("#speed").onclick = () => {
  slow = !slow;
  $("#speed").ariaPressed = String(slow);
};

function showFrame() {
  const { path, duration } = shot;
  const rollTime = elapsed - strokeDuration;
  const step = clamp(rollTime / dt, 0, path.length - 1);

  const index = Math.floor(step),
    mix = step - index;

  const a = path[index],
    b = path[index + 1] || a;

  const position = a.map((value, i) => value + (b[i] - value) * mix);
  course.update(position, angle, power, rollTime);
  timeline.value = Math.round((elapsed / duration) * 1000);
}

function setPlaying(value) {
  playing = value;
  cancelAnimationFrame(animation);
  icon(
    "#replay",
    playing ? Pause : elapsed >= shot.duration ? RotateCcw : Play,
  );
  replay.ariaLabel = playing
    ? "Pause shot"
    : elapsed >= shot.duration
      ? "Replay shot"
      : "Resume shot";

  if (playing) {
    lastTime = performance.now();
    animation = requestAnimationFrame(frame);
  }
}

function playFromStart() {
  elapsed = 0;
  course.trace([]);
  showFrame();
  setPlaying(true);
}

function frame(now) {
  const previous = elapsed;
  // Briefly ease playback at the rim without altering the physical trajectory.
  const rimTime = elapsed - strokeDuration - shot.approach;

  const pace =
    0.55 + 0.45 * clamp((Math.abs(rimTime - 0.13) - 0.18) / 0.18, 0, 1);

  elapsed = Math.min(
    shot.duration,
    elapsed + (Math.max(0, now - lastTime) / 1000) * pace * (slow ? 0.5 : 1),
  );
  lastTime = now;

  if (previous < strokeDuration && elapsed >= strokeDuration)
    playSound(
      power < 0.52 ? "soft" : power < 0.74 ? "medium" : "firm",
      0.55 + 0.4 * power,
    );

  if (previous < strokeDuration && elapsed >= strokeDuration)
    haptic(Math.round(8 + 18 * power));
  const impact = strokeDuration + shot.impact * dt;

  if (shot.sunk && previous < impact && elapsed >= impact) {
    playSound("cup", 0.86);
    haptic(18, 55, 12, 70, 30);
  }

  showFrame();

  if (elapsed < shot.duration) {
    animation = requestAnimationFrame(frame);

    return;
  }

  setPlaying(false);

  if (!shot.scored) {
    shot.scored = true;
    timeline.disabled = false;
    finish(shot);
  } else course.trace(shot.path);
}

replay.onclick = () => {
  if (elapsed >= shot.duration) playFromStart();
  else setPlaying(!playing);
};

timeline.oninput = () => {
  if (!shot?.scored) return;
  elapsed = (shot.duration * timeline.valueAsNumber) / 1000;
  setPlaying(false);
  course.trace([]);
  showFrame();
};

/** Rolls a putt for the camera. Scores are never read from here. */
function film(angle, power, scored) {
  const result = simulate(start, angle, power);

  const entry = result.path.findIndex(
    ([x, z]) => Math.hypot(x - cup[0], z - cup[1]) <= 0.23,
  );

  shot = {
    ...result,
    approach: entry < 0 ? Infinity : entry * dt,
    duration: strokeDuration + Math.max(dt, (result.path.length - 1) * dt),
    scored,
  };
  $("#course").classList.add("following");
  timeline.disabled = !scored;
}

function shoot() {
  if (!ready || overview || power < 0.05) return;
  $("#putt").disabled = true;
  ready = false;
  drag = null;
  film(angle, power, false);
  // The putt counts the moment it is struck, so closing the page can't undo it.
  recordShot(round, { angle, power, score: shot.score });

  if (mode === "daily" && finished(round)) void submitRound(date);
  elapsed = 0;
  selectCamera(angleName);

  hint("Switch cameras or drag sideways to look around");
  playFromStart();
}

/** Films one of the saved putts again. */
function watch(i) {
  address(i);
  ({ angle, power } = round.shots[i]);
  film(angle, power, true);
  elapsed = 0;
  selectCamera(angleName);
  playFromStart();
}

/** The finished round, with its last putt on screen. */
function rest() {
  ready = false;
  $("#coach").classList.remove("shown");

  if (round.shots.length === 3) {
    address(2);
    ({ angle, power } = round.shots[2]);
    film(angle, power, true);
    elapsed = shot.duration;
    course.follow(angleName, shot.approach);
    showFrame();
    setPlaying(false);
    course.trace(shot.path);
  } else {
    address(0);
    power = 0;
    course.update(start, bearing, 0, -strokeDuration);
    $("#course").classList.add("resting");
  }

  showTotal();
}

function showTotal() {
  const stale = mode === "daily" && date !== today();
  panel.innerHTML = `<div class="result"><span class="label">${mode === "daily" ? (stale ? "A new green is ready" : `Next green ${countdown()}`) : "Practice round"}</span><strong>${total(round.scores)} / 300</strong></div><button class="primary">${stale ? "Play" : "Scorecard"}</button>`;
  hint(shot ? "Choose a camera to watch it again" : "Today’s round is in");
  $("#panel button").onclick = stale
    ? () => play("daily")
    : () => scorecard(false);
}

function finish({ sunk, score, path, lipOut }) {
  course.trace(path);

  if (!sunk) haptic(...(lipOut ? [10, 45, 10] : [7]));
  const end = finished(round);

  const hadFocus =
    panel.contains(document.activeElement) ||
    document.activeElement === document.body;

  panel.innerHTML = `<div class="result ${sunk ? "sunk" : ""}"><span class="label">${describe(shot)}</span><strong><span id="score">${score}</span> / 100</strong></div><button class="primary">${end ? "Scorecard" : "Next putt"} →</button>`;
  hint(`Total ${total(round.scores)} / 300 · Choose a camera to replay`);
  $("#spoken").textContent = `${describe(shot)} ${score} points.`;
  countUp($("#score"), score);
  const button = $("#panel button");
  button.onclick = end
    ? () => scorecard(true)
    : () => {
        haptic(8);
        next();
      };

  if (hadFocus) button.focus({ preventScroll: true });

  if (end) showStreak();

  if (sunk)
    celebrate(
      $("#course"),
      course.cupPosition(),
      total(round.scores) === 300 ? 70 : 26,
    );
}

function scorecard(fresh) {
  const daily = mode === "daily";

  if (fresh) showTotal();
  openScorecard({
    date,
    title: title(),
    scores: round.scores,
    results: round.shots.map(({ angle, power }, i) =>
      simulate(starts[i], angle, power),
    ),
    rank: daily
      ? submitRound(date).then((reply) => reply ?? loadStanding(date))
      : undefined,
    fresh,
    watch,
    playAgain() {
      if (daily) startPractice(date);
      else restartPractice();
      play("practice");
    },
    nextGreen() {
      startPractice();
      play("practice");
    },
  });
}

$("#help").onclick = () => {
  haptic(6);
  openHelp();
};

$("#settings").onclick = () => {
  haptic(6);
  openSettings({
    today: today(),
    cleared() {
      showStreak();

      if (mode === "practice") play(mode);
    },
  });
};

$("#stats").onclick = $("#streak").onclick = () => {
  haptic(6);
  openStatistics({
    today: today(),
    showScorecard() {
      if (mode === "daily" && date === today()) return scorecard(false);
      sheet.close();
      play("daily");
    },
  });
};

const pointers = new Map();
const point = (e) => ({ x: e.clientX, y: e.clientY });

function pinch() {
  const [a, b] = pointers.values();

  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    span: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
  };
}

canvas.oncontextmenu = (e) => e.preventDefault();

canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    course.zoom(
      Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -150, 150) * 0.002),
    );
  },
  { passive: false },
);

function begin(e) {
  if (pointers.size >= 2 || !start) return;
  e.currentTarget.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, point(e));

  if (pointers.size === 2) {
    if (drag?.type === "shot") {
      power = drag.power;
      angle = drag.angle;
      draw();
    }

    drag = { type: "pinch", ...pinch() };

    return;
  }

  const type =
    e.shiftKey || e.button === 1
      ? "pan"
      : overview || looking || !ready || e.button === 2
        ? "orbit"
        : "shot";

  drag = { type, ...point(e), angle, power };
}

// A detent every tenth of the meter, with a firm stop at each end.
function feelPower(before) {
  if (power === before) return;

  if (power === 1 || power === 0) drags.tick(16);
  else if (Math.floor(power * 10) !== Math.floor(before * 10))
    drags.tick(Math.round(4 + power * 6));
}

function move(e) {
  if (!drag || !pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, point(e));

  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;

  if (drag.type === "pinch") {
    const pair = pinch();
    course.zoom(pair.span / drag.span);
    course.pan(pair.x - drag.x, pair.y - drag.y);
    Object.assign(drag, pair);
  } else if (drag.type === "shot") {
    angle = clamp(
      drag.angle - dx / Math.min(canvas.clientWidth * 1.55, 950),
      bearing - 0.48,
      bearing + 0.48,
    );
    const before = power;
    power = clamp(drag.power + dy / 200, 0, 1);
    feelPower(before);

    if (power > 0.05 && !state.coached) {
      state.coached = true;
      save();
      $("#coach").classList.remove("shown");
      hint("Lift your finger to keep it · Press Putt when ready");
    }

    draw();
  } else {
    if (drag.type === "orbit") course.orbit(dx, dy);
    else course.pan(dx, dy);
    Object.assign(drag, point(e));
  }
}

function end(e) {
  if (!pointers.delete(e.pointerId)) return;
  drag = null;
}

for (const target of new Set([canvas, drags.surface])) {
  target.onpointerdown = begin;
  target.onpointermove = move;
  target.onpointerup = (e) => {
    move(e);
    end(e);
  };

  target.onlostpointercapture = target.onpointercancel = end;
}

window.onkeydown = (e) => {
  if (sheet.open || drag || !course) return;

  if (e.target.matches("input, [role=tab]")) return;

  if (shot) {
    if (e.key === "Enter" && shot.scored && !e.target.closest("button"))
      $("#panel button").click();

    return;
  }

  if (e.key === "+" || e.key === "=") return course.zoom(1.25);

  if (e.key === "-") return course.zoom(0.8);

  if (e.key === "0") return course.home();

  if (!ready) return;

  if (!overview && e.key === "Escape") return reset();

  if (e.key === "Enter" && !e.target.closest("button")) return shoot();

  if (!e.key.startsWith("Arrow")) return;
  e.preventDefault();
  const x = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
  const y = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");

  if (overview || looking) return course.orbit(x * 6, y * 6);
  angle = clamp(angle + x * 0.006, bearing - 0.48, bearing + 0.48);
  power = clamp(power + y * 0.01, 0, 1);
  draw();
  speakAim();
};

let speaking;

function speakAim() {
  clearTimeout(speaking);
  speaking = setTimeout(() => {
    const degrees = Math.round(((angle - bearing) * 180) / Math.PI);
    $("#spoken").textContent =
      `Aim ${degrees ? `${Math.abs(degrees)} degrees ${degrees > 0 ? "right" : "left"} of the cup` : "at the cup"}. Power ${Math.round(power * 100)} percent.`;
  }, 450);
}

// A new green opens at local midnight. Never take a round in progress away.
function checkDate(returning) {
  if (mode !== "daily" || date === today() || sheet.open || playing) return;

  if (round.scores.length === 0 || (returning && finished(round))) {
    play("daily");
    toast("Today’s green is ready");
  } else if (finished(round) && panel.querySelector("[data-countdown]"))
    showTotal();
}

setInterval(() => {
  if (document.hidden) return;
  tickCountdowns();
  checkDate(false);
}, 1000);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  tickCountdowns();
  checkDate(true);
  void refresh();
});

onOtherTab(
  () => playing || sheet.open || drag,
  () => play(mode, { instant: true }),
);

async function refresh() {
  const current = today();

  if (finished(state.days[current])) await submitRound(current);
  const reply = await loadStanding(current);

  // A round can outlive this browser's storage. The cookie still knows it was played.
  if (reply?.scores?.length === 3 && !state.cleared) {
    const record = dailyRound(current);

    if (record.scores.length === 0) {
      Object.assign(record, { scores: reply.scores, saved: true });
      save();

      if (mode === "daily" && date === current) play("daily");
    }
  }

  showStreak();
}

play("daily", { instant: true });

void refresh();

if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
