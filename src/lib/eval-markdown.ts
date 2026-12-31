import type {
  EvalCriterionItem,
  EvalModelItem,
  EvalScaleMax,
} from "@/lib/types";

export const EVAL_MARKDOWN_TEMPLATE = `# Eval: So sánh giọng đọc tiếng Việt

- scale: 1-5
- description: Nghe kỹ mẫu giọng của từng model và chấm điểm theo các tiêu chí bên dưới.

## Models
- Chatterbox
- Qwen3 TTS
- Kokoro-82M

## Criteria
- Tự nhiên: Độ trôi chảy, ngắt nghỉ giống người thật
- Phát âm: Đọc rõ dấu tiếng Việt, số, từ tiếng Anh
- Cảm xúc: Ngữ điệu phù hợp nội dung câu
`;

export const EVAL_DURATION_OPTIONS = [
  { hours: 1, label: "1 giờ" },
  { hours: 6, label: "6 giờ" },
  { hours: 24, label: "24 giờ" },
  { hours: 72, label: "3 ngày" },
  { hours: 168, label: "7 ngày" },
] as const;

export const ALLOWED_EVAL_SCALES: EvalScaleMax[] = [3, 5, 10];

export interface ParsedEvalMarkdown {
  title: string;
  description: string | null;
  scale_max: EvalScaleMax;
  models: Array<{ key: string; name: string }>;
  criteria: EvalCriterionItem[];
}

export interface ParseEvalResult {
  ok: boolean;
  data?: ParsedEvalMarkdown;
  error?: string;
}

function slugifyKey(input: string, fallbackPrefix: string, index: number): string {
  const slug = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  return slug ? `${slug}_${index + 1}` : `${fallbackPrefix}_${index + 1}`;
}

function parseScaleValue(raw: string): EvalScaleMax | null {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, "");
  if (normalized === "1-3" || normalized === "3" || normalized === "1–3") {
    return 3;
  }
  if (normalized === "1-5" || normalized === "5" || normalized === "1–5") {
    return 5;
  }
  if (normalized === "1-10" || normalized === "10" || normalized === "1–10") {
    return 10;
  }
  return null;
}

function stripBullet(line: string): string | null {
  const match = line.match(/^\s*(?:[-*+]|\d+\.)\s+(.+)$/);
  return match ? match[1].trim() : null;
}

export function parseEvalMarkdown(markdown: string): ParseEvalResult {
  const raw = (markdown || "").replace(/\r\n/g, "\n").trim();
  if (!raw) {
    return { ok: false, error: "Nội dung Markdown đang trống." };
  }

  const lines = raw.split("\n");
  let title = "";
  let description: string | null = null;
  let scaleRaw = "";
  let section: "header" | "models" | "criteria" | "other" = "header";

  const modelNames: string[] = [];
  const criteriaRaw: string[] = [];

  for (const originalLine of lines) {
    const line = originalLine.trim();
    if (!line || line.startsWith("```")) continue;

    // H1 title
    const h1Match = line.match(/^#\s+(.+)$/);
    if (h1Match && !title) {
      title = h1Match[1].trim();
      section = "header";
      continue;
    }

    // H2 sections
    const h2Match = line.match(/^##\s+(.+)$/);
    if (h2Match) {
      const heading = h2Match[1].trim().toLowerCase();
      if (
        heading.includes("model") ||
        heading.includes("mô hình") ||
        heading.includes("giọng")
      ) {
        section = "models";
      } else if (
        heading.includes("criteria") ||
        heading.includes("criterion") ||
        heading.includes("tiêu chí")
      ) {
        section = "criteria";
      } else {
        section = "other";
      }
      continue;
    }

    if (section === "header") {
      const bullet = stripBullet(line) ?? line;
      const kvMatch = bullet.match(/^([a-zA-ZÀ-ỹ_\s-]+)\s*:\s*(.+)$/);
      if (kvMatch) {
        const key = kvMatch[1].trim().toLowerCase();
        const val = kvMatch[2].trim();
        if (
          key === "scale" ||
          key === "thang điểm" ||
          key === "thang diem"
        ) {
          scaleRaw = val;
        } else if (
          key === "description" ||
          key === "mô tả" ||
          key === "mo ta" ||
          key === "note"
        ) {
          description = val || null;
        } else if (key === "title" || key === "tiêu đề") {
          title = val;
        }
      }
      continue;
    }

    const bullet = stripBullet(line);
    if (!bullet) continue;

    if (section === "models") {
      modelNames.push(bullet);
    } else if (section === "criteria") {
      criteriaRaw.push(bullet);
    }
  }

  if (!title) {
    return {
      ok: false,
      error: "Thiếu tiêu đề form (`# Tên bài eval`).",
    };
  }

  if (!scaleRaw) {
    return {
      ok: false,
      error:
        "Thiếu thang điểm (`- scale: 1-3`, `- scale: 1-5` hoặc `- scale: 1-10`).",
    };
  }

  const scaleMax = parseScaleValue(scaleRaw);
  if (!scaleMax) {
    return {
      ok: false,
      error: `Thang điểm "${scaleRaw}" không hợp lệ. Chỉ chấp nhận đúng 3 lựa chọn: 1-3, 1-5 hoặc 1-10.`,
    };
  }

  // Deduplicate models while preserving order
  const uniqueModels: string[] = [];
  const seenModels = new Set<string>();
  for (const m of modelNames) {
    const clean = m.replace(/\*\*/g, "").trim();
    const lower = clean.toLowerCase();
    if (clean && !seenModels.has(lower)) {
      seenModels.add(lower);
      uniqueModels.push(clean);
    }
  }

  if (uniqueModels.length === 0) {
    return {
      ok: false,
      error: "Thiếu danh sách model trong mục `## Models`.",
    };
  }

  if (criteriaRaw.length === 0) {
    return {
      ok: false,
      error: "Thiếu danh sách tiêu chí trong mục `## Criteria`.",
    };
  }

  const models = uniqueModels.map((name, idx) => ({
    key: slugifyKey(name, "model", idx),
    name,
  }));

  const criteria: EvalCriterionItem[] = criteriaRaw.map((entry, idx) => {
    const cleaned = entry.replace(/\*\*/g, "").trim();
    const colonIdx = cleaned.indexOf(":");
    if (colonIdx > 0) {
      const name = cleaned.slice(0, colonIdx).trim();
      const desc = cleaned.slice(colonIdx + 1).trim();
      return {
        key: slugifyKey(name, "criterion", idx),
        name,
        description: desc || null,
      };
    }
    return {
      key: slugifyKey(cleaned, "criterion", idx),
      name: cleaned,
      description: null,
    };
  });

  return {
    ok: true,
    data: {
      title,
      description,
      scale_max: scaleMax,
      models,
      criteria,
    },
  };
}

export function matchEvalModels(
  parsedModels: Array<{ key: string; name: string }>,
  existingModels: Array<{ id: string; name: string }>
): EvalModelItem[] {
  return parsedModels.map((item) => {
    const lower = item.name.trim().toLowerCase();
    const found = existingModels.find(
      (vm) => vm.name.trim().toLowerCase() === lower
    );
    return {
      key: item.key,
      name: item.name,
      voice_model_id: found ? found.id : null,
    };
  });
}
