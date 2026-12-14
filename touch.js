import { hapticTrigger } from "ios-haptics";

// Safari has no vibration API. Its native switch control ticks when a finger
// taps it or drags across it, and WebKit ignores clicks made by scripts, so a
// real switch has to be under the finger every time.

/** Puts a switch under every button, now and as the page changes. */
export function tickOnTap() {
  const covered = new WeakSet();

  const cover = () => {
    for (const button of document.querySelectorAll("button")) {
      // Markup restored through innerHTML brings back a copy of the switch
      // without the listener that stops it pressing the button twice.
      if (!covered.has(button))
        button.querySelector("[data-haptic-trigger]")?.remove();
      covered.add(button);
      hapticTrigger(button);
    }
  };

  cover();
  new MutationObserver(cover).observe(document.body, {
    childList: true,
    subtree: true,
  });
}

// WebKit starts tracking a finger on a switch after 200 ms.
const heldAfter = 240;

/**
 * Covers an element with one large switch that takes its touches. The switch
 * ticks when the finger changes sides, so `tick` throws it to the other side
 * of the finger instead of waiting for the finger to cross it.
 */
export function tickOnDrag(element) {
  const surface = document.createElement("input");
  surface.type = "checkbox";
  surface.setAttribute("switch", "");
  surface.className = "drag-switch";
  surface.tabIndex = -1;
  surface.ariaHidden = "true";
  element.after(surface);

  let on = false,
    since = Infinity;

  const place = () => {
    surface.style.translate = on ? "-1000%" : "1000%";
    // WebKit reads the position straight after this event.
    surface.getBoundingClientRect();
  };

  const rest = () => {
    since = Infinity;
    surface.style.translate = "";
  };

  surface.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) return;
    on = surface.checked;
    since = performance.now();
    place();
  });
  surface.addEventListener("pointerup", rest);
  surface.addEventListener("pointercancel", rest);

  return {
    surface,
    tick() {
      if (performance.now() - since < heldAfter) return;
      on = !on;
      place();
    },
  };
}
