import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createVoiceModel, listVoiceModels } from "@/lib/db";
import { createVoiceModelSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? undefined;
    const models = await listVoiceModels(q);
    return NextResponse.json({ models });
  } catch (error) {
    console.error("[api/models GET]", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách Voice Model." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu JSON không hợp lệ." },
      { status: 400 }
    );
  }

  const parsed = createVoiceModelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Dữ liệu đầu vào không hợp lệ.",
      },
      { status: 400 }
    );
  }

  try {
    const model = await createVoiceModel(parsed.data);
    return NextResponse.json({ model }, { status: 201 });
  } catch (error) {
    console.error("[api/models POST]", error);
    return NextResponse.json(
      { error: "Không thể tạo Voice Model mới." },
      { status: 500 }
    );
  }
}
