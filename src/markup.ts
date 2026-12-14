import page from "../index.html?raw";

// index.html stays the single source for the game's markup. The game mounts itself from
// main.js, so its own script tag is dropped here.
export const markup = page
  .slice(page.indexOf("<body>") + "<body>".length, page.indexOf("</body>"))
  .replace(/<script\b[^>]*><\/script>/g, "")
  .trim();
