export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function getDisplayHost(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function formatRelativeDate(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  } catch {
    return "";
  }
}

export const RATING_LEVELS = [
  5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5,
] as const;

export function formatStarValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatGenerationHours(
  hours: number | null | undefined
): string {
  if (typeof hours !== "number" || !Number.isFinite(hours) || hours <= 0) {
    return "";
  }
  const rounded =
    hours >= 0.01
      ? Math.round(hours * 100) / 100
      : Math.round(hours * 10000) / 10000;
  return `${rounded}h`;
}

export function getSampleTags(sample: {
  gender?: "nam" | "nu" | null;
  region?: "bac" | "trung" | "nam" | null;
}): string[] {
  const tags: string[] = [];
  if (sample.gender === "nam") tags.push("Nam");
  if (sample.gender === "nu") tags.push("Nữ");
  if (sample.region === "bac") tags.push("Bắc");
  if (sample.region === "trung") tags.push("Trung");
  if (sample.region === "nam") tags.push("Miền Nam");
  return tags;
}
