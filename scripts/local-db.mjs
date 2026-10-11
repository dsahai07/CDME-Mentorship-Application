import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { homedir } from "node:os";
if (existsSync(".env")) process.loadEnvFile();
const databaseDir = process.env.LOCAL_DATABASE_DIR || resolve(process.env.LOCALAPPDATA || resolve(homedir(), ".local/share"), "CDME-Mentorship/postgres-v1");
await mkdir(databaseDir, { recursive: true });
const database = new EmbeddedPostgres({
  databaseDir,
  user: "postgres",
  password: "postgres",
  port: 5435,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
  onLog: () => {},
  onError: (message) => {
    if (String(message).includes("FATAL")) console.error(message);
  },
});
if (!existsSync(resolve(databaseDir, "PG_VERSION")))
  await database.initialise();
await database.start();
const client = database.getPgClient();
await client.connect();
if (
  !(await client.query("SELECT 1 FROM pg_database WHERE datname = 'cdme'")).rows
    .length
)
  await database.createDatabase("cdme");
await client.end();
console.log(`PostgreSQL ready at 127.0.0.1:5435. Data: ${databaseDir}. Keep this terminal open.`);
process.on("SIGINT", async () => {
  await database.stop();
  process.exit(0);
});
process.on("SIGTERM", async () => {
  await database.stop();
  process.exit(0);
});
