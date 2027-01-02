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

export const sampleGenderSchema = z.enum(["nam", "nu"]).nullable();
export const sampleRegionSchema = z.enum(["bac", "trung", "nam"]).nullable();
export const sampleRatingSchema = z
  .number()
  .min(0.5, "Mức sao tối thiểu là 0.5.")
  .max(5, "Mức sao tối đa là 5.")
  .refine((v) => Math.abs(v * 2 - Math.round(v * 2)) < 1e-9, {
    message: "Mức sao phải là bội số của 0.5 (từ 0.5 đến 5).",
  })
  .nullable();
export const sampleNoteIdSchema = z
  .string()
  .trim()
  .uuid("ID text mẫu không hợp lệ.")
  .nullable();
export const sampleTimeUnitSchema = z.enum(["s", "m", "h"]).nullable();
export const sampleGenerationTimeSchema = z
  .number({ invalid_type_error: "Thời gian tạo audio không hợp lệ." })
  .finite("Thời gian tạo audio không hợp lệ.")
  .positive("Thời gian tạo audio phải lớn hơn 0.")
  .max(999999, "Thời gian tạo audio vượt quá giới hạn.")
  .nullable();

export const voiceSampleItemSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    key: z
      .string()
      .trim()
      .regex(/^samples\/[a-zA-Z0-9._-]+$/, "Khóa file âm thanh không hợp lệ."),
    name: z.string().trim().min(1).max(255),
    mime: optionalTextSchema(100).default(null),
    size: z
      .union([z.number(), z.null(), z.undefined()])
      .transform((val) => (typeof val === "number" ? Math.round(val) : null))
      .refine((val) => val === null || (val >= 0 && val <= MAX_AUDIO_SIZE_BYTES), {
        message: "Kích thước file âm thanh không hợp lệ (tối đa 50 MB).",
      }),
    gender: sampleGenderSchema.optional().default(null),
    region: sampleRegionSchema.optional().default(null),
    rating: sampleRatingSchema.optional().default(null),
    note_id: sampleNoteIdSchema.optional().default(null),
    generation_time: sampleGenerationTimeSchema.optional().default(null),
    generation_unit: sampleTimeUnitSchema.optional().default(null),
    gpu: optionalTextSchema(100).optional().default(null),
  })
  .superRefine((val, ctx) => {
    const hasTime = val.generation_time !== null;
    const hasUnit = val.generation_unit !== null;
    if (hasTime && !hasUnit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng chọn đơn vị thời gian (giây, phút hoặc giờ).",
        path: ["generation_unit"],
      });
    }
    if (!hasTime && hasUnit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng nhập thời gian tạo hoặc bỏ chọn đơn vị.",
        path: ["generation_time"],
      });
    }
  });

export const createVoiceModelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên Voice Model.")
    .max(160, "Tên model tối đa 160 ký tự."),
  link: optionalUrlSchema.optional(),
  samples: z.array(voiceSampleItemSchema).optional().default([]),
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
  samples: z.array(voiceSampleItemSchema).optional(),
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

export const reorderSampleNotesSchema = z.object({
  orderedIds: z
    .array(z.string().trim().uuid("ID ghi chú không hợp lệ."))
    .min(1, "Danh sách sắp xếp trống.")
    .max(200, "Quá nhiều ghi chú trong một lần sắp xếp.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Danh sách sắp xếp chứa ID trùng lặp.",
    }),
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
