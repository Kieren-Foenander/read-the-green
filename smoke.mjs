import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

// Set BASE_URL to play a site that is already running.
let server;
let base = process.env.BASE_URL;

if (!base) {
  // Its own stage, so it runs beside `bun run dev`.
  server = spawn("alchemy", ["dev", "--stage", "smoke", "--no-input"], {
    stdio: ["ignore", "pipe", "inherit"],
  });

  let log = "";

  for await (const chunk of server.stdout.iterator({
    destroyOnReturn: false,
  })) {
    log += chunk;
    base = log.match(/ready at (http:\S+)/)?.[1];

    if (base || log.includes("apply failed")) break;
  }

  // Keep reading, or a full pipe would stall the server.
  server.stdout.resume();

  if (!base) {
    server.kill();
    throw new Error(`The site did not start.\n${log}`);
  }
}

const storageKey = "read-the-green:2";
let browser;

try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--enable-unsafe-swiftshader"],
  });

  const context = await browser.newContext({
    hasTouch: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });

  // Record vibrations and keep the share panel out of the way.
  await context.addInitScript(() => {
    window.buzzes = [];
    Object.defineProperty(Navigator.prototype, "vibrate", {
      configurable: true,
      value: (pattern) => window.buzzes.push(pattern) > 0,
    });
    Object.defineProperty(Navigator.prototype, "share", {
      configurable: true,
      value: (data) => {
        window.shared = data;

        return Promise.resolve();
      },
    });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  const text = (selector) => page.locator(selector).textContent();
  const power = () => page.locator("#meter").getAttribute("aria-valuenow");

  const saved = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);

  const open = async () => {
    await page.waitForSelector("#course:not(.swapping)", { timeout: 60000 });
  };

  const closeSheet = async () => {
    await page.click("#close");
    await page.waitForSelector("dialog", { state: "hidden" });
  };

  const aim = async () => {
    await page.mouse.move(200, 300);
    await page.mouse.down();
    await page.mouse.move(235, 430, { steps: 10 });
    await page.mouse.up();
    assert.equal(await power(), "65");
  };

  const result = page.locator("#panel .result + button");

  const putt = async () => {
    await page.click("#putt");
    await result.waitFor({ timeout: 30000 });
    // The score counts up to its final value.
    await page.waitForTimeout(800);
  };

  await page.goto(base);
  await open();
  await page.setViewportSize({ width: 390, height: 844 });

  // Help, settings and their saved state
  await page.click("#help");
  assert.match(await text("article"), /One green, three putts/);
  await page.click("#got");
  await page.click("#slope");
  assert.equal((await saved()).settings.grid, false);
  await page.click("#slope");
  await page.click("#settings");
  await page.click("#set-sound");
  await page.click("#set-haptics");
  assert.equal((await saved()).settings.sound, false);
  assert.equal((await saved()).settings.haptics, false);
  await page.click("#set-haptics");
  await page.click("#set-sound");
  await page.click("#set-motion");
  assert.ok(
    await page.evaluate(() => document.documentElement.matches(".still")),
  );
  await page.click("#set-motion");
  await closeSheet();

  assert.ok(await page.isVisible("#coach"));

  for (let i = 0; i < 3; i++) {
    assert.equal(await text("#number"), `${i + 1} / 3`);
    const meter = await page.locator("#meter").boundingBox();
    const view = await page.locator("canvas").first().boundingBox();
    assert.ok(
      meter.height > meter.width &&
        meter.x > view.x + view.width / 2 &&
        meter.y + meter.height < view.y + view.height,
    );
    await page.evaluate(() => (window.buzzes.length = 0));
    await aim();
    assert.ok((await page.evaluate(() => window.buzzes.length)) >= 5);
    assert.equal(await page.isVisible("#coach"), false);
    await page.click("#view");

    if (i === 0) {
      const session = await page.context().newCDPSession(page);

      const touch = (type, points) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: points.map(([x, y], id) => ({ x, y, id })),
        });

      const before = await page.locator("canvas").first().screenshot();
      await touch("touchStart", [[120, 350]]);
      await touch("touchMove", [[120, 370]]);
      await touch("touchStart", [
        [120, 370],
        [220, 400],
      ]);
      await touch("touchMove", [
        [80, 330],
        [300, 440],
      ]);
      await touch("touchEnd", []);
      assert.equal(await power(), "65");
      assert.ok(
        !before.equals(await page.locator("canvas").first().screenshot()),
      );
      await session.detach();
    }

    await page.click("#plus");
    await page.click("#minus");

    await page.mouse.move(150, 400);
    await page.mouse.down();
    await page.mouse.move(120, 400);
    await page.mouse.wheel(0, -100);
    await page.mouse.up();
    // Overview is for inspection only.
    assert.equal(await page.isVisible("#look"), false);
    assert.equal(await page.isVisible("#putt"), false);
    assert.equal(await page.isVisible("#meter"), false);
    await page.locator("canvas").first().focus();

    for (const key of ["ArrowUp", "ArrowLeft", "Escape", "Enter"])
      await page.keyboard.press(key);
    await page.click("#return");
    assert.equal(await power(), "65");
    assert.equal(await page.isVisible("#plus"), false);

    if (i === 0) {
      const { x, y, width, height } = await page
        .locator("canvas")
        .first()
        .boundingBox();

      const image = () =>
        page.screenshot({
          clip: {
            x: x + 60,
            y: y + 80,
            width: width - 120,
            height: height - 160,
          },
        });

      const before = await image();
      await page.mouse.move(190, 390);
      await page.mouse.down({ button: "right" });
      await page.mouse.move(190, 470);
      await page.mouse.wheel(0, 100);
      await page.keyboard.press("+");
      assert.ok(before.equals(await image()));
      await page.mouse.move(220, 470);
      await page.mouse.up({ button: "right" });
      assert.ok(!before.equals(await image()));
    }

    await page.click("#home");
    await putt();
    assert.equal(await page.isVisible("#meter"), false);
    const score = await text("#panel");
    const camera = page.locator("#angles button").nth((i + 1) % 3);
    await camera.click();
    await page.click("#replay");
    await page.click("#speed");
    await page.locator("#timeline").evaluate((el) => {
      el.value = 500;
      el.dispatchEvent(new Event("input"));
    });
    await page.click("#replay");
    await page.waitForSelector('[aria-label="Replay shot"]', {
      timeout: 30000,
    });
    assert.equal(await text("#panel"), score);
    await page.click("#speed");

    if (i === 0) {
      // Reloading can't take a putt back.
      await page.reload();
      await open();
      assert.equal(await text("#number"), "2 / 3");
      continue;
    }

    await result.click();
  }

  // Scorecard, ranking and sharing
  const day = Object.keys((await saved()).days)[0];
  await page.waitForSelector("#rank p:not(.waiting)");
  assert.equal(await page.locator(".card [data-putt]").count(), 3);
  await page.click("#share");
  const { text: message } = await page.evaluate(() => window.shared);
  assert.match(message, /Read the Green · Daily #\d{3}\n[^]*\d+\/300/);

  if (process.env.BASE_URL || (await saved()).days[day].saved) {
    const response = await context.request.get(
      new URL(`/api/stats?day=${day}`, base).href,
    );

    const standing = await response.json();
    assert.deepEqual(standing.scores, (await saved()).days[day].scores);
    assert.equal(standing.streak, 1);
  }

  await page.click("[data-putt='0']");
  await page.waitForSelector("dialog", { state: "hidden" });
  assert.ok(await page.isVisible("#playback"));
  await page.click("#stats");
  assert.match(await text("article"), /Day streak/);
  await closeSheet();

  // The daily round stays finished. Its green can be played again as practice.
  const total = (await text("#panel strong")).trim();
  await page.reload();
  await open();
  assert.equal((await text("#panel strong")).trim(), total);
  await page.click("#panel .primary");
  await page.click("#again");
  await open();
  assert.equal(await text("#number"), "1 / 3");
  assert.equal(
    await page.locator("#practice-tab").getAttribute("aria-selected"),
    "true",
  );

  // Practice moves through its own greens and never touches the daily round.
  const daily = JSON.stringify((await saved()).days[day].scores);
  const names = new Set();

  for (let green = 0; green < 4; green++) {
    await page.click("#new-green");
    await open();
    names.add(await text("h1"));
    assert.match(await text("#title"), /^Green \d+$/);
  }

  assert.ok(names.size > 1);

  for (let i = 0; i < 3; i++) {
    await aim();
    await putt();
    await result.click();
  }

  assert.equal((await saved()).practice.rounds, 1);
  assert.equal(JSON.stringify((await saved()).days[day].scores), daily);
  await page.click("#next-green");
  await open();
  assert.equal(await text("#number"), "1 / 3");

  // Tabs work from the keyboard.
  await page.locator("#practice-tab").focus();
  await page.keyboard.press("ArrowLeft");
  await open();
  assert.equal((await text("#panel strong")).trim(), total);

  // Nothing spills sideways on common screens.
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);

    const spills = await page.evaluate(() =>
      [...document.querySelectorAll("#app button, #panel, #heading, h1")]
        .map((element) => [element.id, element.getBoundingClientRect()])
        .flatMap(([id, box]) =>
          box.width &&
          (box.left < -1 ||
            box.right > innerWidth + 1 ||
            box.bottom > innerHeight + 1)
            ? [id]
            : [],
        ),
    );

    assert.deepEqual(spills, [], `${width}×${height}`);
  }

  // The About page scrolls, fits a phone and leads back to the game.
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(new URL("/about", base).href);
  assert.equal(new URL(page.url()).pathname, "/about");
  assert.ok(
    await page
      .locator(".page")
      .evaluate(
        (element) =>
          element.scrollHeight > element.clientHeight &&
          element.scrollWidth <= element.clientWidth,
      ),
  );
  await page.locator(".play").last().click();
  await open();

  assert.deepEqual(errors, []);
  console.log("Smoke test passed");
} finally {
  await browser?.close();
  server?.kill();
}
