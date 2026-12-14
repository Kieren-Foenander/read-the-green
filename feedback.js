import { state } from "./store.js";

const clips = import.meta.glob("./assets/audio/*.wav", {
  eager: true,
  query: "?url",
  import: "default",
});

const sounds = new Map();
const activeSounds = new Set();
let audio;

export function enableAudio() {
  if (!state.settings.sound || !window.AudioContext) return;

  if (!audio) {
    audio = new AudioContext();

    for (const [path, url] of Object.entries(clips)) {
      const name = path.split("/").pop().split(".")[0];
      fetch(url)
        .then((response) => response.arrayBuffer())
        .then((bytes) => audio.decodeAudioData(bytes))
        .then((buffer) => sounds.set(name, buffer))
        .catch((error) =>
          console.warn("Could not load golf audio", name, error),
        );
    }
  }

  // iOS also reports "interrupted" after a call or a trip to another app.
  if (audio.state !== "running") void audio.resume();
}

export function playSound(name, volume = 1) {
  const buffer = sounds.get(name);

  if (!state.settings.sound || !buffer) return;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const gain = audio.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(audio.destination);
  activeSounds.add(source);
  source.onended = () => activeSounds.delete(source);
  source.start();
}

export function silence() {
  for (const source of activeSounds) source.stop();
}

export const isTouch = matchMedia("(any-pointer: coarse)").matches;
const vibrates = isTouch && "vibrate" in navigator;

export const isApple =
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// Safari has no vibration API. Toggling a native switch gives a system tick instead.
let tickSwitch;

if (!vibrates && isApple) {
  tickSwitch = document.createElement("label");
  tickSwitch.ariaHidden = "true";
  tickSwitch.className = "tick-switch";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.tabIndex = -1;
  input.setAttribute("switch", "");
  tickSwitch.append(input);
  document.body.append(tickSwitch);
}

export const hapticSupport = vibrates ? "full" : tickSwitch ? "basic" : "none";

/** Alternating on and off times in milliseconds, as navigator.vibrate takes them. */
export function haptic(...pattern) {
  if (!state.settings.haptics) return;

  if (vibrates) {
    navigator.vibrate(pattern);

    return;
  }

  if (!tickSwitch) return;
  let delay = 0;
  pattern.forEach((duration, i) => {
    if (i % 2 === 0) setTimeout(() => tickSwitch.click(), delay);
    delay += duration;
  });
}

const systemReduced = matchMedia("(prefers-reduced-motion: reduce)");

export const reducedMotion = () =>
  state.settings.reduced ?? systemReduced.matches;

export function applyMotion() {
  document.documentElement.classList.toggle("still", reducedMotion());
}

systemReduced.addEventListener("change", applyMotion);

applyMotion();

/** Counts an element up to its final score. */
export function countUp(element, value, duration = 650, ticks = false) {
  if (reducedMotion()) {
    element.textContent = value;

    return;
  }

  const began = performance.now();
  let last = 0;

  const step = (now) => {
    if (!element.isConnected) return;
    const progress = Math.min(1, Math.max(0, now - began) / duration);
    const shown = Math.round(value * (1 - (1 - progress) ** 3));
    element.textContent = shown;

    if (ticks && Math.floor(shown / 25) > last) {
      last = Math.floor(shown / 25);
      haptic(5);
    }

    if (progress < 1) requestAnimationFrame(step);
  };

  element.textContent = 0;
  requestAnimationFrame(step);
}

const paper = ["#ef3722", "#dcb65a", "#fffef7", "#2e7353", "#ef3722"];

/** Throws a handful of paper pennants out of the cup. */
export function celebrate(parent, [x, y], count = 26) {
  if (reducedMotion()) return;
  const burst = document.createElement("div");
  burst.className = "burst";
  burst.ariaHidden = "true";
  burst.style.translate = `${x}px ${y}px`;

  const landings = Array.from({ length: count }, (_, i) => {
    const piece = document.createElement("i");
    piece.style.background = paper[i % paper.length];
    burst.append(piece);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const reach = 70 + Math.random() * 150;

    const dx = Math.cos(angle) * reach,
      dy = Math.sin(angle) * reach;

    const spin = (Math.random() - 0.5) * 900;

    return piece.animate(
      [
        { transform: "scale(0.2)", opacity: 1 },
        {
          transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg)`,
          opacity: 1,
          offset: 0.38,
          easing: "cubic-bezier(.4,0,.8,.6)",
        },
        {
          transform: `translate(${dx * 1.35}px, ${dy + 190}px) rotate(${spin * 2}deg)`,
          opacity: 0,
        },
      ],
      {
        duration: 1100 + Math.random() * 600,
        easing: "cubic-bezier(.1,.7,.3,1)",
        fill: "both",
      },
    ).finished;
  });

  parent.append(burst);
  void Promise.allSettled(landings).then(() => burst.remove());
}
