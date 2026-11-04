export type SendEmailParams = {
  toAddress: string;
  toName?: string;
  subject: string;
  plain: string;
  html: string;
};

function parseFromString(fromStr: string) {
  const m = /^(.*)\s*<([^>]+)>\s*$/.exec(fromStr);
  if (m) return { name: m[1].trim(), address: m[2].trim() };
  if (/^[^@\s]+@[^@\s]+$/.test(fromStr)) return { name: "", address: fromStr };
  return { name: "", address: "" };
}

export function getPublicBaseUrl(req: Request): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || (host?.includes("tomjt.com") ? "https" : "http");
  if (host) {
    return `${proto}://${host}`;
  }
  return "https://santa.tomjt.com";
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Build a safe mailto: href from an address the user typed. Strips control
// characters and whitespace so a crafted address cannot break out of the
// href attribute, and percent-encodes the address for the URL.
export function mailtoHref(address: string): string {
  // Drop whitespace and control characters so a crafted address cannot break
  // out of the href attribute.
  let cleaned = "";
  for (const ch of address) {
    const code = ch.codePointAt(0) ?? 0;
    if (code <= 0x20 || code === 0x7f) continue;
    cleaned += ch;
  }
  // RFC 6068: '@' is reserved in a mailto URI and must not be percent-encoded.
  return `mailto:${encodeURIComponent(cleaned).replace(/%40/g, "@")}`;
}

// Pull a human-readable failure reason out of a Maileroo error body. The
// exact shape varies between their error types, so try the known keys.
export function extractErrorMessage(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const obj = body as Record<string, unknown>;
  for (const key of ["message", "error", "detail", "reason", "description"]) {
    const value = obj[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  const nested = obj.errors;
  if (Array.isArray(nested) && nested.length > 0) {
    const first = nested[0];
    if (typeof first === "string") return first;
    if (first && typeof first === "object") {
      const msg = (first as Record<string, unknown>).message;
      if (typeof msg === "string" && msg.trim()) return msg.trim();
    }
  }
  return null;
}

export async function sendMailerooEmail(params: SendEmailParams) {
  const MAILEROO_API_KEY = process.env.MAILEROO_API_KEY;
  const MAILEROO_API_URL =
    process.env.MAILEROO_API_URL ||
    process.env.MAILEROO_URL ||
    "https://smtp.maileroo.com/api/v2/emails";
  const MAILEROO_FROM = process.env.MAILEROO_FROM;
  const MAILEROO_FROM_ADDRESS = process.env.MAILEROO_FROM_ADDRESS;
  const MAILEROO_FROM_NAME = process.env.MAILEROO_FROM_NAME;

  if (!MAILEROO_API_KEY || !MAILEROO_API_URL) {
    throw new Error("Maileroo not configured on server - set MAILEROO_API_KEY and MAILEROO_API_URL");
  }

  let fromAddress = MAILEROO_FROM_ADDRESS || "";
  let fromName = MAILEROO_FROM_NAME || "";
  if (!fromAddress) {
    const parsed = MAILEROO_FROM ? parseFromString(MAILEROO_FROM) : { name: "", address: "" };
    fromAddress = parsed.address || fromAddress;
    fromName = parsed.name || fromName || "Secret Santa";
  }
  if (!fromAddress) fromAddress = "automated@tomtait.dev";

  const fromObj: Record<string, string> = { address: fromAddress };
  if (fromName) fromObj.display_name = fromName;

  const toEntry: Record<string, string> = { address: params.toAddress };
  if (params.toName) {
    toEntry.display_name = params.toName;
    toEntry.name = params.toName;
  }

  const payload = {
    from: fromObj,
    to: [toEntry],
    subject: params.subject,
    plain: params.plain,
    text: params.plain,
    html: params.html,
    content: [
      { type: "text/plain", value: params.plain },
      { type: "text/html", value: params.html },
    ],
  };

  let res: Response;
  try {
    res = await fetch(MAILEROO_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${MAILEROO_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err: unknown) {
    // Network-level failure (DNS, TLS, timeout, connection refused). Surface it
    // as a failed send rather than letting it bubble up as an opaque 500.
    const message = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      status: 0,
      body: null,
      error: `Could not reach Maileroo (${message}).`,
    };
  }

  let parsed: unknown = null;
  try {
    parsed = await res.json();
  } catch {
    parsed = null;
  }

  const error = !res.ok
    ? extractErrorMessage(parsed) || `Maileroo responded with HTTP ${res.status}.`
    : undefined;

  return {
    ok: res.ok,
    status: res.status,
    body: parsed,
    ...(error ? { error } : {}),
  };
}
