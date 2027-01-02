import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { reorderSampleNotes } from "@/lib/db";
import { reorderSampleNotesSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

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

  const parsed = reorderSampleNotesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Dữ liệu sắp xếp ghi chú không hợp lệ.",
      },
      { status: 400 }
    );
  }

  try {
    const notes = await reorderSampleNotes(parsed.data.orderedIds);
    return NextResponse.json({ notes });
  } catch (error) {
    console.error("[api/notes/reorder POST]", error);
    return NextResponse.json(
      { error: "Không thể lưu thứ tự ghi chú mẫu." },
      { status: 500 }
    );
  }
}
