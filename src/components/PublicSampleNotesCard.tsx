"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, StickyNote } from "lucide-react";
import type { SampleNote } from "@/lib/types";
import { NoteDetailModal } from "@/components/NoteDetailModal";

interface PublicSampleNotesCardProps {
  notes: SampleNote[];
}

export function PublicSampleNotesCard({ notes }: PublicSampleNotesCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [viewingNote, setViewingNote] = useState<SampleNote | null>(null);

  if (notes.length === 0) {
    return null;
  }

  const handleCopy = async (note: SampleNote) => {
    try {
      await navigator.clipboard.writeText(note.content);
      setCopiedId(note.id);
      setTimeout(() => {
        setCopiedId((current) => (current === note.id ? null : current));
      }, 1500);
    } catch {
      // Fallback if clipboard API unavailable
    }
  };

  return (
    <section className="neu-card mb-6 rounded-3xl px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="neu-inset flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--accent)]">
            <StickyNote className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-main)]">
              Text mẫu để test giọng
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              {notes.length} đoạn mẫu • bấm để xem hoặc sao chép nhanh
            </p>
          </div>
          <span className="ml-auto text-[var(--text-muted)]">
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>
      </div>

      {expanded ? (
        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {notes.map((note) => (
            <div
              key={note.id}
              className="neu-inset flex items-start justify-between gap-2 rounded-2xl px-3.5 py-2.5"
            >
              <button
                type="button"
                onClick={() => setViewingNote(note)}
                className="min-w-0 flex-1 text-left cursor-pointer"
                title="Bấm để xem toàn bộ"
              >
                <p className="truncate text-xs font-semibold text-[var(--text-main)]">
                  {note.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-body)]">
                  {note.content}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleCopy(note)}
                title={copiedId === note.id ? "Đã sao chép" : "Sao chép text mẫu"}
                aria-label={`Sao chép ${note.title}`}
                className="neu-button flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--accent-text)] cursor-pointer"
              >
                {copiedId === note.id ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {viewingNote ? (
        <NoteDetailModal
          title={viewingNote.title}
          note={viewingNote.content}
          onClose={() => setViewingNote(null)}
        />
      ) : null}
    </section>
  );
}
