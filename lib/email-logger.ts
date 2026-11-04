import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getAppSecret } from "@/lib/secret";

export type AppLogType = "ANON_QUESTION" | "SANTA_ASSIGNMENT" | "ASSIGNMENT_DRAW";

export type AppLogEntry = {
  id: string;
  timestamp: string;
  type: AppLogType;
  recipientTag: string;
  messageTag: string;
  ok: boolean;
  statusCode: number;
  /** Short, non-sensitive description of what went wrong (only set on failures). */
  error?: string;
};

// Storage lives outside the app bundle so it survives rebuilds, image swaps
// and redeploys. APP_DATA_DIR is set in docker-compose.yml to the bind-mounted
// ./data directory on the host.
const LOG_DIR = process.env.APP_DATA_DIR || path.join(process.cwd(), "data");
const LOG_FILE = path.join(LOG_DIR, "email-logs.jsonl");
const LEGACY_LOG_FILE = path.join(LOG_DIR, "email-logs.json");

// How many entries the UI shows. The file itself keeps every entry ever
// written - this is only a display window.
const MAX_DISPLAY_ENTRIES = 500;

export function hashTag(prefix: string, value: string): string {
  // Deliberately keyed on MAILEROO_API_KEY first, and only then on the app
  // secret. Log tags are stored when an entry is written and compared
  // against later entries, so the key must not change mid-life for a
  // deployment that later adds SECRET_SANTA_TOKEN_SECRET.
  const secret = process.env.MAILEROO_API_KEY || getAppSecret();
  const digest = crypto
    .createHmac("sha256", secret)
    .update(value.trim().toLowerCase())
    .digest("hex")
    .slice(0, 12);
  return `${prefix}_${digest}`;
}

function parseEntryLine(line: string): AppLogEntry | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (
      parsed &&
      typeof parsed.id === "string" &&
      typeof parsed.timestamp === "string" &&
      typeof parsed.type === "string"
    ) {
      return parsed as AppLogEntry;
    }
  } catch {
    // A truncated line (interrupted write) must not wipe the whole log.
  }
  return null;
}

// One-time migration from the old single-JSON-array file to the append-only
// JSONL format. The legacy file is renamed, never deleted, so nothing is lost.
function migrateLegacyFile() {
  try {
    if (!fs.existsSync(LEGACY_LOG_FILE)) return;
    const raw = fs.readFileSync(LEGACY_LOG_FILE, "utf8");
    const parsed = JSON.parse(raw);
    const entries: AppLogEntry[] = Array.isArray(parsed) ? parsed : [];
    if (!fs.existsSync(LOG_FILE) && entries.length > 0) {
      fs.appendFileSync(
        LOG_FILE,
        entries.map((e) => JSON.stringify(e)).join("\n") + "\n",
        { encoding: "utf8" }
      );
    }
    fs.renameSync(LEGACY_LOG_FILE, `${LEGACY_LOG_FILE}.migrated`);
  } catch {
    // Leave the legacy file in place if it cannot be parsed; it is inert.
  }
}

export function readAppLogs(): AppLogEntry[] {
  migrateLegacyFile();
  if (!fs.existsSync(LOG_FILE)) return [];

  const raw = fs.readFileSync(LOG_FILE, "utf8");
  const entries: AppLogEntry[] = [];
  for (const line of raw.split("\n")) {
    const entry = parseEntryLine(line);
    if (entry) entries.push(entry);
  }

  // Newest first, matching the order entries were written in.
  entries.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0));
  return entries.slice(0, MAX_DISPLAY_ENTRIES);
}

// Append-only writes: each entry is appended as one line with O_APPEND and
// fsync'd to disk. Concurrent requests cannot clobber each other and a crash
// can only ever cost the last line, never the whole file.
// Returns false when the entry could not be persisted, so callers can tell
// the user their action was not recorded.
export function appendLogEntries(entries: AppLogEntry[]): boolean {
  if (!entries.length) return true;
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    migrateLegacyFile();

    const payload = entries.map((e) => JSON.stringify(e)).join("\n") + "\n";
    const fd = fs.openSync(LOG_FILE, "a");
    try {
      fs.writeSync(fd, payload, null, "utf8");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    return true;
  } catch (err) {
    console.error("Failed to persist app logs:", err);
    return false;
  }
}

export function recordEmailLog(params: {
  type: AppLogType;
  recipientEmail: string;
  contentSample: string;
  ok: boolean;
  statusCode: number;
  error?: string;
}): AppLogEntry & { persisted: boolean } {
  const entry: AppLogEntry = {
    id: `evt_${crypto.randomBytes(4).toString("hex")}`,
    timestamp: new Date().toISOString(),
    type: params.type,
    recipientTag: hashTag("rcpt", params.recipientEmail),
    messageTag: hashTag("pair", `${params.contentSample}:${Date.now()}`),
    ok: params.ok,
    statusCode: params.statusCode,
    ...(params.error ? { error: params.error } : {}),
  };

  const persisted = appendLogEntries([entry]);
  return { ...entry, persisted };
}
