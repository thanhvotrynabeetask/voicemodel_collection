"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import type { SampleNote } from "@/lib/types";
import { NoteDetailModal } from "@/components/NoteDetailModal";

interface AdminSampleNotesCardProps {
  initialNotes: SampleNote[];
  onUnauthorized: () => void;
  onNotesChange?: (notes: SampleNote[]) => void;
}

export function AdminSampleNotesCard({
  initialNotes,
  onUnauthorized,
  onNotesChange,
}: AdminSampleNotesCardProps) {
  const [notes, setNotes] = useState<SampleNote[]>(initialNotes);
  const [expanded, setExpanded] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [viewingNote, setViewingNote] = useState<SampleNote | null>(null);

  const [editorMode, setEditorMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const openCreate = () => {
    setExpanded(true);
    setEditorMode("create");
    setEditingId(null);
    setTitle("");
    setContent("");
    setError(null);
  };

  const openEdit = (note: SampleNote) => {
    setExpanded(true);
    setEditorMode("edit");
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setError(null);
  };

  const closeEditor = () => {
    if (saving) return;
    setEditorMode(null);
    setEditingId(null);
    setTitle("");
    setContent("");
    setError(null);
  };

  const handleCopy = async (note: SampleNote) => {
    try {
      await navigator.clipboard.writeText(note.content);
      setCopiedId(note.id);
      setTimeout(() => {
        setCopiedId((current) => (current === note.id ? null : current));
      }, 1500);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    if (!trimmedTitle || !trimmedContent) {
      setError("Vui lòng nhập đủ tiêu đề và nội dung đoạn mẫu.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const url =
        editorMode === "edit" && editingId
          ? `/api/notes/${editingId}`
          : "/api/notes";
      const method = editorMode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          content: trimmedContent,
        }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        note?: SampleNote;
        error?: string;
      };

      if (!res.ok || !data.note) {
        setError(data.error || "Không thể lưu ghi chú mẫu.");
        return;
      }

      const saved = data.note;
      const exists = notes.some((n) => n.id === saved.id);
      const next = exists
        ? notes.map((n) => (n.id === saved.id ? saved : n))
        : [saved, ...notes];
      setNotes(next);
      onNotesChange?.(next);
      setEditorMode(null);
      setEditingId(null);
      setTitle("");
      setContent("");
    } catch {
      setError("Lỗi kết nối máy chủ khi lưu ghi chú mẫu.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Không thể xóa ghi chú mẫu.");
        return;
      }
      const next = notes.filter((n) => n.id !== id);
      setNotes(next);
      onNotesChange?.(next);
      if (editingId === id) {
        closeEditor();
      }
    } catch {
      setError("Lỗi kết nối máy chủ khi xóa ghi chú mẫu.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    noteId: string
  ) => {
    if (notes.length <= 1 || reordering) {
      e.preventDefault();
      return;
    }
    setDraggedId(noteId);
    setReorderError(null);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", noteId);
  };

  const handleDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    if (!draggedId || draggedId === targetId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverId !== targetId) {
      setDragOverId(targetId);
    }
  };

  const handleDragLeave = (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    // Only clear when actually leaving the card (not moving into child elements)
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverId((current) => (current === targetId ? null : current));
    }
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleDrop = async (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    e.preventDefault();
    const sourceId = draggedId || e.dataTransfer.getData("text/plain");
    setDraggedId(null);
    setDragOverId(null);

    if (!sourceId || sourceId === targetId || reordering) return;

    const fromIndex = notes.findIndex((n) => n.id === sourceId);
    const toIndex = notes.findIndex((n) => n.id === targetId);
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

    const previous = notes;
    const next = [...notes];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);

    // Optimistic reorder + sync parent dropdowns immediately
    setNotes(next);
    onNotesChange?.(next);
    setReordering(true);
    setReorderError(null);

    try {
      const res = await fetch("/api/notes/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: next.map((n) => n.id) }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        notes?: SampleNote[];
        error?: string;
      };

      if (!res.ok || !Array.isArray(data.notes)) {
        setNotes(previous);
        onNotesChange?.(previous);
        setReorderError(data.error || "Không thể lưu thứ tự ghi chú mẫu.");
        return;
      }

      setNotes(data.notes);
      onNotesChange?.(data.notes);
    } catch {
      setNotes(previous);
      onNotesChange?.(previous);
      setReorderError("Lỗi kết nối máy chủ khi lưu thứ tự ghi chú.");
    } finally {
      setReordering(false);
    }
  };

  return (
    <section className="neu-card mb-6 rounded-3xl px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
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
              {notes.length} đoạn mẫu •{" "}
              {notes.length > 1
                ? "kéo thả để sắp xếp vị trí"
                : "lưu gọn các câu text hay dùng để sample"}
              {reordering ? (
                <span className="ml-2 inline-flex items-center gap-1 font-medium text-[var(--accent)]">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Đang lưu thứ tự...
                </span>
              ) : null}
            </p>
          </div>
          <span className="ml-2 text-[var(--text-muted)]">
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={openCreate}
          className="neu-button inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Thêm note
        </button>
      </div>

      {editorMode ? (
        <form
          onSubmit={handleSave}
          className="neu-inset mt-3.5 space-y-2.5 rounded-2xl p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-strong)]">
              {editorMode === "create"
                ? "Thêm đoạn text mẫu mới"
                : "Sửa đoạn text mẫu"}
            </span>
            <button
              type="button"
              onClick={closeEditor}
              disabled={saving}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer disabled:opacity-50"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="Tiêu đề ngắn (ví dụ: Mẫu tiếng Việt số + cảm xúc)"
            className="neu-input w-full rounded-xl px-3 py-2 text-xs"
          />
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={5000}
            placeholder="Dán đoạn text dùng để sample giọng nói..."
            className="neu-input w-full resize-y rounded-xl px-3 py-2 text-xs leading-relaxed"
          />
          {error ? (
            <p className="flex items-center gap-1.5 text-xs text-[var(--danger)]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeEditor}
              disabled={saving}
              className="neu-button rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="neu-button-accent inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              Lưu
            </button>
          </div>
        </form>
      ) : null}

      {reorderError ? (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {reorderError}
        </p>
      ) : null}

      {expanded ? (
        notes.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            Chưa có đoạn text mẫu nào. Nhấn &ldquo;Thêm note&rdquo; để lưu lại các
            câu thường dùng khi test giọng.
          </p>
        ) : (
          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {notes.map((note) => {
              const isDragging = draggedId === note.id;
              const isDragOver = dragOverId === note.id && draggedId !== note.id;
              const canDrag = notes.length > 1 && !reordering;

              return (
                <div
                  key={note.id}
                  draggable={canDrag}
                  onDragStart={(e) => handleDragStart(e, note.id)}
                  onDragOver={(e) => handleDragOver(e, note.id)}
                  onDragLeave={(e) => handleDragLeave(e, note.id)}
                  onDrop={(e) => handleDrop(e, note.id)}
                  onDragEnd={handleDragEnd}
                  className={`neu-inset flex flex-col justify-between gap-2 rounded-2xl px-3.5 py-2.5 transition-all duration-150 ${
                    canDrag ? "cursor-grab active:cursor-grabbing" : ""
                  } ${isDragging ? "opacity-45 scale-[0.98]" : ""} ${
                    isDragOver
                      ? "ring-2 ring-[var(--accent)] bg-[var(--surface-hover)] scale-[1.01]"
                      : ""
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {notes.length > 1 ? (
                      <span
                        className="mt-0.5 shrink-0 text-[var(--text-subtle)] hover:text-[var(--text-main)]"
                        title="Kéo thả để sắp xếp"
                        aria-hidden="true"
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>
                    ) : null}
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
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(note)}
                      title={copiedId === note.id ? "Đã sao chép" : "Sao chép"}
                      className="neu-button flex h-7 w-7 items-center justify-center rounded-lg text-[var(--accent-text)] cursor-pointer"
                    >
                      {copiedId === note.id ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      title="Sửa note"
                      className="neu-button flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(note.id)}
                      disabled={deletingId === note.id}
                      title="Xóa note"
                      className="neu-button flex h-7 w-7 items-center justify-center rounded-lg text-[var(--danger)] cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === note.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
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
