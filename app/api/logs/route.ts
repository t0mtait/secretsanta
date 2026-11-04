import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { appendLogEntries, AppLogEntry, hashTag, readAppLogs } from "@/lib/email-logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const logs = readAppLogs();
    return NextResponse.json({ logs, error: null });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { logs: [], error: `Could not read the activity log store: ${message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const pairings: Array<{ giverId: string; recipientId: string; sealedToken?: string }> =
      body.pairings;

    if (!Array.isArray(pairings) || pairings.length === 0) {
      return NextResponse.json({ error: "No pairings provided" }, { status: 400 });
    }

    const now = new Date().toISOString();
    const entries: AppLogEntry[] = pairings.map((p, idx) => ({
      id: `asgn_${crypto.randomBytes(4).toString("hex")}`,
      timestamp: now,
      type: "ASSIGNMENT_DRAW",
      recipientTag: hashTag("giver", `${p.giverId}:${idx}`),
      messageTag: p.sealedToken
        ? `aes_${p.sealedToken.slice(0, 12)}`
        : hashTag("target", `${p.recipientId}:${now}`),
      ok: true,
      statusCode: 200,
    }));

    const logged = appendLogEntries(entries);
    if (!logged) {
      return NextResponse.json(
        { error: "The assignment draw could not be written to the activity log store." },
        { status: 500 }
      );
    }
    return NextResponse.json({ ok: true, count: entries.length, logged: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
