import crypto from "node:crypto";
import { getAppSecret } from "@/lib/secret";

export type AskTokenPayload = {
  type: "ask";
  giverName: string;
  giverEmail: string;
  recipientName: string;
  recipientEmail: string;
};

export type ReplyTokenPayload = {
  type: "reply";
  santaEmail: string;
  recipientName: string;
  recipientEmail: string;
  question: string;
};

export type QnaTokenPayload = AskTokenPayload | ReplyTokenPayload;

function getDerivedKey(): Buffer {
  return crypto.scryptSync(getAppSecret(), "secretsanta-qna-salt", 32);
}

export function encryptQnaToken(payload: QnaTokenPayload): string {
  const key = getDerivedKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const json = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptQnaToken(token: string): QnaTokenPayload | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.byteLength < 28) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const key = getDerivedKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    return JSON.parse(decrypted) as QnaTokenPayload;
  } catch {
    return null;
  }
}
