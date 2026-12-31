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
  sample_female_key: optionalSampleKeySchema.optional(),
  sample_female_name: optionalTextSchema(255).optional(),
  sample_female_mime: optionalTextSchema(100).optional(),
  sample_female_size: optionalSampleSizeSchema.optional(),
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
  sample_female_key: optionalSampleKeySchema.optional(),
  sample_female_name: optionalTextSchema(255).optional(),
  sample_female_mime: optionalTextSchema(100).optional(),
  sample_female_size: optionalSampleSizeSchema.optional(),
  note: optionalTextSchema(5000).optional(),
});

export const createSampleNoteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tiêu đề ngắn cho đoạn mẫu.")
    .max(120, "Tiêu đề tối đa 120 ký tự."),
  content: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập nội dung text mẫu.")
    .max(5000, "Nội dung tối đa 5000 ký tự."),
});

export const updateSampleNoteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Tiêu đề không được để trống.")
    .max(120, "Tiêu đề tối đa 120 ký tự.")
    .optional(),
  content: z
    .string()
    .trim()
    .min(1, "Nội dung không được để trống.")
    .max(5000, "Nội dung tối đa 5000 ký tự.")
    .optional(),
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
