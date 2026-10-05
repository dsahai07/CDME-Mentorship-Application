import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
if (!existsSync(".env"))
  writeFileSync(
    ".env",
    readFileSync(".env.example", "utf8").replace(
      "replace-with-a-random-secret-of-at-least-32-characters",
      randomBytes(32).toString("hex"),
    ),
  );
mkdirSync("prisma", { recursive: true });
if (!existsSync("prisma/dev.db")) writeFileSync("prisma/dev.db", "");
for (const args of [
  ["node_modules/prisma/build/index.js", "generate"],
  ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  ["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"],
])
  execFileSync(process.execPath, args, { stdio: "inherit" });
