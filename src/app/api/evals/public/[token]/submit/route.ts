import { NextResponse } from "next/server";
import { z } from "zod";
import { submitPublicEvalForm } from "@/lib/evals-db";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ token: string }>;
};

const submitSchema = z.object({
  reviewer_name: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 100) : null)),
  note: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 3000) : null)),
  scores: z.record(z.string(), z.record(z.string(), z.number())),
});

export async function POST(request: Request, context: RouteContext) {
  const { token } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu JSON không hợp lệ." },
      { status: 400 }
    );
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Dữ liệu chấm điểm không hợp lệ.",
      },
      { status: 400 }
    );
  }

  try {
    const result = await submitPublicEvalForm({
      token,
      reviewer_name: parsed.data.reviewer_name,
      scores: parsed.data.scores,
      note: parsed.data.note,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ ok: true, submission: result.submission });
  } catch (error) {
    console.error("[api/evals/public/[token]/submit POST]", error);
    return NextResponse.json(
      { error: "Không thể gửi kết quả đánh giá." },
      { status: 500 }
    );
  }
}
