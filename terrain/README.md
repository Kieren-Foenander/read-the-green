# The green calendar

One day is one green, one cup and three positions. Cedar Bend is the original round on 14 December 2026. The following 720 dates through 3 December 2028 use 36 hand-designed surfaces. Each block of 36 days visits every surface once with a new pin and three new starts. A separate catalogue contains 252 practice rounds.

The calendar uses the local civil date as an integer day since the Unix epoch. The client and Worker look up the same entry for that number. Future dates wrap through the approved daily pool if it has no new entries. No midnight task, database row or network request is required to select a green.

## Verify every round

Run `bun run terrain`. This calls the production simulation for both pools and fails on the first invalid layout. It checks duplicate pin positions, the starting camera's sight lines across the terrain, the playable boundary, slope at the cup and increasing putt length. The sight-line test samples terrain clearance and margins for planting. It does not render every decorative object.

The solver estimates power from distance and elevation, corrects lateral misses and checks five settings on the actual keyboard increments. Each putt must sink at a central setting, one aim step either side and one power step either side. Each successful path must stay on the putting surface and take under six simulated seconds. Every new round must include a verified line at least seven aim steps from straight. This checks for meaningful break on that line, without ruling out other successful lines. The release contains seeds, not saved solutions.

## Add another rotation

Before the daily pool wraps, run the following from the repository root.

```sh
node terrain/verify.mjs --extend
bun run terrain
bun run test
```

Review the appended 36 rows of [schedule.js](./schedule.js) and include them in the next deployment. Existing seeds, practice rounds and day numbers stay fixed. After a wrap, keep already replayed dates stable by versioning the new rotation with a future start date.

[greens.js](./greens.js) defines the surfaces and their analytic slopes. [layout.js](./layout.js) picks a pin and starts from a deterministic seed. [verify.mjs](./verify.mjs) selects and checks layouts offline. Keep published surface IDs, dimensions, random sequence and physics stable for earlier dates. The `--generate` command rebuilds the catalogue from scratch for development and can change prior rounds after generator edits.

## Scenery rotation

[environments.js](./environments.js) uses the date independently of the terrain seed. Each block of seven dates starting on launch day visits all seven settings once. The following block starts two places later, so consecutive dates always differ and each weekday visits all seven environments over seven weeks. Practice has a separate sequence starting at round one. [scenery.js](./scenery.js) builds the perimeter props, sky and palettes in the browser. These never participate in ball motion or scoring.
