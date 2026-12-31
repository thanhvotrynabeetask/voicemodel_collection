import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  verifyAdminPin,
} from "@/lib/auth";

export async function POST(request: Request) {
  let body: { pin?: unknown };
  try {
    body = (await request.json()) as { pin?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu yêu cầu không hợp lệ." },
      { status: 400 }
    );
  }

  const pin = typeof body.pin === "string" ? body.pin : "";
  if (!verifyAdminPin(pin)) {
    return NextResponse.json({ error: "Mã PIN chưa đúng" }, { status: 401 });
  }

  try {
    const token = createSessionToken();
    const response = NextResponse.json({ ok: true });
    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch (error) {
    console.error("[auth/login] Failed to create session:", error);
    return NextResponse.json(
      { error: "Chưa cấu hình SESSION_SECRET hợp lệ trên máy chủ." },
      { status: 500 }
    );
  }
}
