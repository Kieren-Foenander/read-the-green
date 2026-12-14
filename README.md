# Read the Green

A daily putting game for your phone. Everyone gets the same green and three putts. Read the slope, pick a line, and see how your round ranks.

**Play: https://readthegreengame.com**

## Play

Drag back from the ball to set power, and sideways to aim. Release to keep the setting, then press Putt. The dotted guide shows your starting direction, not the break. On a keyboard, the arrow keys adjust aim and power, Enter putts and Escape cancels.

Overview lets you study the terrain without changing your shot. During a putt, switch between the Chase, Side and Aerial cameras. Afterwards you can scrub, slow down or replay it from any of them.

Holing a putt scores 100. A miss scores by how close it finishes to the lip of the cup compared with the length of the putt, and finishing no closer than you started scores 0. The fringe costs up to three quarters of those points, the rough takes the rest, and a ball that runs off the course scores 0. Three putts make a round out of 300.

Your local date picks the daily green. Only your first daily round counts. Practice rounds never count. There is no account: an anonymous cookie keeps your streak and compares your round with everyone else's.

## Develop

You need [Bun](https://bun.com) 1.4.5 or later, plus Node.js 26 for the tests.

```sh
bun install
bun run dev
```

`dev` creates a local D1 database from `migrations/` and serves the game and its API together at the address it prints. No Cloudflare account is needed.

| Command             | What it does                                                                        |
| ------------------- | ----------------------------------------------------------------------------------- |
| `bun run check`     | Everything CI checks except the browser round                                       |
| `bun run lint`      | Oxlint with the anti-slop rules                                                     |
| `bun run typecheck` | TypeScript, including the types of every `.sql` file                                |
| `bun run test`      | Physics, scoring and API tests against a real local D1                              |
| `bun run terrain`   | Proves every daily and practice putt can be holed                                   |
| `bun run smoke`     | Plays a round in Chromium (set `CHROMIUM_PATH` if it is not at `/usr/bin/chromium`) |
| `bun run deploy`    | Deploys your own copy to Cloudflare                                                 |
| `bun run destroy`   | Deletes that copy                                                                   |

## Deploy

[Alchemy](https://alchemy.run) builds the site, migrates the database and deploys the Worker. `alchemy.run.ts` describes the Worker and its database. Every stage is a separate copy with its own address and scores.

| Stage         | Deployed by                                                     |
| ------------- | --------------------------------------------------------------- |
| `prod`        | Merging to `main`, once the checks pass                         |
| `pr-<number>` | Opening or updating a pull request. Closing it deletes the copy |
| `live_<you>`  | `bun run deploy` on your machine                                |

A bot comments each preview's address on its pull request. Pull requests from forks get the checks but no preview. Alchemy refuses to delete `prod`.

Cloudflare Web Analytics counts visits to the live site without cookies. It is switched on for the zone in the Cloudflare dashboard, which adds its script to the pages, so nothing here mentions it and previews are not counted.

GitHub Actions needs two repository secrets, `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. The token needs these account permissions: Workers Scripts Write, D1 Write, Secrets Store Write and Account Settings Write. It also needs Zone Read, Workers Routes Write and Dynamic URL Redirects Write on the zone of the live domain. To deploy from your machine, sign in once with `bun alchemy profile edit`.

Migrations only go forward. Add a new file rather than editing one that has been deployed.

## How it fits together

- **Game** (`main.js`, `scene.js`, `golf.js`): Three.js rendering and a deterministic putting simulation. `index.html` holds the markup.
- **Scoring** (`scoring.js`): turns where a missed putt finished into points. The browser and the Worker share it, so deploy them together when it changes.
- **Site** (`src/routes/`): a [TanStack Start](https://tanstack.com/start) app on Cloudflare Workers. It prerenders the game, the About page and `sitemap.xml`, and serves the API.
- **API** (`src/server/`): [Effect](https://effect.website) v4. The browser sends aim and power, never a score. The Worker replays the putts with the same simulation and stores the result.
- **Data** (`migrations/`, `src/server/sql/`): Cloudflare D1. [Reylo](https://reylo.dev) types each query from a schema file that `bun run db:types` builds from the migrations, so a query that does not match the schema fails the type check. Browsers are stored only as a hash of their cookie.
- **Greens** (`terrain/`): the daily calendar, practice pool and the solver that verifies them. See [terrain/README.md](terrain/README.md) for how to add more.
- **Lint rules** (`tools/oxlint/anti-slop/`): a vendored copy of Dillon Mulroy's [anti-slop](https://github.com/dmmulroy/anti-slop).

On iPhone, `touch.js` supplies the haptics. Safari cannot vibrate and only ticks when a finger really taps or crosses a native switch, so invisible switches sit under the buttons and, while you aim, the green.

## Credits

Putting sounds are CC0 recordings. See [assets/audio/README.md](assets/audio/README.md).
