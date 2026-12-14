import { cup, day, greenName, height, radius, starts } from "./golf.js";
import { scoreColour } from "./scoring.js";
import { total } from "./store.js";

// World units covered by the plan view, with a little air around the widest green.
const halfWidth = 9,
  halfDepth = 6.2;

export const planRatio = halfWidth / halfDepth;

let turf, turfDay;

/** Paints the current green from above. Lighter grass is higher. */
function paintTurf() {
  if (turfDay === day) return turf;
  turfDay = day;
  turf = document.createElement("canvas");
  turf.width = 720;
  turf.height = Math.round(turf.width / planRatio);
  const { width, height: rows } = turf;

  const context = turf.getContext("2d"),
    pixels = context.createImageData(width, rows);

  const heights = new Float32Array(width * rows).fill(NaN);

  let low = Infinity,
    high = -Infinity;

  const at = (column, row) => [
    ((column + 0.5) / width - 0.5) * 2 * halfWidth,
    ((row + 0.5) / rows - 0.5) * 2 * halfDepth,
  ];

  for (let row = 0; row < rows; row++)
    for (let column = 0; column < width; column++) {
      const [x, z] = at(column, row);

      if (radius(x, z) > 0.8) continue;
      const level = height(x, z);
      heights[row * width + column] = level;
      low = Math.min(low, level);
      high = Math.max(high, level);
    }

  const step = (high - low) / 9;

  for (let row = 0; row < rows; row++)
    for (let column = 0; column < width; column++) {
      const i = row * width + column,
        level = heights[i];

      const r = radius(...at(column, row));
      // Fade the outline over a pixel or so instead of leaving it jagged.
      const alpha = Math.max(0, Math.min(1, (1 - r) * 130)) * 255;

      if (Number.isNaN(level)) {
        pixels.data.set([88, 134, 62, alpha], i * 4);
        continue;
      }

      const lift = (level - low) / (high - low || 1);
      const band = Math.floor((level - low) / step);

      const line = [heights[i + 1], heights[i + width]].some(
        (next) =>
          !Number.isNaN(next) && Math.floor((next - low) / step) !== band,
      );

      const light = line ? 26 : 0;
      pixels.data.set(
        [
          92 + 84 * lift + light,
          154 + 58 * lift + light,
          66 + 50 * lift + light,
          alpha,
        ],
        i * 4,
      );
    }

  context.putImageData(pixels, 0, 0);

  return turf;
}

/** Draws the plan into a box. Putts are drawn only when their paths are passed. */
export function drawPlan(context, left, top, width, scores, paths = []) {
  const scale = width / halfWidth / 2;

  const place = ([x, z]) => [
    left + (x + halfWidth) * scale,
    top + (z + halfDepth) * scale,
  ];

  context.drawImage(paintTurf(), left, top, width, width / planRatio);
  context.lineJoin = context.lineCap = "round";

  for (const [i, path] of paths.entries()) {
    const { fill } = scoreColour(scores[i]);
    context.beginPath();

    for (const point of path) context.lineTo(...place(point));
    // The pale edge keeps a green line clear of the grass.
    context.strokeStyle = "#fffef7";
    context.lineWidth = width / 72;
    context.stroke();
    context.strokeStyle = fill;
    context.lineWidth = width / 125;
    context.stroke();

    if (Math.hypot(path.at(-1)[0] - cup[0], path.at(-1)[1] - cup[1]) < 0.16)
      continue;
    context.beginPath();
    context.arc(...place(path.at(-1)), width / 75, 0, 7);
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = "#fffef7";
    context.lineWidth = width / 260;
    context.stroke();
  }

  const [x, y] = place(cup),
    size = width / 13;

  context.beginPath();
  context.ellipse(x, y, size * 0.13, size * 0.1, 0, 0, 7);
  context.fillStyle = "#173429";
  context.fill();
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x, y - size);
  context.strokeStyle = "#173429";
  context.lineWidth = width / 210;
  context.stroke();
  context.beginPath();
  context.moveTo(x, y - size);
  context.lineTo(x + size * 0.66, y - size * 0.76);
  context.lineTo(x, y - size * 0.5);
  context.fillStyle = "#e5402a";
  context.fill();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${width / 34}px "DM Sans Variable", sans-serif`;
  starts.forEach((start, i) => {
    const [startX, startY] = place(start);
    const { fill, ink } = scoreColour(scores[i]);
    context.beginPath();
    context.arc(startX, startY, width / 36, 0, 7);
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = "#fffef7";
    context.lineWidth = width / 260;
    context.stroke();
    context.fillStyle = ink;
    context.fillText(i + 1, startX, startY + width / 400);
  });
}

const token = (score) =>
  score === 100 ? "🕳️" : score >= 80 ? "🟩" : score >= 50 ? "🟨" : "🟥";

/** A quiet brag only. Nobody needs to announce the bottom half. */
const brag = (topPercent) =>
  topPercent && topPercent <= 50 ? ` · Top ${topPercent}%` : "";

export const shareText = (title, scores, topPercent) =>
  `⛳ Read the Green · ${title}\n${greenName}\n${scores.map(token).join(" ")}  ${total(scores)}/300${brag(topPercent)}\n${location.origin}`;

/** The picture shows the green but never the winning lines. */
export async function shareCard(title, scores, topPercent) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext("2d");
  context.fillStyle = "#f7f4ea";
  context.fillRect(0, 0, 1080, 1350);
  context.textAlign = "center";

  const write = (text, y, font, color = "#193e32") => {
    context.font = font;
    context.fillStyle = color;
    context.fillText(text, 540, y);
  };

  const serif = '"DM Serif Display", serif',
    sans = '"DM Sans Variable", sans-serif';

  write("Read the Green", 112, `italic 62px ${serif}`);
  write(title.toUpperCase(), 200, `700 30px ${sans}`, "#7b6236");
  write(greenName, 292, `92px ${serif}`);
  drawPlan(context, 110, 322, 860, scores);
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  write(String(total(scores)), 1062, `190px ${serif}`);
  write(`out of 300${brag(topPercent)}`, 1120, `600 36px ${sans}`, "#55695c");
  scores.forEach((score, i) => {
    const x = 540 + (i - 1) * 210;
    const { fill, ink } = scoreColour(score);
    context.beginPath();
    context.roundRect(x - 90, 1156, 180, 70, 35);
    context.fillStyle = fill;
    context.fill();
    context.font = `700 30px ${sans}`;
    context.fillStyle = ink;
    context.fillText(score === 100 ? "In the cup" : score, x, 1203, 156);
  });

  write(location.host, 1298, `700 34px ${sans}`);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
