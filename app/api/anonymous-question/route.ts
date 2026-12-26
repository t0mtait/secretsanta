import { NextResponse } from "next/server";
import { decryptQnaToken } from "@/lib/qna-token";
import { escapeHtml, sendMailerooEmail } from "@/lib/maileroo";
import { recordEmailLog } from "@/lib/email-logger";
import { ANONYMOUS_DISABLED_MESSAGE, anonymousEmailEnabled } from "@/lib/feature-flags";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  const payload = decryptQnaToken(token);
  if (!payload || payload.type !== "ask") {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 400 });
  }

  // Report the disabled state to the client so the UI can show the
  // notice without the participant having to submit into a wall.
  return NextResponse.json({
    ok: true,
    mode: "ask",
    recipientName: payload.recipientName,
    anonymousEmailEnabled: anonymousEmailEnabled(),
  });
}

export async function POST(req: Request) {
  // The feature flag is enforced HERE, on the server, not in the UI.
  // The client is a public page anyone can POST to directly, so a
  // client-side-only gate would stop the button while still sending the
  // email. Checked before the body is parsed so a disabled route costs
  // nothing and touches no provider.
  if (!anonymousEmailEnabled()) {
    return NextResponse.json(
      { error: ANONYMOUS_DISABLED_MESSAGE, anonymousEmailEnabled: false },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();

    const question = String(body.question || "").trim();
    if (!question) {
      return NextResponse.json({ error: "Please enter a question to send." }, { status: 400 });
    }
    if (question.length > 2000) {
      return NextResponse.json({ error: "Question must be under 2000 characters." }, { status: 400 });
    }

    let recipientName = "";
    let recipientEmail = "";

    if (body.askToken) {
      const decoded = decryptQnaToken(String(body.askToken));
      if (!decoded || decoded.type !== "ask") {
        return NextResponse.json({ error: "Invalid or expired Santa Q&A token." }, { status: 400 });
      }
      recipientName = decoded.recipientName;
      recipientEmail = decoded.recipientEmail;
    } else {
      recipientEmail = String(body.recipientEmail || "").trim();
    }

    if (!recipientEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recipientEmail)) {
      return NextResponse.json(
        { error: "Please provide a valid recipient email address." },
        { status: 400 }
      );
    }

    const greeting = recipientName ? `Hi ${recipientName}!` : "Hi there!";
    const htmlGreeting = recipientName
      ? `Hi <strong>${escapeHtml(recipientName)}</strong>,`
      : "Hi there,";

    const plainLines = [
      greeting,
      "",
      "Your Secret Santa has sent you the following anonymous question(s) to help with their shopping:",
      "",
      `"${question}"`,
      "",
      "IMPORTANT: Please add your answer(s) to the Secret Santa Google Sheet so your Secret Santa can see them (do not reply to this automated email)!",
      "",
      "Happy Holidays! 🎄",
    ];

    const html = `
      <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 560px; margin: 0 auto; background: #0f291e; color: #ffffff; padding: 32px; border-radius: 16px; border: 2px solid #d4af37;">
        <h2 style="margin-top: 0; color: #facc15;">🎅 A Question from Your Secret Santa!</h2>
        <p style="font-size: 16px; line-height: 1.6;">${htmlGreeting}</p>
        <p style="font-size: 15px; line-height: 1.6; color: #e2e8f0;">
          Your Secret Santa is shopping for you and sent you the following <strong>anonymous question(s)</strong>:
        </p>
        <div style="background: #7f1d1d; border: 1px solid #fca5a5; border-radius: 12px; padding: 18px; margin: 20px 0;">
          <div style="font-size: 17px; font-weight: 600; color: #fef08a; white-space: pre-wrap;">${escapeHtml(question)}</div>
        </div>
        <div style="background: rgba(250, 204, 21, 0.12); border: 1px solid #facc15; border-radius: 12px; padding: 16px; margin: 20px 0;">
          <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #fef08a; font-weight: 600;">
            📋 How to answer: Please add your answer(s) directly to the Secret Santa Google Sheet!
          </p>
          <p style="margin: 6px 0 0 0; font-size: 13px; color: #e2e8f0;">
            (This message was sent anonymously — your Secret Santa will check the Google Sheet for your updates.)
          </p>
        </div>
        <p style="font-size: 13px; color: #94a3b8; margin-top: 24px;">Sent anonymously via Foolproof-ish Secret Santa Manager 🎄</p>
      </div>
    `;

    // The send itself can throw (e.g. Maileroo is not configured on the
    // server). Catch it here so the failure is still written to the log and
    // the user gets a real reason instead of a generic 500.
    let res: Awaited<ReturnType<typeof sendMailerooEmail>>;
    try {
      res = await sendMailerooEmail({
        toAddress: recipientEmail,
        toName: recipientName || undefined,
        subject: "🎅 Your Secret Santa sent you an anonymous question!",
        plain: plainLines.join("\n"),
        html,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res = { ok: false, status: 0, body: null, error: message };
    }

    const logEntry = recordEmailLog({
      type: "ANON_QUESTION",
      recipientEmail,
      contentSample: question,
      ok: res.ok,
      statusCode: res.status,
      ...(res.error ? { error: res.error } : {}),
    });

    if (!res.ok) {
      const reason = res.error || "Failed to send anonymous question via Maileroo.";
      return NextResponse.json(
        {
          error: `Your anonymous question could not be sent: ${reason}`,
          details: res.body ?? null,
          logId: logEntry.id,
          logged: logEntry.persisted,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, logId: logEntry.id, logged: logEntry.persisted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `Your anonymous question could not be sent: ${message}` },
      { status: 500 }
    );
  }
}
