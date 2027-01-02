"use client";

import { useMemo, useState } from "react";
import { BarChart3, Star } from "lucide-react";
import type { VoiceModel } from "@/lib/types";
import { RATING_LEVELS, formatStarValue, getSampleTags } from "@/lib/format";

interface AudioRatingChartBannerProps {
  models: VoiceModel[];
  isFiltered?: boolean;
  activeFilterLabel?: string | null;
  onSelectAudio?: (modelId: string, sampleId: string) => void;
}

interface ChartAudioEntry {
  modelId: string;
  modelName: string;
  sampleId: string;
  sampleName: string;
  tags: string[];
  rating: number;
  subLabel: string | null;
}

const AXIS_TICKS = [5, 4, 3, 2, 1, 0] as const;
const GRID_LEVELS = [5, 4, 3, 2, 1] as const;

function getBarGradient(rating: number): string {
  const bucket = Math.min(5, Math.max(1, Math.ceil(rating)));
  return `var(--bar-${bucket})`;
}

function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx > 0 ? fileName.slice(0, idx) : fileName;
}

export function AudioRatingChartBanner({
  models,
  isFiltered = false,
  activeFilterLabel = null,
  onSelectAudio,
}: AudioRatingChartBannerProps) {
  const [hoveredEntry, setHoveredEntry] = useState<ChartAudioEntry | null>(
    null
  );

  const { ratedEntries, totalAudios, tierCounts } = useMemo(() => {
    const rated: ChartAudioEntry[] = [];
    const counts = new Map<number, number>();
    let total = 0;

    for (const model of models) {
      const hasMultipleSamples = model.samples.length > 1;
      for (const sample of model.samples) {
        if (!sample.url) continue;
        total += 1;
        const r = sample.rating;
        if (
          typeof r === "number" &&
          Number.isFinite(r) &&
          r >= 0.5 &&
          r <= 5 &&
          Math.abs(r * 2 - Math.round(r * 2)) < 1e-9
        ) {
          const normalized = Math.round(r * 2) / 2;
          counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
          const tags = getSampleTags(sample);
          const subLabel =
            tags.length > 0
              ? tags.join(" • ")
              : hasMultipleSamples
                ? stripExtension(sample.name)
                : null;

          rated.push({
            modelId: model.id,
            modelName: model.name,
            sampleId: sample.id,
            sampleName: sample.name,
            tags,
            rating: normalized,
            subLabel,
          });
        }
      }
    }

    // Highest rating to lowest rating, left to right (tall to short)
    rated.sort((a, b) => {
      if (b.rating !== a.rating) return b.rating - a.rating;
      const byModel = a.modelName.localeCompare(b.modelName, "vi");
      if (byModel !== 0) return byModel;
      return a.sampleName.localeCompare(b.sampleName, "vi");
    });

    return {
      ratedEntries: rated,
      totalAudios: total,
      tierCounts: counts,
    };
  }, [models]);

  return (
    <section
      className="neu-card mb-6 rounded-3xl p-5 sm:p-6"
      aria-label="Biểu đồ cột xếp hạng rating từng audio"
    >
      {/* Banner header */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="neu-inset flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-[var(--star-filled)]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold tracking-tight text-[var(--text-main)] sm:text-base">
                Xếp hạng rating từng audio
              </h2>
              {isFiltered && activeFilterLabel ? (
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-soft-text)]">
                  Đang lọc: {activeFilterLabel}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Độc lập từng mẫu giọng (bước 0.5 sao) • sắp xếp từ cao xuống thấp (trái qua phải)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="neu-inset inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums text-[var(--text-strong)]">
            <Star
              className="h-3.5 w-3.5"
              style={{ color: "var(--star-filled)" }}
              fill="currentColor"
            />
            {ratedEntries.length}/{totalAudios} audio đã chấm
          </span>

          {ratedEntries.length > 0 ? (
            <div className="hidden flex-wrap items-center gap-1.5 lg:flex">
              {RATING_LEVELS.map((lvl) => {
                const count = tierCounts.get(lvl) ?? 0;
                return count > 0 ? (
                  <span
                    key={lvl}
                    className="neu-button inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]"
                  >
                    <span style={{ color: "var(--star-filled)" }}>
                      {formatStarValue(lvl)}★
                    </span>
                    <span>{count}</span>
                  </span>
                ) : null;
              })}
            </div>
          ) : null}
        </div>
      </div>

      {/* Chart body */}
      {ratedEntries.length === 0 ? (
        <div className="neu-inset flex flex-col items-center justify-center rounded-2xl px-4 py-8 text-center">
          <div className="mb-2 flex items-center gap-1">
            {GRID_LEVELS.map((lvl) => (
              <Star
                key={lvl}
                className="h-4 w-4"
                style={{ color: "var(--star-empty)" }}
              />
            ))}
          </div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {isFiltered
              ? "Không có audio đã chấm sao nào khớp bộ lọc hiện tại."
              : "Chưa có audio nào được chấm sao."}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-subtle)]">
            {isFiltered
              ? "Thử chọn mức sao, text mẫu hoặc từ khóa khác."
              : "Chọn mức 0.5–5 sao bên phải mỗi mẫu giọng để biểu đồ cột hiển thị tại đây."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="neu-inset rounded-2xl px-3 pt-4 pb-3 sm:px-4">
            <div className="flex gap-2 sm:gap-3">
              {/* Y-axis labels aligned pixel-for-pixel with plot gridlines */}
              <div
                className="relative h-[150px] mt-[22px] w-6 shrink-0 text-right text-[10px] font-semibold tabular-nums text-[var(--text-subtle)] select-none"
                aria-hidden="true"
              >
                {AXIS_TICKS.map((lvl) => (
                  <span
                    key={lvl}
                    className="absolute right-0 -translate-y-1/2 leading-none"
                    style={{ top: `${((5 - lvl) / 5) * 100}%` }}
                  >
                    {lvl === 0 ? "0" : `${lvl}★`}
                  </span>
                ))}
              </div>

              {/* Scrollable plot area */}
              <div
                className="min-w-0 flex-1 overflow-x-auto pb-1"
                onMouseLeave={() => setHoveredEntry(null)}
              >
                <div className="relative min-w-full pt-[22px]">
                  {/* Horizontal dashed gridlines aligned pixel-for-pixel with 5..0 */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-[22px] flex h-[150px] flex-col justify-between"
                    aria-hidden="true"
                  >
                    {GRID_LEVELS.map((lvl) => (
                      <div
                        key={lvl}
                        className="w-full border-t border-dashed border-[var(--border-subtle)] opacity-55"
                      />
                    ))}
                    <div className="w-full border-t border-[var(--border-subtle)]" />
                  </div>

                  {/* Columns */}
                  <div className="relative flex items-end gap-2.5 sm:gap-3 px-1">
                    {ratedEntries.map((entry) => {
                      const heightPct = (entry.rating / 5) * 100;
                      const formattedRating = formatStarValue(entry.rating);
                      const isActive =
                        hoveredEntry?.modelId === entry.modelId &&
                        hoveredEntry?.sampleId === entry.sampleId;
                      const tooltipText = `${entry.modelName} — ${entry.sampleName}${
                        entry.tags.length > 0 ? ` (${entry.tags.join(", ")})` : ""
                      }: ${formattedRating}/5 sao`;

                      return (
                        <button
                          key={`${entry.modelId}-${entry.sampleId}`}
                          type="button"
                          onMouseEnter={() => setHoveredEntry(entry)}
                          onFocus={() => setHoveredEntry(entry)}
                          onBlur={() => setHoveredEntry(null)}
                          onClick={() =>
                            onSelectAudio?.(entry.modelId, entry.sampleId)
                          }
                          title={tooltipText}
                          aria-label={tooltipText}
                          className="group flex min-w-[66px] max-w-[96px] flex-1 flex-col items-center focus:outline-none cursor-pointer"
                        >
                          {/* Bar slot matches exact 150px plot height */}
                          <div className="relative flex h-[150px] w-full items-end justify-center">
                            <div
                              className={`relative w-full max-w-[44px] rounded-t-xl border border-b-0 border-white/15 shadow-sm transition-all duration-200 group-hover:brightness-110 group-focus-visible:ring-2 group-focus-visible:ring-[var(--accent)] ${
                                isActive ? "scale-x-105 brightness-110" : ""
                              }`}
                              style={{
                                height: `${heightPct}%`,
                                background: getBarGradient(entry.rating),
                              }}
                            >
                              <span
                                className={`pointer-events-none absolute left-1/2 bottom-full mb-1 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold tabular-nums transition-transform ${
                                  isActive ? "scale-110" : ""
                                }`}
                                style={{ color: "var(--star-filled)" }}
                              >
                                {formattedRating}★
                              </span>
                            </div>
                          </div>

                          {/* X-axis label */}
                          <div className="mt-2 w-full px-0.5 text-center">
                            <p
                              className={`truncate text-[11px] font-semibold leading-tight transition-colors ${
                                isActive
                                  ? "text-[var(--accent-text)]"
                                  : "text-[var(--text-strong)]"
                              }`}
                            >
                              {entry.modelName}
                            </p>
                            <p className="mt-0.5 truncate text-[10px] leading-tight text-[var(--text-subtle)]">
                              {entry.subLabel ?? stripExtension(entry.sampleName)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Active detail bar (prevents tooltip clipping inside horizontal scroll) */}
          <div className="flex min-h-[22px] flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
            {hoveredEntry ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-[var(--text-main)]">
                  {hoveredEntry.modelName}
                </span>
                <span className="text-[var(--text-faint)]">•</span>
                <span className="truncate max-w-[320px] text-[var(--text-secondary)]">
                  {hoveredEntry.sampleName}
                </span>
                {hoveredEntry.tags.length > 0 ? (
                  <span className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-soft-text)]">
                    {hoveredEntry.tags.join(" • ")}
                  </span>
                ) : null}
                <span
                  className="inline-flex items-center gap-1 font-bold tabular-nums"
                  style={{ color: "var(--star-filled)" }}
                >
                  <Star className="h-3.5 w-3.5" fill="currentColor" />
                  {formatStarValue(hoveredEntry.rating)}/5
                </span>
              </div>
            ) : (
              <span className="text-[11px] text-[var(--text-subtle)]">
                Di chuột vào cột để xem chi tiết • bấm vào cột để nhảy tới mẫu giọng tương ứng
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
