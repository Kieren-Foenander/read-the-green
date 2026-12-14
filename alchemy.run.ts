import * as Cloudflare from "@alchemy.run/cloudflare";
import * as GitHub from "@alchemy.run/github";
import * as Alchemy from "alchemy";
import * as Output from "alchemy/Output";
import { Effect, Layer } from "effect";

// Everything the game runs on. Each stage is a separate copy with its own Worker and database:
//   prod     the live game
//   pr-<n>   a preview of one pull request, managed by .github/workflows/deploy.yml
//   others   yours to try things in

const database = (production: boolean) =>
  Cloudflare.D1.Database("Database", { migrations: "./migrations" }).pipe(
    // Alchemy refuses to delete or replace anything protected, so the live scores are safe.
    Alchemy.RemovalPolicy.protect(production),
  );

/** The type of `env` in the Worker. See src/env.d.ts. */
export type WorkerEnv = Cloudflare.InferEnv<{
  DB: ReturnType<typeof database>;
}>;

export default Alchemy.Stack(
  "ReadTheGreen",
  {
    providers: Layer.mergeAll(Cloudflare.providers(), GitHub.providers()),
    // Deployed stages share their state through the Cloudflare account. `alchemy dev` needs no account.
    state: Layer.unwrap(
      Alchemy.ALCHEMY_DEV.pipe(
        Effect.map((dev) =>
          dev
            ? Alchemy.localState()
            : Cloudflare.state({ workerName: "read-the-green-state-store" }),
        ),
        Effect.orDie,
      ),
    ),
  },
  Effect.gen(function* () {
    const production = (yield* Alchemy.Stage) === "prod";

    const site = yield* Cloudflare.Website.Vite("Website", {
      name: production ? "read-the-green" : undefined,
      // Streaks belong to one address, so the live game has only this one.
      domain: production
        ? {
            name: "readthegreengame.com",
            zoneId: "03e52d902d6ab6a43ba9a15b35e3a2ca",
            redirects: ["www.readthegreengame.com"],
          }
        : undefined,
      // The newest date the workerd inside `alchemy dev` accepts.
      compatibility: { date: "2026-11-24" },
      workersDev: { enabled: !production, previewsEnabled: false },
      observability: { enabled: true },
      assets: { runWorkerFirst: ["/api/*"] },
      env: { DB: database(production) },
    }).pipe(Alchemy.RemovalPolicy.protect(production));

    const github = yield* GitHub.GitHubEnv;

    if (github?.pr) {
      yield* GitHub.Comment("PreviewComment", {
        owner: github.owner,
        repository: github.repository,
        issueNumber: github.pr,
        body: Output.interpolate`**Preview:** ${site.url}\n\nIt has its own empty database. Closing this pull request removes both.`,
      });
    }

    return { url: site.url };
  }),
);
