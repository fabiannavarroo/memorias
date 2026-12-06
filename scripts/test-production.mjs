import { spawnSync } from "node:child_process";
const command = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(command, ["run", "test:e2e"], {
  stdio: "inherit",
  env: { ...process.env, MEMORIAS_E2E_PRODUCTION: "1" },
  shell: process.platform === "win32",
});
process.exitCode = result.status ?? 1;
