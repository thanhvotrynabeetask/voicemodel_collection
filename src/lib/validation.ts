import { z } from "zod";

const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024;

export const uuidSchema = z.string().uuid("ID không hợp lệ.");

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalUrlSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (typeof val !== "string") return null;
    const trimmed = val.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((val) => val === null || isSafeHttpUrl(val), {
    message: "Link nguồn phải bắt đầu bằng http:// hoặc https://",
  });

const optionalTextSchema = (maxLen: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (typeof val !== "string") return null;
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((val) => val === null || val.length <= maxLen, {
      message: `Nội dung vượt quá giới hạn ${maxLen} ký tự.`,
    });

const optionalSampleKeySchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (typeof val !== "string") return null;
    const trimmed = val.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((val) => val === null || /^samples\/[a-zA-Z0-9._-]+$/.test(val), {
    message: "Khóa file âm thanh không hợp lệ.",
  });

const optionalSampleSizeSchema = z
  .union([z.number(), z.null(), z.undefined()])
  .transform((val) => (typeof val === "number" ? Math.round(val) : null))
  .refine((val) => val === null || (val >= 0 && val <= MAX_AUDIO_SIZE_BYTES), {
    message: "Kích thước file âm thanh không hợp lệ (tối đa 50 MB).",
  });

export const createVoiceModelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên Voice Model.")
    .max(160, "Tên model tối đa 160 ký tự."),
  link: optionalUrlSchema.optional(),
  sample_key: optionalSampleKeySchema.optional(),
  sample_name: optionalTextSchema(255).optional(),
  sample_mime: optionalTextSchema(100).optional(),
  sample_size: optionalSampleSizeSchema.optional(),
  note: optionalTextSchema(5000).optional(),
});

export const updateVoiceModelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tên model không được để trống.")
    .max(160, "Tên model tối đa 160 ký tự.")
    .optional(),
  link: optionalUrlSchema.optional(),
  sample_key: optionalSampleKeySchema.optional(),
  sample_name: optionalTextSchema(255).optional(),
  sample_mime: optionalTextSchema(100).optional(),
  sample_size: optionalSampleSizeSchema.optional(),
  note: optionalTextSchema(5000).optional(),
});

export const presignRequestSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1, "Thiếu tên file.")
    .max(255, "Tên file quá dài."),
  contentType: z.string().trim().max(120).optional().default(""),
  size: z
    .number({ invalid_type_error: "Kích thước file không hợp lệ." })
    .finite()
    .positive("File âm thanh rỗng.")
    .max(MAX_AUDIO_SIZE_BYTES, "File âm thanh vượt quá giới hạn 50 MB."),
});
