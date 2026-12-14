// Boundaries on a green's normalised radius. They match the bands drawn in
// scene.js, so the score changes where the player sees the grass change.
export const greenEdge = 0.763;
export const roughEdge = 0.82;
export const courseEdge = 0.97;

// What a miss keeps once it is through the fringe and into the rough.
const roughShare = 0.25;

/** Where a ball at this radius came to rest. */
export function lieAt(radius) {
  if (radius <= greenEdge) return "green";

  if (radius <= roughEdge) return "fringe";

  return radius <= courseEdge ? "rough" : "off";
}

// Continuous, so a ball a hair over a line never loses a chunk of its score.
function share(radius) {
  switch (lieAt(radius)) {
    case "green":
      return 1;
    case "fringe":
      return (
        1 - ((1 - roughShare) * (radius - greenEdge)) / (roughEdge - greenEdge)
      );
    case "rough":
      return (roughShare * (courseEdge - radius)) / (courseEdge - roughEdge);
    default:
      return 0;
  }
}

/**
 * Points for a putt that stayed out of the cup, from 0 to 99.
 * Both distances run to the lip of the cup, so a ball hanging on the edge loses
 * next to nothing. The miss is measured against the length of the putt: leaving the ball no
 * closer than it started is worth nothing, from any distance.
 */
export function missScore(leave, length, radius) {
  const closeness = 100 * (1 - (leave / length) ** 0.73);

  return Math.max(0, Math.min(99, Math.round(closeness * share(radius))));
}

/** Gold is kept for the cup. `ink` is readable on top of `fill`. */
export function scoreColour(score) {
  if (score === 100) return { fill: "#e3b008", ink: "#2b2203" };

  if (score >= 80) return { fill: "#1f8a4c", ink: "#ffffff" };

  if (score >= 50) return { fill: "#ffe23f", ink: "#2b2a12" };

  return { fill: "#d63a2c", ink: "#ffffff" };
}
