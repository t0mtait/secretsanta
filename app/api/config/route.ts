import { NextResponse } from "next/server";
import { anonymousEmailEnabled } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

/**
 * Public runtime configuration.
 *
 * The client needs to know whether anonymous Q&A is switched off so it
 * can disable the tab and explain why, instead of letting a participant
 * fill in a form that the server will reject.
 *
 * This is a runtime endpoint on purpose. A NEXT_PUBLIC_* variable is
 * inlined at BUILD time, so toggling the feature would require a full
 * image rebuild; reading it here means flipping the environment variable
 * and recreating the container is enough.
 */
export async function GET() {
  return NextResponse.json({ anonymousEmailEnabled: anonymousEmailEnabled() });
}
