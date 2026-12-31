"use client";

import { useEffect } from "react";
import { X, FileText } from "lucide-react";

interface NoteDetailModalProps {
  title: string;
  note: string;
  onClose: () => void;
}

export function NoteDetailModal({ title, note, onClose }: NoteDetailModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-bg)] backdrop-blur-[3px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-modal-title"
    >
      <div
        className="neu-card w-full max-w-lg rounded-3xl p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="neu-inset flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--accent)]">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
                Ghi chú đầy đủ
              </p>
              <h2
                id="note-modal-title"
                className="truncate text-lg font-semibold text-[var(--text-main)]"
              >
                {title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ghi chú"
            className="neu-button flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="neu-inset rounded-2xl p-4 max-h-[60vh] overflow-y-auto">
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-strong)]">
            {note}
          </p>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="neu-button rounded-xl px-5 py-2 text-sm font-medium text-[var(--text-strong)] cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
