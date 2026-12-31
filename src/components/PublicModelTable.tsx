"use client";

import { useMemo, useState } from "react";
import {
  AudioLines,
  ExternalLink,
  Search,
  X,
  FileText,
  Music,
} from "lucide-react";
import type { SampleNote, VoiceModel } from "@/lib/types";
import { getDisplayHost } from "@/lib/format";
import { AudioPlayer } from "@/components/AudioPlayer";
import { NoteDetailModal } from "@/components/NoteDetailModal";
import { PublicSampleNotesCard } from "@/components/PublicSampleNotesCard";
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
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<{
    title: string;
    note: string;
  } | null>(null);

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return initialModels;
    return initialModels.filter((item) => {
      return (
        item.name.toLowerCase().includes(q) ||
        (item.note ?? "").toLowerCase().includes(q) ||
        (item.link ?? "").toLowerCase().includes(q) ||
        (item.sample_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialModels, searchQuery]);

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

      {/* Search bar */}
      <section className="mb-6">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên model, ghi chú hoặc link nguồn..."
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
      </section>

      {/* Content */}
      {filteredModels.length === 0 ? (
        <div className="neu-card rounded-3xl px-6 py-16 text-center">
          <div className="neu-inset mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--text-subtle)]">
            <AudioLines className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-[var(--text-strong)]">
            {searchQuery
              ? "Không tìm thấy model phù hợp"
              : "Chưa có Voice Model nào"}
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            {searchQuery
              ? "Thử thay đổi từ khóa tìm kiếm khác."
              : "Danh sách sẽ hiển thị tại đây khi có dữ liệu."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table (4 columns) */}
          <div className="neu-card hidden overflow-hidden rounded-3xl md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[22%]">
                      Tên Model
                    </th>
                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[20%]">
                      Link nguồn
                    </th>
                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[30%]">
                      Mẫu giọng
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[28%]">
                      Ghi chú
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

                      <td className="px-5 py-4 align-middle">
                        {model.sample_url || model.sample_female_url ? (
                          <div className="space-y-2">
                            {model.sample_url ? (
                              <AudioPlayer
                                src={model.sample_url}
                                label="Nam"
                                fileName={model.sample_name}
                                fileSize={model.sample_size}
                                audioId={`desktop-male-${model.id}`}
                                activeAudioId={activeAudioId}
                                onActivate={setActiveAudioId}
                              />
                            ) : null}
                            {model.sample_female_url ? (
                              <AudioPlayer
                                src={model.sample_female_url}
                                label="Nữ"
                                fileName={model.sample_female_name}
                                fileSize={model.sample_female_size}
                                audioId={`desktop-female-${model.id}`}
                                activeAudioId={activeAudioId}
                                onActivate={setActiveAudioId}
                              />
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-faint)]">
                            Chưa có mẫu giọng
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 align-middle">
                        {model.note ? (
                          <div className="space-y-1.5">
                            <p className="line-clamp-2 text-sm leading-relaxed text-[var(--text-body)] whitespace-pre-wrap break-words">
                              {model.note}
                            </p>
                            {model.note.length > 75 || model.note.includes("\n") ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedNote({
                                    title: model.name,
                                    note: model.note ?? "",
                                  })
                                }
                                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                              >
                                <FileText className="h-3 w-3" />
                                Xem đầy đủ
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-faint)]">—</span>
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

                {model.sample_url || model.sample_female_url ? (
                  <div className="space-y-2">
                    {model.sample_url ? (
                      <AudioPlayer
                        src={model.sample_url}
                        label="Nam"
                        fileName={model.sample_name}
                        fileSize={model.sample_size}
                        audioId={`mobile-male-${model.id}`}
                        activeAudioId={activeAudioId}
                        onActivate={setActiveAudioId}
                      />
                    ) : null}
                    {model.sample_female_url ? (
                      <AudioPlayer
                        src={model.sample_female_url}
                        label="Nữ"
                        fileName={model.sample_female_name}
                        fileSize={model.sample_female_size}
                        audioId={`mobile-female-${model.id}`}
                        activeAudioId={activeAudioId}
                        onActivate={setActiveAudioId}
                      />
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-faint)]">Chưa có mẫu giọng</p>
                )}

                {model.note ? (
                  <div className="border-t border-[var(--border-divider)] pt-3">
                    <p className="line-clamp-3 text-sm leading-relaxed text-[var(--text-body)] whitespace-pre-wrap break-words">
                      {model.note}
                    </p>
                    {model.note.length > 75 || model.note.includes("\n") ? (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedNote({
                            title: model.name,
                            note: model.note ?? "",
                          })
                        }
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                      >
                        <FileText className="h-3 w-3" />
                        Xem đầy đủ
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </>
      )}

      {selectedNote ? (
        <NoteDetailModal
          title={selectedNote.title}
          note={selectedNote.note}
          onClose={() => setSelectedNote(null)}
        />
      ) : null}
    </div>
  );
}
