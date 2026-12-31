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
import type { VoiceModel } from "@/lib/types";
import { getDisplayHost } from "@/lib/format";
import { AudioPlayer } from "@/components/AudioPlayer";
import { NoteDetailModal } from "@/components/NoteDetailModal";

interface PublicModelTableProps {
  initialModels: VoiceModel[];
}

export function PublicModelTable({ initialModels }: PublicModelTableProps) {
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
          <div className="neu-card-sm flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl text-[#b8653f]">
            <AudioLines className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#332c25] sm:text-3xl">
              Voice Models Collection
            </h1>
            <p className="mt-1 text-sm text-[#6e6357]">
              Kho lưu trữ & nghe thử mẫu giọng nói tổng hợp
            </p>
          </div>
        </div>

        <div className="neu-inset inline-flex self-start items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[#5c5145] sm:self-auto">
          <Music className="h-3.5 w-3.5 text-[#b8653f]" />
          <span>{initialModels.length} model</span>
        </div>
      </header>

      {/* Search bar */}
      <section className="mb-6">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#837769]" />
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
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#837769] hover:text-[#332c25] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </section>

      {/* Content */}
      {filteredModels.length === 0 ? (
        <div className="neu-card rounded-3xl px-6 py-16 text-center">
          <div className="neu-inset mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-[#a18c78]">
            <AudioLines className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-[#3d352d]">
            {searchQuery
              ? "Không tìm thấy model phù hợp"
              : "Chưa có Voice Model nào"}
          </h2>
          <p className="mt-1.5 text-sm text-[#6e6357]">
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
                  <tr className="border-b border-[#dfd6c8]">
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[#6e6357] w-[22%]">
                      Tên Model
                    </th>
                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[#6e6357] w-[20%]">
                      Link nguồn
                    </th>
                    <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-[#6e6357] w-[30%]">
                      Mẫu giọng
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[#6e6357] w-[28%]">
                      Ghi chú
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4dbce]">
                  {filteredModels.map((model) => (
                    <tr
                      key={model.id}
                      className="transition-colors hover:bg-[#f4efe7]/65"
                    >
                      <td className="px-6 py-4 align-middle">
                        <div className="font-semibold text-[#332c25] break-words">
                          {model.name}
                        </div>
                      </td>

                      <td className="px-5 py-4 align-middle">
                        {model.link ? (
                          <a
                            href={model.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="neu-button inline-flex max-w-[200px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[#8f4c2d]"
                            title={model.link}
                          >
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                              {getDisplayHost(model.link)}
                            </span>
                          </a>
                        ) : (
                          <span className="text-xs text-[#9a8e81]">—</span>
                        )}
                      </td>

                      <td className="px-5 py-4 align-middle">
                        {model.sample_url ? (
                          <AudioPlayer
                            src={model.sample_url}
                            fileName={model.sample_name}
                            fileSize={model.sample_size}
                            audioId={model.id}
                            activeAudioId={activeAudioId}
                            onActivate={setActiveAudioId}
                          />
                        ) : (
                          <span className="text-xs text-[#9a8e81]">
                            Chưa có mẫu giọng
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 align-middle">
                        {model.note ? (
                          <div className="space-y-1.5">
                            <p className="line-clamp-2 text-sm leading-relaxed text-[#4f453b] whitespace-pre-wrap break-words">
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
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#b8653f] hover:underline cursor-pointer"
                              >
                                <FileText className="h-3 w-3" />
                                Xem đầy đủ
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-[#9a8e81]">—</span>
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
                  <h2 className="text-base font-semibold text-[#332c25] break-words">
                    {model.name}
                  </h2>
                  {model.link ? (
                    <a
                      href={model.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="neu-button inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#8f4c2d]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Nguồn
                    </a>
                  ) : null}
                </div>

                {model.sample_url ? (
                  <AudioPlayer
                    src={model.sample_url}
                    fileName={model.sample_name}
                    fileSize={model.sample_size}
                    audioId={model.id}
                    activeAudioId={activeAudioId}
                    onActivate={setActiveAudioId}
                  />
                ) : (
                  <p className="text-xs text-[#9a8e81]">Chưa có mẫu giọng</p>
                )}

                {model.note ? (
                  <div className="border-t border-[#e1d8cb] pt-3">
                    <p className="line-clamp-3 text-sm leading-relaxed text-[#4f453b] whitespace-pre-wrap break-words">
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
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#b8653f] hover:underline cursor-pointer"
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
