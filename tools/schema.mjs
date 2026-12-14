// Builds the SQLite file Reylo reads the schema from, so `migrations/` stays the only source.
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";

const file = "reylo/schema.sqlite";
const draft = `${file}.${process.pid}`;

mkdirSync("reylo", { recursive: true });

rmSync(draft, { force: true });

const db = new DatabaseSync(draft);

for (const name of readdirSync("migrations").sort())
  db.exec(readFileSync(`migrations/${name}`, "utf8"));

db.close();

// Swapped in whole, so an open editor never reads half a schema.
renameSync(draft, file);
