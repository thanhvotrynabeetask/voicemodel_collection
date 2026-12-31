import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  createPresignedUploadUrl,
  generateSampleKey,
  MAX_AUDIO_SIZE_BYTES,
  resolveAudioType,
} from "@/lib/storage";
import { presignRequestSchema } from "@/lib/validation";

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

  const parsed = presignRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Thông tin file không hợp lệ.",
      },
      { status: 400 }
    );
  }

  const { fileName, contentType, size } = parsed.data;
  if (size > MAX_AUDIO_SIZE_BYTES) {
    return NextResponse.json(
      { error: "File âm thanh vượt quá giới hạn tối đa 50 MB." },
      { status: 400 }
    );
  }

  const resolved = resolveAudioType(fileName, contentType);
  if (!resolved) {
    return NextResponse.json(
      {
        error:
          "Định dạng file không được hỗ trợ. Chỉ chấp nhận: .mp3, .wav, .ogg, .m4a, .flac, .webm.",
      },
      { status: 400 }
    );
  }

  const objectKey = generateSampleKey(fileName, resolved.ext);

  try {
    const uploadUrl = await createPresignedUploadUrl({
      objectKey,
      contentType: resolved.contentType,
    });

    return NextResponse.json({
      uploadUrl,
      objectKey,
      contentType: resolved.contentType,
    });
  } catch (error) {
    console.error("[api/storage/presign POST]", error);
    return NextResponse.json(
      { error: "Không thể khởi tạo URL tải lên Neon Object Storage." },
      { status: 500 }
    );
  }
}
