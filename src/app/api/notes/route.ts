import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createSampleNote, listSampleNotes } from "@/lib/db";
import { createSampleNoteSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const notes = await listSampleNotes();
    return NextResponse.json({ notes });
  } catch (error) {
    console.error("[api/notes GET]", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách ghi chú mẫu." },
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

  const parsed = createSampleNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Dữ liệu ghi chú không hợp lệ.",
      },
      { status: 400 }
    );
  }

  try {
    const note = await createSampleNote(parsed.data);
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    console.error("[api/notes POST]", error);
    return NextResponse.json(
      { error: "Không thể tạo ghi chú mẫu mới." },
      { status: 500 }
    );
  }
}
