import { NextResponse } from "next/server";
import { encryptQnaToken } from "@/lib/qna-token";
import { escapeHtml, getPublicBaseUrl, mailtoHref, sendMailerooEmail } from "@/lib/maileroo";
import { recordEmailLog } from "@/lib/email-logger";

type Participant = {
  id: string;
  name: string;
  email: string;
};

type Assignment = {
  giver: Participant;
  recipient: Participant;
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const assignments: Assignment[] = body.assignments;
    if (!assignments || !Array.isArray(assignments) || assignments.length === 0) {
      return NextResponse.json({ error: "no assignments" }, { status: 400 });
    }

    if (!process.env.MAILEROO_API_KEY) {
      return NextResponse.json(
        { error: "Maileroo not configured on server - set MAILEROO_API_KEY" },
        { status: 500 }
      );
    }

    const baseUrl = getPublicBaseUrl(req);
    const results: Array<{
      to: string;
      ok: boolean;
      status: number;
      error?: string;
      logged: boolean;
      body?: unknown;
    }> = [];
    let success = 0;

    for (const a of assignments) {
      const askToken = encryptQnaToken({
        type: "ask",
        giverName: a.giver.name,
        giverEmail: a.giver.email,
        recipientName: a.recipient.name,
        recipientEmail: a.recipient.email,
      });
      const askUrl = `${baseUrl}/?ask=${encodeURIComponent(askToken)}`;

      const bodyText = [
        `Ho ho ho ${a.giver.name}!`,
        "",
        `You have been assigned as the Secret Santa for ${a.recipient.name} (${a.recipient.email}).`,
        "",
        `Want to ask ${a.recipient.name} a question anonymously (e.g. "What candy do you like?" or "Do you drink coffee?")?`,
        `Use your private anonymous Q&A link here:`,
        askUrl,
        "",
        "Happy holiday gifting!",
      ].join("\n");

      const htmlBody = `
        <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 560px; margin: 0 auto; background: #0f291e; color: #ffffff; padding: 32px; border-radius: 16px; border: 2px solid #d4af37;">
          <h2 style="margin-top: 0; color: #facc15;">🎅 Secret Santa Assignment</h2>
          <p style="font-size: 16px; line-height: 1.6;">Hi <strong>${escapeHtml(a.giver.name)}</strong>,</p>
          <p style="font-size: 16px; line-height: 1.6;">
            You have been assigned to shop for:
          </p>
          <div style="background: #7f1d1d; border: 1px solid #fca5a5; border-radius: 12px; padding: 16px; margin: 20px 0;">
            <div style="font-size: 20px; font-weight: bold; color: #fef08a;">🎁 ${escapeHtml(a.recipient.name)}</div>
            <!--
              The email address must be an explicit anchor with an inline color.
              Mail clients auto-linkify bare addresses and stamp their own blue
              link color on them, which is unreadable on this dark red panel.
              Supplying our own <a> stops the auto-linker and the inline color
              wins over the client's stylesheet.
            -->
            <div style="font-size: 14px; margin-top: 4px;">
              <a href="${mailtoHref(a.recipient.email)}" style="color: #fecaca; text-decoration: none; font-weight: 600;">${escapeHtml(a.recipient.email)}</a>
            </div>
          </div>
          <p style="font-size: 15px; line-height: 1.6; color: #e2e8f0;">
            Need gift hints? You can send <strong>${escapeHtml(a.recipient.name)}</strong> an <strong>anonymous question</strong> (like <em>"What candy do you like?"</em> or <em>"Do you drink coffee?"</em>) without revealing your identity:
          </p>
          <div style="margin: 24px 0;">
            <a href="${askUrl}" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 22px; border-radius: 9999px; border: 1px solid #86efac;">
              💌 Ask ${escapeHtml(a.recipient.name)} an Anonymous Question
            </a>
          </div>
          <p style="font-size: 13px; color: #94a3b8; margin-top: 24px;">Happy gifting! 🎄</p>
        </div>
      `;

      // One bad address must not abort the whole batch: catch per recipient so
      // the remaining Santas still get their emails.
      let res: Awaited<ReturnType<typeof sendMailerooEmail>>;
      try {
        res = await sendMailerooEmail({
          toAddress: a.giver.email,
          toName: a.giver.name,
          subject: "🎅 Your Secret Santa Assignment!",
          plain: bodyText,
          html: htmlBody,
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        res = { ok: false, status: 0, body: null, error: message };
      }

      const logEntry = recordEmailLog({
        type: "SANTA_ASSIGNMENT",
        recipientEmail: a.giver.email,
        contentSample: a.recipient.id,
        ok: res.ok,
        statusCode: res.status,
        ...(res.error ? { error: res.error } : {}),
      });

      results.push({
        to: a.giver.email,
        ok: res.ok,
        status: res.status,
        ...(res.error ? { error: res.error } : {}),
        logged: logEntry.persisted,
        body: res.body,
      });
      if (res.ok) success++;
    }

    const failed = results.filter((r) => !r.ok);
    const allLogged = results.every((r) => r.logged);
    return NextResponse.json(
      {
        success,
        total: assignments.length,
        failed: failed.map((f) => ({ to: f.to, status: f.status, error: f.error })),
        logged: allLogged,
        results,
      },
      // Partial success is still a 200 with a failure list; a total failure is
      // a 502 so the client renders it as an error rather than a success.
      { status: success === 0 && failed.length > 0 ? 502 : 200 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
