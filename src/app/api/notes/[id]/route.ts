import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { deleteSampleNote, updateSampleNote } from "@/lib/db";
import { updateSampleNoteSchema, uuidSchema } from "@/lib/validation";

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu JSON không hợp lệ." },
      { status: 400 }
    );
  }

  const parsed = updateSampleNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Dữ liệu cập nhật không hợp lệ.",
      },
      { status: 400 }
    );
  }

  try {
    const note = await updateSampleNote(idCheck.data, parsed.data);
    if (!note) {
      return NextResponse.json(
        { error: "Không tìm thấy ghi chú mẫu." },
        { status: 404 }
      );
    }
    return NextResponse.json({ note });
  } catch (error) {
    console.error("[api/notes/[id] PATCH]", error);
    return NextResponse.json(
      { error: "Không thể cập nhật ghi chú mẫu." },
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
    const deleted = await deleteSampleNote(idCheck.data);
    if (!deleted) {
      return NextResponse.json(
        { error: "Không tìm thấy ghi chú mẫu." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/notes/[id] DELETE]", error);
    return NextResponse.json(
      { error: "Không thể xóa ghi chú mẫu." },
      { status: 500 }
    );
  }
}
