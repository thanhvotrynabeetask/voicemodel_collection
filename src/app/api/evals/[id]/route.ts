import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { closeEvalForm, deleteEvalForm } from "@/lib/evals-db";
import { uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const { id } = await context.params;
  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) {
    return NextResponse.json({ error: "ID không hợp lệ." }, { status: 400 });
  }

  let body: { action?: unknown };
  try {
    body = (await request.json()) as { action?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu JSON không hợp lệ." },
      { status: 400 }
    );
  }

  if (body.action !== "close") {
    return NextResponse.json(
      { error: "Hành động không hợp lệ." },
      { status: 400 }
    );
  }

  try {
    const closed = await closeEvalForm(idCheck.data);
    if (!closed) {
      return NextResponse.json(
        { error: "Form không tồn tại hoặc đã đóng trước đó." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/evals/[id] PATCH]", error);
    return NextResponse.json(
      { error: "Không thể đóng form đánh giá." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const { id } = await context.params;
  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) {
    return NextResponse.json({ error: "ID không hợp lệ." }, { status: 400 });
  }

  try {
    const deleted = await deleteEvalForm(idCheck.data);
    if (!deleted) {
      return NextResponse.json(
        { error: "Không tìm thấy form đánh giá." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/evals/[id] DELETE]", error);
    return NextResponse.json(
      { error: "Không thể xóa form đánh giá." },
      { status: 500 }
    );
  }
}
