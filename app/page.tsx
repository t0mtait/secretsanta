"use client";

import React, { useEffect, useState } from "react";

type Participant = {
  id: string;
  name: string;
  email: string;
};

type Assignment = {
  giver: Participant;
  recipient: Participant;
};

type AppLogEntry = {
  id: string;
  timestamp: string;
  type: "ANON_QUESTION" | "SANTA_ASSIGNMENT" | "ASSIGNMENT_DRAW";
  recipientTag: string;
  messageTag: string;
  ok: boolean;
  statusCode: number;
  error?: string;
};

const SNOWFLAKES = Array.from({ length: 44 }, (_, i) => ({
  id: i,
  left: `${((i * 37) % 100) + ((i % 3) * 0.3)}%`,
  size: 10 + (i % 5) * 4,
  duration: `${9 + (i % 8) * 1.8}s`,
  delay: `-${(i * 1.3) % 15}s`,
  opacity: 0.25 + ((i % 5) * 0.14),
  drift: `${(i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 10)}px`,
  glyph: i % 3 === 0 ? "❅" : i % 3 === 1 ? "❆" : "•",
}));

const STRING_LIGHTS = Array.from({ length: 22 }, (_, i) => {
  const colors = ["#ef4444", "#facc15", "#22c55e", "#38bdf8", "#f97316"];
  return {
    id: i,
    color: colors[i % colors.length],
    delay: `${(i % 5) * 0.45}s`,
  };
});

const QUESTION_PROMPTS = [
  "📋 Can you please stop slacking on the Google Sheet?",
  "🍬 What candy or sweet treats do you like?",
  "☕ Do you drink coffee or tea, and how do you like it?",
  "🎨 What are your favorite colors or cozy items?",
  "📚 What hobbies, games, or books are you into lately?",
  "🚫 Any allergies, dislikes, or things you already have?",
];

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

// Servers can return HTML (proxy errors, 500 pages) instead of JSON. Parse
// defensively so the UI can report what actually happened rather than
// throwing inside the catch block.
async function safeJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    try {
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  } catch {
    return null;
  }
}

function statusText(res: Response): string {
  return `${res.status} ${res.statusText || ""}`.trim();
}

function shuffle<T>(arr: T[]) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function assignSecretSantas(participants: Participant[]): Assignment[] {
  const n = participants.length;
  if (n < 2) return [];

  for (let attempt = 0; attempt < 1000; attempt++) {
    const recipients = shuffle(participants);
    let ok = true;
    for (let i = 0; i < n; i++) {
      if (participants[i].id === recipients[i].id) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return participants.map((p, i) => ({ giver: p, recipient: recipients[i] }));
    }
  }

  return participants.map((p, i) => ({ giver: p, recipient: participants[(i + 1) % n] }));
}

function SantaIllustration() {
  return (
    <svg viewBox="0 0 96 96" className="h-16 w-16 shrink-0 drop-shadow-lg float-slow" fill="none">
      {/* Glow */}
      <circle cx="48" cy="52" r="36" fill="#facc15" fillOpacity="0.14" />
      {/* Face */}
      <circle cx="48" cy="52" r="20" fill="#fed7aa" />
      {/* Rosy Cheeks */}
      <circle cx="37" cy="54" r="3.5" fill="#fb7185" fillOpacity="0.6" />
      <circle cx="59" cy="54" r="3.5" fill="#fb7185" fillOpacity="0.6" />
      {/* Eyes */}
      <circle cx="41" cy="48" r="2.2" fill="#1e293b" />
      <circle cx="55" cy="48" r="2.2" fill="#1e293b" />
      <circle cx="40.3" cy="47.3" r="0.7" fill="#ffffff" />
      <circle cx="54.3" cy="47.3" r="0.7" fill="#ffffff" />
      {/* Fluffy Beard */}
      <path
        d="M26 53C24 66 34 80 48 82C62 80 72 66 70 53C65 56 58 58 48 58C38 58 31 56 26 53Z"
        fill="#ffffff"
      />
      <circle cx="34" cy="64" r="9" fill="#ffffff" />
      <circle cx="62" cy="64" r="9" fill="#ffffff" />
      <circle cx="48" cy="70" r="11" fill="#ffffff" />
      {/* Mustache */}
      <path
        d="M48 56C43 53 36 54 32 58C37 60 44 60 48 57C52 60 59 60 64 58C60 54 53 53 48 56Z"
        fill="#f1f5f9"
      />
      {/* Red Nose */}
      <circle cx="48" cy="53" r="3.8" fill="#ef4444" />
      {/* Santa Hat */}
      <path d="M25 38C28 18 46 10 68 18C62 24 64 31 68 38H25Z" fill="#dc2626" />
      <rect x="22" y="34" width="52" height="10" rx="5" fill="#ffffff" />
      <circle cx="71" cy="19" r="6.5" fill="#ffffff" />
    </svg>
  );
}

function ChristmasTreeIllustration() {
  return (
    <svg viewBox="0 0 80 88" className="h-14 w-14 shrink-0 drop-shadow-md" fill="none">
      {/* Trunk */}
      <rect x="34" y="70" width="12" height="12" rx="2" fill="#78350f" />
      {/* Pine Layers */}
      <path d="M40 14L18 42H62L40 14Z" fill="#15803d" />
      <path d="M40 28L13 56H67L40 28Z" fill="#166534" />
      <path d="M40 42L8 72H72L40 42Z" fill="#14532d" />
      {/* Garland */}
      <path
        d="M25 38C33 42 45 42 54 37M20 53C33 58 48 58 60 52M15 67C31 73 49 73 65 66"
        stroke="#facc15"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="3 3"
      />
      {/* Ornaments */}
      <circle cx="33" cy="35" r="3" fill="#ef4444" />
      <circle cx="48" cy="48" r="3.2" fill="#38bdf8" />
      <circle cx="28" cy="51" r="3" fill="#facc15" />
      <circle cx="54" cy="63" r="3.5" fill="#ef4444" />
      <circle cx="25" cy="64" r="3.2" fill="#f472b6" />
      <circle cx="41" cy="61" r="3" fill="#facc15" />
      {/* Top Star */}
      <path
        d="M40 3L42.9 9.2L49.7 10L44.6 14.6L46 21.3L40 17.9L34 21.3L35.4 14.6L30.3 10L37.1 9.2L40 3Z"
        fill="#facc15"
      />
    </svg>
  );
}

function GiftBoxIllustration() {
  return (
    <svg viewBox="0 0 72 72" className="h-12 w-12 shrink-0 drop-shadow-md" fill="none">
      {/* Ribbon Bow */}
      <path
        d="M36 18C29 10 20 12 22 19C24 23 31 22 36 22C41 22 48 23 50 19C52 12 43 10 36 18Z"
        stroke="#facc15"
        strokeWidth="4"
        fill="#fef08a"
        fillOpacity="0.25"
      />
      {/* Box Lid */}
      <rect x="12" y="21" width="48" height="11" rx="3" fill="#dc2626" stroke="#fca5a5" strokeWidth="1" />
      {/* Box Body */}
      <rect x="15" y="32" width="42" height="30" rx="4" fill="#b91c1c" stroke="#f87171" strokeWidth="1" />
      {/* Vertical & Horizontal Gold Ribbon */}
      <rect x="32" y="21" width="8" height="41" fill="#facc15" />
      <rect x="15" y="43" width="42" height="7" fill="#facc15" />
    </svg>
  );
}

function ChristmasCountdown() {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);

  useEffect(() => {
    function computeTimeLeft() {
      const now = new Date();
      let christmas = new Date(now.getFullYear(), 11, 25, 0, 0, 0, 0);
      if (now.getTime() >= christmas.getTime()) {
        christmas = new Date(now.getFullYear() + 1, 11, 25, 0, 0, 0, 0);
      }
      const diffMs = Math.max(0, christmas.getTime() - now.getTime());
      const totalSeconds = Math.floor(diffMs / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      setTimeLeft({ days, hours, minutes, seconds });
    }

    computeTimeLeft();
    const interval = setInterval(computeTimeLeft, 1000);
    return () => clearInterval(interval);
  }, []);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="flex flex-col items-center rounded-xl border border-amber-300/40 bg-emerald-950/80 px-3.5 py-2 shadow-inner">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
        ⏳ Countdown to Christmas
      </span>
      {timeLeft ? (
        <div className="mt-1 flex items-center gap-1.5 font-mono text-xs font-bold text-white sm:text-sm">
          <div className="flex flex-col items-center rounded bg-red-900/80 px-1.5 py-0.5 border border-white/15">
            <span className="text-amber-200">{timeLeft.days}</span>
            <span className="text-[9px] font-sans font-normal text-red-200/80">days</span>
          </div>
          <span className="text-amber-300">:</span>
          <div className="flex flex-col items-center rounded bg-red-900/80 px-1.5 py-0.5 border border-white/15">
            <span className="text-amber-200">{pad(timeLeft.hours)}</span>
            <span className="text-[9px] font-sans font-normal text-red-200/80">hrs</span>
          </div>
          <span className="text-amber-300">:</span>
          <div className="flex flex-col items-center rounded bg-red-900/80 px-1.5 py-0.5 border border-white/15">
            <span className="text-amber-200">{pad(timeLeft.minutes)}</span>
            <span className="text-[9px] font-sans font-normal text-red-200/80">min</span>
          </div>
          <span className="text-amber-300">:</span>
          <div className="flex flex-col items-center rounded bg-red-900/80 px-1.5 py-0.5 border border-white/15">
            <span className="text-amber-200">{pad(timeLeft.seconds)}</span>
            <span className="text-[9px] font-sans font-normal text-red-200/80">sec</span>
          </div>
        </div>
      ) : (
        <div className="mt-1 font-mono text-xs text-amber-200">Loading...</div>
      )}
    </div>
  );
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<"organize" | "qna" | "logs">("organize");

  // Organizer state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [assignments, setAssignments] = useState<Assignment[] | null>(null);
  const [encryptedTokens, setEncryptedTokens] = useState<string[] | null>(null);
  const [verification, setVerification] = useState<{
    derangement: boolean;
    bijection: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Draw/verification failures live next to the Draw button, which now sits
  // below the participants list rather than inside the add-participant form.
  const [drawError, setDrawError] = useState<string | null>(null);
  // Token sealing failures belong with the assignments panel they affect.
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [sendStatus, setSendStatus] = useState<{
    ok: boolean;
    message: string;
    failures?: string[];
  } | null>(null);
  const [isSendingEmails, setIsSendingEmails] = useState(false);

  // Anonymous Q&A state
  const [askToken, setAskToken] = useState<string | null>(null);
  const [tokenRecipientName, setTokenRecipientName] = useState<string | null>(null);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [qnaStatus, setQnaStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [isSubmittingQna, setIsSubmittingQna] = useState(false);
  // Whether anonymous Q&A email sending is switched on, read from the
  // server at runtime. `null` means "not known yet" -- the UI waits for
  // the answer rather than briefly offering a form that will be refused.
  const [anonEnabled, setAnonEnabled] = useState<boolean | null>(null);

  // App Logs state
  const [appLogs, setAppLogs] = useState<AppLogEntry[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);

  async function fetchLogs() {
    setIsLoadingLogs(true);
    setLogsError(null);
    try {
      const res = await fetch("/api/logs");
      const data = await safeJson(res);
      if (Array.isArray(data?.logs)) {
        setAppLogs(data.logs as AppLogEntry[]);
        if (typeof data?.error === "string" && data.error) {
          setLogsError(data.error);
        }
      } else {
        setAppLogs([]);
        setLogsError(
          typeof data?.error === "string" && data.error
            ? data.error
            : res.ok
              ? "The log store returned an unexpected response."
              : `Could not load logs (server responded ${statusText(res)}).`
        );
      }
    } catch (e) {
      console.error("Failed to fetch logs:", e);
      setAppLogs([]);
      setLogsError("Could not load logs — the server could not be reached.");
    } finally {
      setIsLoadingLogs(false);
    }
  }

  useEffect(() => {
    if (activeTab === "logs") {
      fetchLogs();
    }
  }, [activeTab]);

  // Read the runtime feature flags once on mount. Until this resolves,
  // `anonEnabled` is null and the Q&A surface stays inert.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/config")
      .then(async (r) => ({ ok: r.ok, data: await safeJson(r) }))
      .then(({ ok, data }) => {
        if (cancelled) return;
        setAnonEnabled(ok && typeof data?.anonymousEmailEnabled === "boolean" ? data.anonymousEmailEnabled : false);
      })
      .catch(() => {
        // If the config cannot be read, treat the feature as off. A
        // participant getting an explanatory notice beats getting a form
        // that fails on submit.
        if (!cancelled) setAnonEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Inspect URL query params (?ask=...) on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const askParam = params.get("ask");

    if (!askParam) return;

    setActiveTab("qna");
    fetch(`/api/anonymous-question?token=${encodeURIComponent(askParam)}`)
      .then(async (r) => ({ ok: r.ok, status: r.status, data: await safeJson(r) }))
      .then(({ ok, status, data }) => {
        if (!ok || !data?.ok) {
          setQnaStatus({
            ok: false,
            message:
              typeof data?.error === "string" && data.error
                ? data.error
                : `This Secret Santa link is invalid or expired (server responded ${status}).`,
          });
          return;
        }
        setAskToken(askParam);
        setTokenRecipientName(typeof data.recipientName === "string" ? data.recipientName : null);
        // The server is the authority on whether the feature is on. If it
        // says the feature is off, say so here rather than letting the
        // participant fill in a form that will be refused.
        if (data.anonymousEmailEnabled === false) {
          setQnaStatus({ ok: false, message: ANONYMOUS_DISABLED_MESSAGE });
        }
      })
      .catch(() => {
        setQnaStatus({
          ok: false,
          message:
            "Could not verify your Secret Santa link — the server could not be reached. Check your connection and try again.",
        });
      });
  }, []);

  function addParticipant(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    const n = name.trim();
    const em = email.trim();
    if (!n || !em) {
      setError("Please provide both a name and an email address.");
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (participants.some((p) => p.email.toLowerCase() === em.toLowerCase())) {
      setError("A participant with that email is already on the list.");
      return;
    }
    const p: Participant = { id: uid(), name: n, email: em };
    setParticipants((prev) => [...prev, p]);
    setName("");
    setEmail("");
    setAssignments(null);
    setDrawError(null);
    setTokenError(null);
  }

  function removeParticipant(id: string) {
    setParticipants((prev) => prev.filter((p) => p.id !== id));
    setAssignments(null);
    setDrawError(null);
    setTokenError(null);
  }

  function handleAssign() {
    setError(null);
    setDrawError(null);
    setTokenError(null);
    if (participants.length < 2) {
      setDrawError("Add at least 2 participants to draw Secret Santa names.");
      return;
    }
    const res = assignSecretSantas(participants);
    setAssignments(res);
    setEncryptedTokens(null);
    setVerification(null);
    createEncryptedTokensAndVerify(res, participants, true);
  }

  async function createEncryptedTokensAndVerify(
    res: Assignment[],
    parts: Participant[],
    recordToServerLogs = false
  ) {
    try {
      const derangement = res.every((a) => a.giver.id !== a.recipient.id);
      const recipientIds = res.map((a) => a.recipient.id);
      const uniqueRecipients = new Set(recipientIds);
      const bijection = uniqueRecipients.size === parts.length;
      setVerification({ derangement, bijection });

      if (typeof window === "undefined" || !window.crypto || !window.crypto.subtle) {
        setEncryptedTokens(null);
        return;
      }

      const subtle = window.crypto.subtle;
      const key = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
      const encoder = new TextEncoder();

      const toBase64 = (buf: ArrayBuffer) => {
        const bytes = new Uint8Array(buf);
        let binary = "";
        for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
      };

      const tokens: string[] = [];
      for (const a of res) {
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        const data = encoder.encode(a.recipient.id);
        const ct = await subtle.encrypt({ name: "AES-GCM", iv }, key, data);
        const combined = new Uint8Array(iv.byteLength + ct.byteLength);
        combined.set(iv, 0);
        combined.set(new Uint8Array(ct), iv.byteLength);
        tokens.push(toBase64(combined.buffer));
      }

      setEncryptedTokens(tokens);

      if (recordToServerLogs) {
        try {
          const logRes = await fetch("/api/logs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              pairings: res.map((a, i) => ({
                giverId: a.giver.id,
                recipientId: a.recipient.id,
                sealedToken: tokens[i],
              })),
            }),
          });
          if (!logRes.ok) {
            const logData = await safeJson(logRes);
            const reason =
              typeof logData?.error === "string" && logData.error
                ? logData.error
                : `server responded ${statusText(logRes)}`;
            console.warn("Failed to record assignment draw in logs:", reason);
            setDrawError(
              `Assignments were drawn, but recording them to the activity log failed (${reason}). The draw itself is still valid.`
            );
          }
        } catch (err) {
          console.warn("Failed to record assignment draw in logs:", err);
          setDrawError(
            "Assignments were drawn, but recording them to the activity log failed (network error). The draw itself is still valid."
          );
        }
      }
    } catch (e) {
      console.error(e);
      setTokenError("Failed to create encrypted verification tokens.");
    }
  }

  async function sendEmails() {
    if (!assignments || isSendingEmails) return;
    setIsSendingEmails(true);
    setSendStatus({ ok: true, message: "Dispatching... PLEASE WORK" });
    try {
      const res = await fetch("/api/send-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments }),
      });
      const data = await safeJson(res);

      const success = Number(data?.success ?? 0);
      const total = Number(data?.total ?? assignments.length);
      const failedList = Array.isArray(data?.failed) ? (data?.failed as unknown[]) : [];
      const failures = failedList.map((f) => {
        const item = (f ?? {}) as { to?: string; status?: number; error?: string };
        const who = item.to || "unknown recipient";
        const why = item.error || (item.status ? `HTTP ${item.status}` : "unknown error");
        return `${who} — ${why}`;
      });

      if (!res.ok) {
        const serverError =
          typeof data?.error === "string" && data.error
            ? data.error
            : `Server responded ${statusText(res)}`;
        setSendStatus({
          ok: false,
          message: `❌ Failed to send assignment emails: ${serverError}`,
          ...(failures.length ? { failures } : {}),
        });
        return;
      }

      if (failures.length === 0) {
        const notLogged = data?.logged === false;
        setSendStatus({
          ok: !notLogged,
          message: notLogged
            ? `🎄 Delivered ${success} of ${total} assignment emails, but the activity log could not be written to disk.`
            : `🎄 Delivered ${success} of ${total} emails, it probably went straight to your junk folder! :D`,
        });
      } else {
        setSendStatus({
          ok: false,
          message: `⚠️ Delivered ${success} of ${total} assignment emails. ${failures.length} failed:`,
          failures,
        });
      }
    } catch (err) {
      console.error(err);
      setSendStatus({
        ok: false,
        message:
          "Network error while sending emails — the request never reached the server. Check your connection and try again.",
      });
    } finally {
      setIsSendingEmails(false);
    }
  }

  function appendQuickQuestion(promptWithIcon: string) {
    const cleanPrompt = promptWithIcon.replace(/^[^\s]+\s/, "");
    setQuestionText((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed}\n${cleanPrompt}` : cleanPrompt;
    });
  }

  async function handleSendAnonymousQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmittingQna) return;
    setQnaStatus(null);
    setIsSubmittingQna(true);

    try {
      const payload = askToken
        ? {
            askToken,
            question: questionText,
          }
        : {
            recipientEmail,
            question: questionText,
          };

      const res = await fetch("/api/anonymous-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await safeJson(res);

      if (!res.ok) {
        const serverError =
          typeof data?.error === "string" && data.error
            ? data.error
            : `Server responded ${statusText(res)}`;
        const logId = typeof data?.logId === "string" ? data.logId : null;
        setQnaStatus({
          ok: false,
          message: `❌ ${serverError}${logId ? ` (Log ID: ${logId})` : ""} Your question was NOT delivered — please try again or email them directly.`,
        });
        return;
      }

      setQuestionText("");
      setQnaStatus({
        ok: data?.logged !== false,
        message:
          data?.logged === false
            ? `🎅 Anonymous question sent (Log ID: ${data?.logId || "unknown"}), but the activity log could not be written to disk.`
            : `🎅 Anonymous question sent (Log ID: ${data?.logId || "recorded"})! The email instructs them to add their answers directly to the Google Sheet.`,
      });
    } catch (err) {
      console.error(err);
      setQnaStatus({
        ok: false,
        message:
          "Network error while sending your anonymous question — the request never reached the server. Your question was NOT delivered. Check your connection and try again.",
      });
    } finally {
      setIsSubmittingQna(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden text-white">
      {/* Animated Falling Snowflakes */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {SNOWFLAKES.map((flake) => (
          <span
            key={flake.id}
            className="snowflake text-white"
            style={
              {
                left: flake.left,
                fontSize: `${flake.size}px`,
                animationDuration: flake.duration,
                animationDelay: flake.delay,
                opacity: flake.opacity,
                "--snow-drift": flake.drift,
              } as React.CSSProperties
            }
          >
            {flake.glyph}
          </span>
        ))}
      </div>

      {/* Holiday String Lights along top */}
      <div
        aria-hidden="true"
        className="relative z-10 flex w-full items-center justify-between border-b border-emerald-800/60 bg-emerald-950/80 px-4 py-2 backdrop-blur-sm"
      >
        {STRING_LIGHTS.map((bulb) => (
          <span
            key={bulb.id}
            className="light-bulb inline-block h-3 w-2.5 rounded-b-full"
            style={{
              backgroundColor: bulb.color,
              color: bulb.color,
              animationDelay: bulb.delay,
            }}
          />
        ))}
      </div>

      <main className="relative z-10 mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Festive Hero Header */}
        <header className="mb-8 rounded-2xl border-2 border-amber-400/50 bg-gradient-to-br from-red-900/90 via-red-800/90 to-emerald-950/95 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
              <SantaIllustration />
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-0.5 text-xs font-medium tracking-wide text-amber-200">
                  <span>✨ New &amp; Improved v2.0</span>
                </div>
                <h1 className="mt-1.5 text-xl font-bold tracking-tight text-white sm:whitespace-nowrap sm:text-2xl md:text-3xl">
                  Foolproof-ish Secret Santa Manager
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-red-100/90">
                  Draw names in a non-rigged way. All assignments will be sent via email. NEW IN
                  2026: send anonymous questions to your &ldquo;person&rdquo;? &ldquo;target&rdquo;? I
                  don&apos;t know what to call them. PS. Blame Martha if something doesn&apos;t work.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-center gap-2.5">
              <div className="flex items-center gap-2">
                <GiftBoxIllustration />
                <ChristmasTreeIllustration />
              </div>
              <ChristmasCountdown />
            </div>
          </div>

          {/* Mode Navigation Tabs */}
          <div className="mt-6 flex flex-wrap gap-3 border-t border-white/15 pt-5">
            <button
              type="button"
              onClick={() => setActiveTab("organize")}
              className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                activeTab === "organize"
                  ? "bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/25"
                  : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <span>🎄</span>
              <span>Organize &amp; Draw Names</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("qna")}
              className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                activeTab === "qna"
                  ? "bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/25"
                  : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <span>🎅</span>
              <span>Anonymous Santa Q&amp;A</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("logs")}
              className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                activeTab === "logs"
                  ? "bg-amber-400 text-slate-950 shadow-lg shadow-amber-400/25"
                  : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <span>📜</span>
              <span>Application Logs</span>
            </button>
          </div>
        </header>

        {activeTab === "organize" ? (
          <>
            {/* Add Participants Form */}
            <form
              onSubmit={addParticipant}
              className="mb-6 rounded-2xl border border-amber-300/30 bg-red-900/75 p-6 shadow-xl backdrop-blur-md"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-amber-200">
                  🎁 Add Gift Exchange Participants
                </h2>
                <span className="text-xs text-red-100/80">
                  Minimum 2 participants required
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                <input
                  className="w-full rounded-xl border border-white/30 bg-red-950/70 px-4 py-2.5 text-white placeholder-red-200/60 focus:border-amber-300 focus:outline-none"
                  placeholder="Participant Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  type="email"
                  className="w-full rounded-xl border border-white/30 bg-red-950/70 px-4 py-2.5 text-white placeholder-red-200/60 focus:border-amber-300 focus:outline-none"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <button
                  type="submit"
                  className="flex w-full items-center justify-center rounded-full border border-white/40 bg-red-600 px-5 py-2.5 text-center text-sm font-semibold text-white shadow hover:bg-red-500 transition cursor-pointer sm:w-auto"
                >
                  + Add Participant
                </button>
              </div>

              {error && (
                <div className="mt-3 rounded-lg border border-red-300/40 bg-red-950/80 px-3.5 py-2 text-sm text-amber-200">
                  ⚠️ {error}
                </div>
              )}
            </form>

            {/* Participants & Encrypted Assignments Grid */}
            <section className="mb-8 grid gap-6 sm:grid-cols-2">
              <div className="rounded-2xl border border-amber-300/30 bg-red-900/75 p-5 shadow-xl backdrop-blur-md">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-amber-200">
                    🦌 Participants ({participants.length})
                  </h2>
                  {participants.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setParticipants([]);
                        setAssignments(null);
                      }}
                      className="text-xs text-red-200/80 hover:text-white hover:underline cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {participants.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/20 bg-red-950/40 p-6 text-center text-sm text-red-100/80">
                    Nobody has been added yet :( 
                  </div>
                ) : (
                  <ul className="divide-y divide-white/10">
                    {participants.map((p) => (
                      <li key={p.id} className="flex items-center justify-between py-2.5">
                        <div className="min-w-0 pr-3">
                          <div className="truncate font-medium text-white">{p.name}</div>
                          <div className="truncate text-xs text-red-100/75">{p.email}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAskToken(null);
                              setTokenRecipientName(null);
                              setRecipientEmail(p.email);
                              setActiveTab("qna");
                            }}
                            title={`Ask ${p.name} an anonymous question`}
                            className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-400/25 cursor-pointer"
                          >
                            💌 Ask Q
                          </button>
                          <button
                            type="button"
                            onClick={() => removeParticipant(p.id)}
                            className="rounded-lg px-2 py-1 text-xs text-red-200 hover:bg-red-950/60 hover:text-white cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={handleAssign}
                  className="mt-4 flex w-full items-center justify-center rounded-full border border-emerald-300/60 bg-emerald-600 px-6 py-2.5 text-center text-sm font-semibold text-white shadow-lg shadow-emerald-900/50 hover:bg-emerald-500 transition cursor-pointer"
                >
                  🎄 Draw Secret Santas
                </button>

                {drawError && (
                  <div className="mt-3 rounded-lg border border-red-300/40 bg-red-950/80 px-3.5 py-2 text-sm text-amber-200">
                    ⚠️ {drawError}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-amber-300/30 bg-red-900/75 p-5 shadow-xl backdrop-blur-md">
                <h2 className="mb-3 text-lg font-semibold text-amber-200">
                  🔒 Assignments (Encrypted)
                </h2>
                {!assignments ? (
                  <div className="rounded-xl border border-dashed border-white/20 bg-red-950/40 p-6 text-center text-sm text-red-100/80">
                    Nothing yet. Click the &apos;Draw&apos; button to send assignments.
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {tokenError && (
                      <div className="rounded-lg border border-red-300/40 bg-red-950/80 px-3.5 py-2 text-sm text-amber-200">
                        ⚠️ {tokenError}
                      </div>
                    )}

                    {verification ? (
                      <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/60 p-3.5 text-sm">
                        <div className="flex items-center justify-between">
                          <span>Derangement (no self-assignments):</span>
                          <span
                            className={`font-bold ${
                              verification.derangement ? "text-emerald-300" : "text-red-300"
                            }`}
                          >
                            {verification.derangement ? "✓ PASS" : "✗ FAIL"}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between">
                          <span>Bijection (all recipients unique):</span>
                          <span
                            className={`font-bold ${
                              verification.bijection ? "text-emerald-300" : "text-red-300"
                            }`}
                          >
                            {verification.bijection ? "✓ PASS" : "✗ FAIL"}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-emerald-100/80">
                          Pairings are sealed with one-way tokens.
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-white/80">
                        Verifying pairings and sealing tokens…
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (encryptedTokens) setEncryptedTokens(null);
                          else if (assignments)
                            createEncryptedTokensAndVerify(assignments, participants, false);
                        }}
                        className="rounded-full border border-white/30 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
                      >
                        {encryptedTokens ? "Hide Sealed Tokens" : "Show Sealed Tokens"}
                      </button>
                    </div>

                    {encryptedTokens ? (
                      <ol className="max-h-36 list-inside list-decimal overflow-y-auto rounded-lg bg-red-950/70 p-3 font-mono text-xs break-all text-amber-100/90">
                        {encryptedTokens.map((t, i) => (
                          <li key={i} className="py-0.5">
                            {t}
                          </li>
                        ))}
                      </ol>
                    ) : null}

                    <div className="mt-2 border-t border-white/15 pt-3">
                      <button
                        type="button"
                        disabled={isSendingEmails}
                        onClick={sendEmails}
                        className="w-full rounded-full border border-emerald-300/70 bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-emerald-500 disabled:opacity-50 transition cursor-pointer"
                      >
                        {isSendingEmails
                          ? "Sending Assignment Emails..."
                          : "✉️ Email Assignments + Anonymous Q&A Links"}
                      </button>

                      {sendStatus && (
                        <div
                          className={`mt-3 rounded-xl border p-3 text-xs ${
                            sendStatus.ok
                              ? "border-emerald-300/40 bg-emerald-950/70 text-emerald-100"
                              : "border-red-300/40 bg-red-950/80 text-amber-200"
                          }`}
                        >
                          {sendStatus.message}
                          {sendStatus.failures && sendStatus.failures.length > 0 ? (
                            <ul className="mt-2 list-inside list-disc space-y-1 text-[11px] text-red-200/90">
                              {sendStatus.failures.map((f, i) => (
                                <li key={i} className="break-words">
                                  {f}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          </>
        ) : activeTab === "qna" ? (
          /* Anonymous Santa Q&A Section */
          <section className="mb-8 rounded-2xl border-2 border-amber-300/40 bg-red-900/80 p-6 shadow-2xl backdrop-blur-md sm:p-8">
            <div className="mb-6 flex flex-col justify-between gap-4 border-b border-white/15 pb-5 sm:flex-row sm:items-center">
              <div>
                <span className="inline-block rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-0.5 text-xs font-semibold text-amber-200">
                  🕵️‍♂️ 100% Anonymous I Think
                </span>
                <h2 className="mt-1.5 text-xl font-bold text-white sm:text-2xl">
                  🎅 Ask Your Giftee an Anonymous Question
                </h2>
                <p className="mt-1 text-sm text-red-100/85">
                  Need help with ur shopping? Use this (or another form of anonymous
                  communication) to poke them for some helpful info.
                </p>
              </div>
            </div>

            <form onSubmit={handleSendAnonymousQuestion} className="space-y-5">
              {askToken && tokenRecipientName ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/40 bg-emerald-950/70 p-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                      Verified Secret Santa Pairing Link
                    </div>
                    <div className="mt-0.5 text-sm text-white">
                      Sending an anonymous question to{" "}
                      <strong className="text-amber-300">{tokenRecipientName}</strong> (they will
                      be instructed to post their answers on the Google Sheet).
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAskToken(null);
                      setTokenRecipientName(null);
                    }}
                    className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs text-white hover:bg-white/20 cursor-pointer"
                  >
                    Enter email manually
                  </button>
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-amber-100">
                    Giftee&apos;s Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="Email Address"
                    className="w-full rounded-xl border border-white/30 bg-red-950/70 px-4 py-2.5 text-sm text-white placeholder-red-200/60 focus:border-amber-300 focus:outline-none"
                  />
                </div>
              )}

              {/* Quick Prompt Suggestions */}
              <div>
                <div className="mb-2 text-xs font-medium text-amber-200">
                  ✨ Quick question ideas (click to append):
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUESTION_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => appendQuickQuestion(prompt)}
                      className="rounded-full border border-white/20 bg-red-950/60 px-3 py-1.5 text-xs text-red-100 hover:border-amber-300/60 hover:bg-red-950 hover:text-amber-200 transition cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-amber-100">
                  Your Anonymous Question(s) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Type your question(s) or click the quick question ideas above..."
                  className="w-full rounded-xl border border-white/30 bg-red-950/70 p-3.5 text-white placeholder-red-200/60 focus:border-amber-300 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-red-100/80">
                  📋 The email will tell them to add their answers to the{" "}
                  <strong>Google Sheet</strong>.
                </p>
                <button
                  type="submit"
                  disabled={isSubmittingQna}
                  className="rounded-full border border-emerald-300/70 bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-emerald-500 disabled:opacity-50 transition cursor-pointer"
                >
                  {isSubmittingQna
                    ? "Sending Anonymous Question..."
                    : "💌 Send Anonymous Question"}
                </button>
              </div>
            </form>

            {qnaStatus && (
              <div
                className={`mt-5 rounded-xl border p-4 text-sm ${
                  qnaStatus.ok
                    ? "border-emerald-400/40 bg-emerald-950/70 text-emerald-100"
                    : "border-red-300/40 bg-red-950/80 text-amber-200"
                }`}
              >
                {qnaStatus.message}
              </div>
            )}
          </section>
        ) : (
          /* App Logs Section */
          <section className="mb-8 rounded-2xl border-2 border-amber-300/40 bg-red-900/80 p-6 shadow-2xl backdrop-blur-md sm:p-8">
            <div className="mb-6 flex flex-col justify-between gap-4 border-b border-white/15 pb-5 sm:flex-row sm:items-center">
              <div>
                <span className="inline-block rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-0.5 text-xs font-semibold text-amber-200">
                  🔒 Specific activity content is redacted
                </span>
                <h2 className="mt-1.5 text-xl font-bold text-white sm:text-2xl">
                  📜 Assignment &amp; Email Logs
                </h2>
                <p className="mt-1 text-sm text-red-100/85">
                  To make sure stuff is actually happening when you click buttons
                </p>
              </div>
              <button
                type="button"
                onClick={fetchLogs}
                disabled={isLoadingLogs}
                className="self-start rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-50 cursor-pointer"
              >
                {isLoadingLogs ? "Refreshing..." : "↻ Refresh"}
              </button>
            </div>

            {logsError ? (
              <div className="mb-4 rounded-xl border border-red-300/40 bg-red-950/80 p-3 text-xs text-red-100">
                ⚠️ {logsError}
              </div>
            ) : null}

            {appLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/20 bg-red-950/40 p-8 text-center text-sm text-red-100/80">
                {logsError ? "Logs unavailable." : "Nothing logged yet."}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/15 bg-red-950/60">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-white/15 bg-red-950/90 text-xs uppercase tracking-wider text-amber-200">
                    <tr>
                      <th className="px-4 py-3">Event ID</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Subject Tag</th>
                      <th className="px-4 py-3">Encrypted / Payload Tag</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 font-mono text-xs">
                    {appLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-white/5">
                        <td className="px-4 py-3 font-semibold text-amber-300">{log.id}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-sans font-semibold ${
                              log.type === "ANON_QUESTION"
                                ? "bg-purple-500/25 text-purple-200 border border-purple-300/30"
                                : log.type === "ASSIGNMENT_DRAW"
                                  ? "bg-amber-500/25 text-amber-200 border border-amber-300/30"
                                  : "bg-emerald-500/25 text-emerald-200 border border-emerald-300/30"
                            }`}
                          >
                            {log.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-red-100/90">{log.recipientTag}</td>
                        <td className="px-4 py-3 text-red-100/90">{log.messageTag}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-sans font-semibold ${
                              log.ok
                                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                                : "bg-red-500/30 text-red-200 border border-red-400/40"
                            }`}
                          >
                            {log.type === "ASSIGNMENT_DRAW"
                              ? "✓ SEALED"
                              : log.ok
                                ? `✓ SENT (${log.statusCode})`
                                : `✗ ERR (${log.statusCode})`}
                          </span>
                          {log.error ? (
                            <div className="mt-1 max-w-xs break-words text-[11px] text-red-300/90">
                              {log.error}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-sans text-red-100/75">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <footer className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-emerald-100/70 sm:flex-row">
          <div className="flex items-center gap-2">
            <span>🎄 Foolproof-ish Secret Santa Manager</span>
            <span>•</span>
            <span>Hosted at santa.tomjt.com since 2025</span>
          </div>
          <div>
            Open-source:{" "}
            <a
              href="https://github.com/t0mtait"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-100/90 underline decoration-emerald-100/40 underline-offset-2 hover:text-emerald-50 hover:decoration-emerald-100/70"
            >
              GitHub.com/t0mtait
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
