"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  ExternalLink,
  Search,
  X,
  Music,
} from "lucide-react";
import type { SampleNote, VoiceModel } from "@/lib/types";
import { getDisplayHost, getSampleTags, RATING_LEVELS, formatStarValue } from "@/lib/format";
import { AudioPlayer } from "@/components/AudioPlayer";
import { AudioRatingChartBanner } from "@/components/AudioRatingChartBanner";
import { PublicSampleNotesCard } from "@/components/PublicSampleNotesCard";
import { StarRating } from "@/components/StarRating";
import { ThemeToggle } from "@/components/ThemeToggle";

interface PublicModelTableProps {
  initialModels: VoiceModel[];
  initialNotes: SampleNote[];
}

export function PublicModelTable({
  initialModels,
  initialNotes,
}: PublicModelTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [textFilter, setTextFilter] = useState<string>("all");
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [highlightedSampleId, setHighlightedSampleId] = useState<string | null>(
    null
  );
  const highlightTimerRef = useRef<number | null>(null);

  const noteMap = useMemo(
    () => new Map(initialNotes.map((n) => [n.id, n])),
    [initialNotes]
  );

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleSelectChartAudio = (_modelId: string, sampleId: string) => {
    setHighlightedSampleId(sampleId);
    if (highlightTimerRef.current) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedSampleId(null);
    }, 2000);

    const isDesktop = window.matchMedia("(min-width: 768px)").matches;
    const targetId = isDesktop
      ? `sample-row-desktop-${sampleId}`
      : `sample-row-mobile-${sampleId}`;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const hasSampleFilter = ratingFilter !== "all" || textFilter !== "all";
  const isFiltered = searchQuery.trim().length > 0 || hasSampleFilter;

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (ratingFilter === "unrated") {
      parts.push("Chưa chấm");
    } else if (ratingFilter !== "all") {
      parts.push(`${formatStarValue(Number(ratingFilter))}★`);
    }
    if (textFilter === "unlinked") {
      parts.push("Chưa gắn text");
    } else if (textFilter !== "all") {
      parts.push(noteMap.get(textFilter)?.title ?? "Text mẫu");
    }
    const q = searchQuery.trim();
    if (q) parts.push(`"${q}"`);
    return parts.length > 0 ? parts.join(" • ") : null;
  }, [ratingFilter, textFilter, searchQuery, noteMap]);

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const result: VoiceModel[] = [];

    for (const model of initialModels) {
      const modelMetaMatches =
        !q ||
        model.name.toLowerCase().includes(q) ||
        (model.link ?? "").toLowerCase().includes(q);

      const matchingSamples = model.samples.filter((s) => {
        // Rating filter
        if (ratingFilter === "unrated") {
          if (s.rating !== null) return false;
        } else if (ratingFilter !== "all") {
          const target = Number(ratingFilter);
          if (s.rating === null || Math.abs(s.rating - target) > 1e-9) {
            return false;
          }
        }

        // Text note filter
        if (textFilter === "unlinked") {
          if (s.note_id && noteMap.has(s.note_id)) return false;
        } else if (textFilter !== "all") {
          if (s.note_id !== textFilter) return false;
        }

        // Search query filter
        if (q && !modelMetaMatches) {
          const tags = getSampleTags(s).join(" ").toLowerCase();
          const noteTitle = s.note_id
            ? (noteMap.get(s.note_id)?.title ?? "").toLowerCase()
            : "";
          return (
            s.name.toLowerCase().includes(q) ||
            tags.includes(q) ||
            noteTitle.includes(q)
          );
        }

        return true;
      });

      if (hasSampleFilter) {
        if (matchingSamples.length > 0) {
          result.push({ ...model, samples: matchingSamples });
        }
      } else if (modelMetaMatches || matchingSamples.length > 0) {
        result.push(
          q && !modelMetaMatches ? { ...model, samples: matchingSamples } : model
        );
      }
    }

    return result;
  }, [initialModels, searchQuery, ratingFilter, textFilter, hasSampleFilter, noteMap]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="neu-card-sm flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl text-[var(--accent)]">
            <AudioLines className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)] sm:text-3xl">
              Voice Models Collection
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Kho lưu trữ & nghe thử mẫu giọng nói tổng hợp
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="neu-inset inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[var(--text-secondary)]">
            <Music className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>{initialModels.length} model</span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Sample text notes card */}
      <PublicSampleNotesCard notes={initialNotes} />

      {/* Audio rating column chart banner */}
      <AudioRatingChartBanner
        models={filteredModels}
        isFiltered={isFiltered}
        activeFilterLabel={activeFilterLabel}
        onSelectAudio={handleSelectChartAudio}
      />

      {/* Search bar + 2 filters (Rating & Text) */}
      <section className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên model, mẫu giọng hoặc link nguồn..."
            aria-label="Tìm kiếm Voice Model"
            className="neu-input w-full rounded-2xl py-3 pl-11 pr-10 text-sm"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--text-subtle)] hover:text-[var(--text-main)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          aria-label="Lọc theo mức rating"
          className="neu-input rounded-2xl px-4 py-3 text-sm font-medium text-[var(--text-main)] cursor-pointer"
        >
          <option value="all">Tất cả mức sao</option>
          {RATING_LEVELS.map((lvl) => (
            <option key={lvl} value={String(lvl)}>
              {formatStarValue(lvl)} sao
            </option>
          ))}
          <option value="unrated">Chưa chấm sao</option>
        </select>

        <select
          value={textFilter}
          onChange={(e) => setTextFilter(e.target.value)}
          aria-label="Lọc theo text mẫu"
          className="neu-input max-w-[240px] rounded-2xl px-4 py-3 text-sm font-medium text-[var(--text-main)] cursor-pointer"
        >
          <option value="all">Tất cả text mẫu</option>
          {initialNotes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title}
            </option>
          ))}
          <option value="unlinked">Chưa gắn text</option>
        </select>
      </section>

      {/* Content */}
      {filteredModels.length === 0 ? (
        <div className="neu-card rounded-3xl px-6 py-16 text-center">
          <div className="neu-inset mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--text-subtle)]">
            <AudioLines className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-[var(--text-strong)]">
            {isFiltered
              ? "Không tìm thấy model phù hợp"
              : "Chưa có Voice Model nào"}
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            {isFiltered
              ? "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc."
              : "Danh sách sẽ hiển thị tại đây khi có dữ liệu."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table (3 columns) */}
          <div className="neu-card hidden overflow-hidden rounded-3xl md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[24%]">
                      Tên Model
                    </th>
                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[20%]">
                      Link nguồn
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[56%]">
                      Mẫu giọng & Đánh giá
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {filteredModels.map((model) => (
                    <tr
                      key={model.id}
                      className="transition-colors hover:bg-[var(--surface-hover)]"
                    >
                      <td className="px-6 py-4 align-middle">
                        <div className="font-semibold text-[var(--text-main)] break-words">
                          {model.name}
                        </div>
                      </td>

                      <td className="px-5 py-4 align-middle">
                        {model.link ? (
                          <a
                            href={model.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="neu-button inline-flex max-w-[200px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
                            title={model.link}
                          >
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                              {getDisplayHost(model.link)}
                            </span>
                          </a>
                        ) : (
                          <span className="text-xs text-[var(--text-faint)]">—</span>
                        )}
                      </td>

                      <td className="px-6 py-4 align-middle">
                        {model.samples.length > 0 ? (
                          <div className="space-y-2.5">
                            {model.samples.map((sample) =>
                              sample.url ? (
                                <div
                                  key={sample.id}
                                  id={`sample-row-desktop-${sample.id}`}
                                  className={`flex flex-wrap items-center gap-3 rounded-2xl transition-all duration-300 ${
                                    highlightedSampleId === sample.id
                                      ? "ring-2 ring-[var(--star-filled)] bg-[var(--surface-hover)] p-1.5 -m-1.5"
                                      : ""
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <AudioPlayer
                                      src={sample.url}
                                      gender={sample.gender}
                                      region={sample.region}
                                      noteTitle={
                                        sample.note_id
                                          ? noteMap.get(sample.note_id)?.title ?? null
                                          : null
                                      }
                                      generationTime={
                                        sample.generation_time ?? null
                                      }
                                      generationUnit={
                                        sample.generation_unit ?? null
                                      }
                                      gpu={sample.gpu ?? null}
                                      fileName={sample.name}
                                      fileSize={sample.size}
                                      audioId={`desktop-${sample.id}`}
                                      activeAudioId={activeAudioId}
                                      onActivate={setActiveAudioId}
                                    />
                                  </div>
                                  <StarRating
                                    value={sample.rating ?? null}
                                    readOnly
                                    label={`${model.name} - ${sample.name}`}
                                  />
                                </div>
                              ) : null
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-faint)]">
                            Chưa có mẫu giọng
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="grid gap-4 md:hidden">
            {filteredModels.map((model) => (
              <article
                key={model.id}
                className="neu-card rounded-3xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-semibold text-[var(--text-main)] break-words">
                    {model.name}
                  </h2>
                  {model.link ? (
                    <a
                      href={model.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="neu-button inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[var(--accent-text)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Nguồn
                    </a>
                  ) : null}
                </div>

                {model.samples.length > 0 ? (
                  <div className="space-y-3">
                    {model.samples.map((sample) =>
                      sample.url ? (
                        <div
                          key={sample.id}
                          id={`sample-row-mobile-${sample.id}`}
                          className={`flex flex-col gap-2 rounded-2xl transition-all duration-300 ${
                            highlightedSampleId === sample.id
                              ? "ring-2 ring-[var(--star-filled)] bg-[var(--surface-hover)] p-1.5 -m-1.5"
                              : ""
                          }`}
                        >
                          <AudioPlayer
                            src={sample.url}
                            gender={sample.gender}
                            region={sample.region}
                            noteTitle={
                              sample.note_id
                                ? noteMap.get(sample.note_id)?.title ?? null
                                : null
                            }
                            generationTime={sample.generation_time ?? null}
                            generationUnit={sample.generation_unit ?? null}
                            gpu={sample.gpu ?? null}
                            fileName={sample.name}
                            fileSize={sample.size}
                            audioId={`mobile-${sample.id}`}
                            activeAudioId={activeAudioId}
                            onActivate={setActiveAudioId}
                          />
                          <div className="self-start">
                            <StarRating
                              value={sample.rating ?? null}
                              readOnly
                              label={`${model.name} - ${sample.name}`}
                            />
                          </div>
                        </div>
                      ) : null
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-faint)]">Chưa có mẫu giọng</p>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
