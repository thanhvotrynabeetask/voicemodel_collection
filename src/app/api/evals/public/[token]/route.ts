import { NextResponse } from "next/server";
import { getPublicEvalFormByToken } from "@/lib/evals-db";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { token } = await context.params;
  try {
    const form = await getPublicEvalFormByToken(token);
    if (!form) {
      return NextResponse.json(
        { error: "Không tìm thấy form đánh giá." },
        { status: 404 }
      );
    }
    return NextResponse.json({ form });
  } catch (error) {
    console.error("[api/evals/public/[token] GET]", error);
    return NextResponse.json(
      { error: "Không thể tải form đánh giá." },
      { status: 500 }
    );
  }
}
