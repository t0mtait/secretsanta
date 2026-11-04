import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// The application secret encrypts the one-way Q&A tokens and salts the log
// tag hashes. Resolution order (unchanged from the original implementation,
// so existing deployments keep working without invalidating live links):
//
//   1. SECRET_SANTA_TOKEN_SECRET  - explicit, recommended
//   2. MAILEROO_API_KEY           - what the original build used
//   3. a random secret persisted in the data directory
//
// The third tier exists so this repository never has to ship a hardcoded
// secret. It is generated once and then reused, so tokens stay valid across
// restarts. If the data directory is not writable we fall back to an
// ephemeral key, which means tokens would not survive a restart - a far
// better failure mode than publishing a constant that anyone could forge.
const DATA_DIR = process.env.APP_DATA_DIR || path.join(process.cwd(), "data");
const SECRET_FILE = path.join(DATA_DIR, ".app-secret");

function readPersistedSecret(): string {
  try {
    const existing = fs.readFileSync(SECRET_FILE, "utf8").trim();
    if (existing) return existing;
  } catch {
    // Not written yet, or unreadable - fall through and try to create it.
  }

  const generated = crypto.randomBytes(32).toString("base64url");
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    return generated;
  } catch {
    // Data directory not writable: use an ephemeral key. Tokens generated in
    // this mode will not survive a restart.
    return generated;
  }
}

let cached: string | null = null;

export function getAppSecret(): string {
  if (cached) return cached;
  const secret =
    process.env.SECRET_SANTA_TOKEN_SECRET ||
    process.env.MAILEROO_API_KEY ||
    readPersistedSecret();
  cached = secret;
  return secret;
}
