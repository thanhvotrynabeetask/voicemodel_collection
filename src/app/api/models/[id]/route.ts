import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  deleteVoiceModel,
  getVoiceModelById,
  updateVoiceModel,
} from "@/lib/db";
import { deleteSampleObject } from "@/lib/storage";
import { updateVoiceModelSchema, uuidSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idCheck = uuidSchema.safeParse(id);
  if (!idCheck.success) {
    return NextResponse.json({ error: "ID không hợp lệ." }, { status: 400 });
  }

  try {
    const model = await getVoiceModelById(idCheck.data);
    if (!model) {
      return NextResponse.json(
        { error: "Không tìm thấy Voice Model." },
        { status: 404 }
      );
    }
    return NextResponse.json({ model });
  } catch (error) {
    console.error("[api/models/[id] GET]", error);
    return NextResponse.json(
      { error: "Không thể tải thông tin Voice Model." },
      { status: 500 }
    );
  }
}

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

  const parsed = updateVoiceModelSchema.safeParse(body);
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
    const result = await updateVoiceModel(idCheck.data, parsed.data);
    if (!result) {
      return NextResponse.json(
        { error: "Không tìm thấy Voice Model." },
        { status: 404 }
      );
    }

    const oldKey = result.previousSampleKey;
    const newKey = result.updated.sample_key;
    if (oldKey && oldKey !== newKey) {
      await deleteSampleObject(oldKey);
    }

    const oldFemaleKey = result.previousFemaleSampleKey;
    const newFemaleKey = result.updated.sample_female_key;
    if (oldFemaleKey && oldFemaleKey !== newFemaleKey) {
      await deleteSampleObject(oldFemaleKey);
    }

    return NextResponse.json({ model: result.updated });
  } catch (error) {
    console.error("[api/models/[id] PATCH]", error);
    return NextResponse.json(
      { error: "Không thể cập nhật Voice Model." },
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
    const result = await deleteVoiceModel(idCheck.data);
    if (!result) {
      return NextResponse.json(
        { error: "Không tìm thấy Voice Model." },
        { status: 404 }
      );
    }

    if (result.deletedSampleKey) {
      await deleteSampleObject(result.deletedSampleKey);
    }
    if (result.deletedFemaleSampleKey) {
      await deleteSampleObject(result.deletedFemaleSampleKey);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/models/[id] DELETE]", error);
    return NextResponse.json(
      { error: "Không thể xóa Voice Model." },
      { status: 500 }
    );
  }
}
