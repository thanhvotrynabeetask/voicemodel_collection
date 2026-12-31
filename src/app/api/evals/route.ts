import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { listVoiceModels } from "@/lib/db";
import { createEvalForm, listEvalForms } from "@/lib/evals-db";
import {
  EVAL_DURATION_OPTIONS,
  matchEvalModels,
  parseEvalMarkdown,
} from "@/lib/eval-markdown";

export const dynamic = "force-dynamic";

const allowedHours = new Set<number>(EVAL_DURATION_OPTIONS.map((o) => o.hours));

const createEvalSchema = z.object({
  markdown: z.string().trim().min(1, "Vui lòng nhập hoặc tải file Markdown."),
  durationHours: z
    .number()
    .refine((h) => allowedHours.has(h), {
      message: "Thời gian tồn tại không hợp lệ.",
    }),
});

export async function GET() {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  try {
    const forms = await listEvalForms();
    return NextResponse.json({ forms });
  } catch (error) {
    console.error("[api/evals GET]", error);
    return NextResponse.json(
      { error: "Không thể tải danh sách Evals." },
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

  const parsedBody = createEvalSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error:
          parsedBody.error.issues[0]?.message ?? "Dữ liệu đầu vào không hợp lệ.",
      },
      { status: 400 }
    );
  }

  const parsedMd = parseEvalMarkdown(parsedBody.data.markdown);
  if (!parsedMd.ok || !parsedMd.data) {
    return NextResponse.json(
      { error: parsedMd.error ?? "File Markdown không đúng định dạng template." },
      { status: 400 }
    );
  }

  try {
    const existingModels = await listVoiceModels();
    const matchedModels = matchEvalModels(parsedMd.data.models, existingModels);

    const form = await createEvalForm({
      title: parsedMd.data.title,
      description: parsedMd.data.description,
      scale_max: parsedMd.data.scale_max,
      models: matchedModels,
      criteria: parsedMd.data.criteria,
      raw_markdown: parsedBody.data.markdown,
      durationHours: parsedBody.data.durationHours,
    });

    return NextResponse.json({ form }, { status: 201 });
  } catch (error) {
    console.error("[api/evals POST]", error);
    return NextResponse.json(
      { error: "Không thể tạo form đánh giá." },
      { status: 500 }
    );
  }
}
