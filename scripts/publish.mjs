import { spawnSync } from "node:child_process";
import { config } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(rootDir, ".env") });

const token = process.env.AZURE_DEVOPS_EXT_PAT?.trim();
if (!token) {
  console.error(
    "AZURE_DEVOPS_EXT_PAT is missing. Copy .env.example to .env and set your PAT.",
  );
  process.exit(1);
}

const serviceUrl = process.env.AZURE_DEVOPS_SERVICE_URL?.trim();
if (!serviceUrl) {
  console.error(
    "AZURE_DEVOPS_SERVICE_URL is missing. Copy .env.example to .env and set your service URL.",
  );
  process.exit(1);
}

const args = [
  "extension",
  "publish",
  "--manifest-globs",
  "vss-extension.json",
  "--service-url",
  serviceUrl,
  "--auth-type",
  "pat",
  "--token",
  token,
];

const shareWith = process.env.AZURE_DEVOPS_SHARE_WITH?.trim();
if (shareWith) {
  for (const account of shareWith.split(/[\s,]+/).filter(Boolean)) {
    args.push("--share-with", account);
  }
}

if (process.env.AZURE_DEVOPS_SKIP_CERT_VALIDATION === "true") {
  args.push("--skip-cert-validation");
}

// On Windows, Node spawnSync cannot resolve `tfx` without shell (needs tfx.cmd).
const result = spawnSync("tfx", args, {
  stdio: "inherit",
  cwd: rootDir,
  shell: process.platform === "win32",
});

if (result.error) {
  console.error(`Failed to run tfx: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
