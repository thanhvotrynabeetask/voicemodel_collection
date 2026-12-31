import "server-only";

import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const ADMIN_PIN = "204201";
export const SESSION_COOKIE_NAME = "vm_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

interface SessionPayload {
  role: "admin";
  exp: number;
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET must be set and at least 32 characters long."
    );
  }
  return secret;
}

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export function verifyAdminPin(pin: string): boolean {
  if (typeof pin !== "string") {
    return false;
  }
  const inputHash = sha256(pin.trim());
  const expectedHash = sha256(ADMIN_PIN);
  if (inputHash.length !== expectedHash.length) {
    return false;
  }
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function signPayload(payloadB64: string): string {
  const secret = getSessionSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64, "utf8")
    .digest("base64url");
}

export function createSessionToken(): string {
  const payload: SessionPayload = {
    role: "admin",
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signatureB64 = signPayload(payloadB64);
  return `${payloadB64}.${signatureB64}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || typeof token !== "string") {
    return false;
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return false;
  }
  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) {
    return false;
  }

  let expectedSigB64: string;
  try {
    expectedSigB64 = signPayload(payloadB64);
  } catch {
    return false;
  }

  const providedSigBuf = Buffer.from(signatureB64, "base64url");
  const expectedSigBuf = Buffer.from(expectedSigB64, "base64url");
  if (
    providedSigBuf.length === 0 ||
    providedSigBuf.length !== expectedSigBuf.length
  ) {
    return false;
  }
  if (!crypto.timingSafeEqual(providedSigBuf, expectedSigBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as Partial<SessionPayload>;
    if (parsed.role !== "admin") {
      return false;
    }
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAdmin(): Promise<NextResponse | null> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.json(
      { error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." },
      { status: 401 }
    );
  }
  return null;
}

export function getSessionCookieOptions(maxAge: number = SESSION_TTL_SECONDS) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}
