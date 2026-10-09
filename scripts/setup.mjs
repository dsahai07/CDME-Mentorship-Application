import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
if (!existsSync(".env"))
  writeFileSync(
    ".env",
    `DATABASE_URL="postgresql://cdme:cdme_local@localhost:5432/cdme"\nAUTH_SECRET="${randomBytes(32).toString("hex")}"\nAUTH_DEV_LOGIN=true\nAUTH_TRUST_HOST=true\nDIRECTORY_SYNC_MODE=off\nAPP_URL=http://localhost:3000\nCRON_SECRET="${randomBytes(24).toString("hex")}"\n`,
  );
const run = (args) =>
  execFileSync(process.execPath, args, { stdio: "inherit" });
run(["node_modules/prisma/build/index.js", "generate"]);
if (!process.argv.includes("--local"))
  run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
run(["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"]);
