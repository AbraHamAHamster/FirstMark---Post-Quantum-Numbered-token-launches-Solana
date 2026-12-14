import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
writeFileSync(
  ".env",
  readFileSync(".env.example", "utf8").replace(
    "REGISTRY_SEED=",
    "REGISTRY_SEED=" + randomBytes(32).toString("hex"),
  ),
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Created private .env with a new signing seed. Back it up securely and add your server credentials.",
);
