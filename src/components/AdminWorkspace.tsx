"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AudioLines,
  ClipboardCheck,
  ExternalLink,
  Eye,
  GripVertical,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { EvalFormSummary, SampleNote, VoiceModel } from "@/lib/types";
import { getDisplayHost, getSampleTags, RATING_LEVELS, formatStarValue } from "@/lib/format";
import { AudioPlayer } from "@/components/AudioPlayer";
import { AudioRatingChartBanner } from "@/components/AudioRatingChartBanner";
import { ModelFormModal } from "@/components/ModelFormModal";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { PinGate } from "@/components/PinGate";
import { AdminSampleNotesCard } from "@/components/AdminSampleNotesCard";
import { EvalTab } from "@/components/EvalTab";
import { StarRating } from "@/components/StarRating";
import { ThemeToggle } from "@/components/ThemeToggle";

interface AdminWorkspaceProps {
  initialModels: VoiceModel[];
  initialNotes: SampleNote[];
  initialEvals: EvalFormSummary[];
}

export function AdminWorkspace({
  initialModels,
  initialNotes,
  initialEvals,
}: AdminWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"models" | "evals">("models");
  const [models, setModels] = useState<VoiceModel[]>(initialModels);
  const [notes, setNotes] = useState<SampleNote[]>(initialNotes);
  const [searchQuery, setSearchQuery] = useState("");
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [textFilter, setTextFilter] = useState<string>("all");
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);

  const noteMap = useMemo(
    () => new Map(notes.map((n) => [n.id, n])),
    [notes]
  );

  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<
    string | null
  >(null);

  const [formState, setFormState] = useState<{
    mode: "create" | "edit";
    model?: VoiceModel | null;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VoiceModel | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [savingRatingKeys, setSavingRatingKeys] = useState<Record<string, boolean>>({});
  const [reorderingModelIds, setReorderingModelIds] = useState<Record<string, boolean>>({});
  const [draggedSample, setDraggedSample] = useState<{
    modelId: string;
    sampleId: string;
  } | null>(null);
  const [dragOverSample, setDragOverSample] = useState<{
    modelId: string;
    sampleId: string;
  } | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [highlightedSampleId, setHighlightedSampleId] = useState<string | null>(
    null
  );
  const highlightTimerRef = useRef<number | null>(null);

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

    for (const model of models) {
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
  }, [models, searchQuery, ratingFilter, textFilter, hasSampleFilter, noteMap]);

  const handleSampleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    modelId: string,
    sampleId: string,
    totalCount: number
  ) => {
    if (totalCount <= 1 || reorderingModelIds[modelId]) {
      e.preventDefault();
      return;
    }
    setDraggedSample({ modelId, sampleId });
    setRatingError(null);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `${modelId}:${sampleId}`);
  };

  const handleSampleDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    modelId: string,
    sampleId: string
  ) => {
    if (
      !draggedSample ||
      draggedSample.modelId !== modelId ||
      draggedSample.sampleId === sampleId
    ) {
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (
      dragOverSample?.modelId !== modelId ||
      dragOverSample?.sampleId !== sampleId
    ) {
      setDragOverSample({ modelId, sampleId });
    }
  };

  const handleSampleDragLeave = (
    e: React.DragEvent<HTMLDivElement>,
    modelId: string,
    sampleId: string
  ) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverSample((curr) =>
        curr?.modelId === modelId && curr?.sampleId === sampleId ? null : curr
      );
    }
  };

  const handleSampleDragEnd = () => {
    setDraggedSample(null);
    setDragOverSample(null);
  };

  const handleSampleDrop = async (
    e: React.DragEvent<HTMLDivElement>,
    modelId: string,
    targetSampleId: string
  ) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData("text/plain");
    const [rawModelId, rawSampleId] = raw ? raw.split(":") : ["", ""];
    const sourceModelId = draggedSample?.modelId || rawModelId;
    const sourceSampleId = draggedSample?.sampleId || rawSampleId;

    setDraggedSample(null);
    setDragOverSample(null);

    if (
      !sourceModelId ||
      !sourceSampleId ||
      sourceModelId !== modelId ||
      sourceSampleId === targetSampleId ||
      reorderingModelIds[modelId]
    ) {
      return;
    }

    // Always reorder inside the FULL model samples array (safe even when filters are active)
    const fullModel = models.find((m) => m.id === modelId);
    if (!fullModel) return;

    const fromIdx = fullModel.samples.findIndex((s) => s.id === sourceSampleId);
    const toIdx = fullModel.samples.findIndex((s) => s.id === targetSampleId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const prevSamples = fullModel.samples;
    const nextSamples = [...fullModel.samples];
    const [moved] = nextSamples.splice(fromIdx, 1);
    nextSamples.splice(toIdx, 0, moved);

    setReorderingModelIds((prev) => ({ ...prev, [modelId]: true }));
    setRatingError(null);

    // Optimistic update in-place
    setModels((prev) =>
      prev.map((m) => (m.id === modelId ? { ...m, samples: nextSamples } : m))
    );

    const nextSamplesPayload = nextSamples.map(({ url: _url, ...s }) => s);

    try {
      const res = await fetch(`/api/models/${modelId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ samples: nextSamplesPayload }),
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        model?: VoiceModel;
        error?: string;
      };

      if (!res.ok || !data.model) {
        throw new Error(data.error || "Không thể lưu thứ tự mẫu giọng.");
      }

      setModels((prev) =>
        prev.map((m) => (m.id === modelId ? data.model! : m))
      );
    } catch (err) {
      setModels((prev) =>
        prev.map((m) => (m.id === modelId ? { ...m, samples: prevSamples } : m))
      );
      setRatingError(
        err instanceof Error
          ? err.message
          : "Lỗi kết nối khi lưu thứ tự mẫu giọng."
      );
    } finally {
      setReorderingModelIds((prev) => {
        const next = { ...prev };
        delete next[modelId];
        return next;
      });
    }
  };

  const handleRateSample = async (
    modelId: string,
    sampleId: string,
    nextRating: number | null
  ) => {
    const targetModel = models.find((m) => m.id === modelId);
    if (!targetModel) return;
    const targetSample = targetModel.samples.find((s) => s.id === sampleId);
    if (!targetSample) return;

    const key = `${modelId}:${sampleId}`;
    const prevRating = targetSample.rating ?? null;
    setRatingError(null);
    setSavingRatingKeys((prev) => ({ ...prev, [key]: true }));

    // Optimistic update so the star control and column chart update immediately
    setModels((prev) =>
      prev.map((m) =>
        m.id === modelId
          ? {
              ...m,
              samples: m.samples.map((s) =>
                s.id === sampleId ? { ...s, rating: nextRating } : s
              ),
            }
          : m
      )
    );

    const nextSamplesPayload = targetModel.samples.map(({ url: _url, ...s }) =>
      s.id === sampleId ? { ...s, rating: nextRating } : s
    );

    try {
      const res = await fetch(`/api/models/${modelId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ samples: nextSamplesPayload }),
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        model?: VoiceModel;
        error?: string;
      };

      if (!res.ok || !data.model) {
        throw new Error(data.error || "Không thể lưu đánh giá sao.");
      }

      // Sync with server response in-place (avoid jumping row order while rating)
      setModels((prev) =>
        prev.map((m) => (m.id === modelId ? data.model! : m))
      );
    } catch (err) {
      // Rollback optimistic update on failure
      setModels((prev) =>
        prev.map((m) =>
          m.id === modelId
            ? {
                ...m,
                samples: m.samples.map((s) =>
                  s.id === sampleId ? { ...s, rating: prevRating } : s
                ),
              }
            : m
        )
      );
      setRatingError(
        err instanceof Error
          ? err.message
          : "Lỗi kết nối khi lưu đánh giá sao."
      );
    } finally {
      setSavingRatingKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleUnauthorized = () => {
    setFormState(null);
    setDeleteTarget(null);
    setSessionExpiredMessage(
      "Phiên đăng nhập đã hết hạn. Vui lòng nhập lại mã PIN."
    );
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setLoggingOut(false);
      router.refresh();
    }
  };

  const handleSaved = (saved: VoiceModel) => {
    setModels((prev) => {
      const exists = prev.some((m) => m.id === saved.id);
      if (exists) {
        return [saved, ...prev.filter((m) => m.id !== saved.id)];
      }
      return [saved, ...prev];
    });
    setFormState(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/models/${deleteTarget.id}`, {
        method: "DELETE",
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setDeleteError(data.error || "Không thể xóa model.");
        return;
      }

      setModels((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      if (activeAudioId === deleteTarget.id) {
        setActiveAudioId(null);
      }
      setDeleteTarget(null);
    } catch {
      setDeleteError("Lỗi kết nối máy chủ khi xóa model.");
    } finally {
      setDeleting(false);
    }
  };

  if (sessionExpiredMessage) {
    return (
      <PinGate
        message={sessionExpiredMessage}
        onSuccess={() => {
          setSessionExpiredMessage(null);
          router.refresh();
        }}
      />
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="neu-card-sm flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl text-[var(--accent)]">
            <AudioLines className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)] sm:text-3xl">
              Quản lý Voice Models
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Chế độ quản trị • {models.length} model trong kho
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ThemeToggle />
          <Link
            href="/"
            className="neu-button inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)]"
          >
            <Eye className="h-3.5 w-3.5 text-[var(--accent)]" />
            Xem bản công khai
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="neu-button inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-medium text-[var(--accent-soft-text)] cursor-pointer disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất
          </button>
        </div>
      </header>

      {/* Mode Tabs */}
      <nav className="mb-6 flex items-center gap-2.5" aria-label="Chuyển tab quản trị">
        <button
          type="button"
          onClick={() => setActiveTab("models")}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold cursor-pointer ${
            activeTab === "models"
              ? "neu-button-accent"
              : "neu-button text-[var(--text-secondary)]"
          }`}
        >
          <AudioLines className="h-4 w-4" />
          Danh sách Model
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("evals")}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold cursor-pointer ${
            activeTab === "evals"
              ? "neu-button-accent"
              : "neu-button text-[var(--text-secondary)]"
          }`}
        >
          <ClipboardCheck className="h-4 w-4" />
          Chấm điểm (Evals)
          {initialEvals.length > 0 ? (
            <span className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] tabular-nums">
              {initialEvals.length}
            </span>
          ) : null}
        </button>
      </nav>

      {activeTab === "evals" ? (
        <EvalTab
          initialForms={initialEvals}
          availableModels={models}
          onUnauthorized={handleUnauthorized}
        />
      ) : (
        <>
      {/* Sample text notes card */}
      <AdminSampleNotesCard
        initialNotes={initialNotes}
        onUnauthorized={handleUnauthorized}
        onNotesChange={setNotes}
      />

      {/* Audio rating column chart banner */}
      <AudioRatingChartBanner
        models={filteredModels}
        isFiltered={isFiltered}
        activeFilterLabel={activeFilterLabel}
        onSelectAudio={handleSelectChartAudio}
      />

      {/* Toolbar: Search bar + 2 filters (Rating & Text) + Add button */}
      <section className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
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
            {notes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
            <option value="unlinked">Chưa gắn text</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setFormState({ mode: "create", model: null })}
          className="neu-button-accent inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Thêm model
        </button>
      </section>

      {ratingError ? (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-[var(--danger-soft)] px-4 py-2.5 text-xs font-medium text-[var(--danger)]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {ratingError}
          </span>
          <button
            type="button"
            onClick={() => setRatingError(null)}
            aria-label="Đóng thông báo lỗi"
            className="rounded-full p-1 hover:opacity-80 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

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
              : 'Nhấn "Thêm model" để bắt đầu lưu trữ.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="neu-card hidden overflow-hidden rounded-3xl md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[21%]">
                      Tên Model
                    </th>
                    <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[16%]">
                      Link nguồn
                    </th>
                    <th className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[51%]">
                      Mẫu giọng & Đánh giá
                    </th>
                    <th className="px-5 py-4 text-right text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] w-[12%]">
                      Thao tác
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

                      <td className="px-4 py-4 align-middle">
                        {model.link ? (
                          <a
                            href={model.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="neu-button inline-flex max-w-[175px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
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

                      <td className="px-4 py-4 align-middle">
                        {model.samples.length > 0 ? (
                          <div className="space-y-2.5">
                            {model.samples.map((sample) => {
                              if (!sample.url) return null;
                              const canDrag =
                                model.samples.length > 1 &&
                                !reorderingModelIds[model.id];
                              const isDragging =
                                draggedSample?.modelId === model.id &&
                                draggedSample?.sampleId === sample.id;
                              const isDragOver =
                                dragOverSample?.modelId === model.id &&
                                dragOverSample?.sampleId === sample.id &&
                                draggedSample?.sampleId !== sample.id;

                              return (
                                <div
                                  key={sample.id}
                                  id={`sample-row-desktop-${sample.id}`}
                                  draggable={canDrag}
                                  onDragStart={(e) =>
                                    handleSampleDragStart(
                                      e,
                                      model.id,
                                      sample.id,
                                      model.samples.length
                                    )
                                  }
                                  onDragOver={(e) =>
                                    handleSampleDragOver(e, model.id, sample.id)
                                  }
                                  onDragLeave={(e) =>
                                    handleSampleDragLeave(
                                      e,
                                      model.id,
                                      sample.id
                                    )
                                  }
                                  onDrop={(e) =>
                                    handleSampleDrop(e, model.id, sample.id)
                                  }
                                  onDragEnd={handleSampleDragEnd}
                                  className={`flex flex-wrap items-center gap-2.5 rounded-2xl transition-all duration-200 ${
                                    canDrag
                                      ? "cursor-grab active:cursor-grabbing"
                                      : ""
                                  } ${
                                    isDragging ? "opacity-45 scale-[0.98]" : ""
                                  } ${
                                    isDragOver
                                      ? "ring-2 ring-[var(--accent)] bg-[var(--surface-hover)] p-1.5 -m-1.5"
                                      : highlightedSampleId === sample.id
                                        ? "ring-2 ring-[var(--star-filled)] bg-[var(--surface-hover)] p-1.5 -m-1.5"
                                        : ""
                                  }`}
                                >
                                  {model.samples.length > 1 ? (
                                    <span
                                      className="shrink-0 text-[var(--text-subtle)] hover:text-[var(--text-main)]"
                                      title="Kéo thả để sắp xếp mẫu giọng"
                                      aria-hidden="true"
                                    >
                                      <GripVertical className="h-4 w-4" />
                                    </span>
                                  ) : null}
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
                                    saving={Boolean(
                                      savingRatingKeys[`${model.id}:${sample.id}`]
                                    )}
                                    label={`${model.name} - ${sample.name}`}
                                    onChange={(next) =>
                                      handleRateSample(model.id, sample.id, next)
                                    }
                                  />
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-faint)]">
                            Chưa có mẫu giọng
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 align-middle">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setFormState({ mode: "edit", model })
                            }
                            aria-label={`Sửa ${model.name}`}
                            title="Sửa"
                            className="neu-button flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(model);
                            }}
                            aria-label={`Xóa ${model.name}`}
                            title="Xóa"
                            className="neu-button flex h-9 w-9 items-center justify-center rounded-xl text-[var(--danger)] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFormState({ mode: "edit", model })}
                      aria-label={`Sửa ${model.name}`}
                      className="neu-button flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-secondary)] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(model);
                      }}
                      aria-label={`Xóa ${model.name}`}
                      className="neu-button flex h-8 w-8 items-center justify-center rounded-xl text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {model.link ? (
                  <a
                    href={model.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="neu-button inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--accent-text)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {getDisplayHost(model.link)}
                  </a>
                ) : null}

                {model.samples.length > 0 ? (
                  <div className="space-y-3">
                    {model.samples.map((sample) => {
                      if (!sample.url) return null;
                      const canDrag =
                        model.samples.length > 1 &&
                        !reorderingModelIds[model.id];
                      const isDragging =
                        draggedSample?.modelId === model.id &&
                        draggedSample?.sampleId === sample.id;
                      const isDragOver =
                        dragOverSample?.modelId === model.id &&
                        dragOverSample?.sampleId === sample.id &&
                        draggedSample?.sampleId !== sample.id;

                      return (
                        <div
                          key={sample.id}
                          id={`sample-row-mobile-${sample.id}`}
                          draggable={canDrag}
                          onDragStart={(e) =>
                            handleSampleDragStart(
                              e,
                              model.id,
                              sample.id,
                              model.samples.length
                            )
                          }
                          onDragOver={(e) =>
                            handleSampleDragOver(e, model.id, sample.id)
                          }
                          onDragLeave={(e) =>
                            handleSampleDragLeave(e, model.id, sample.id)
                          }
                          onDrop={(e) =>
                            handleSampleDrop(e, model.id, sample.id)
                          }
                          onDragEnd={handleSampleDragEnd}
                          className={`flex flex-col gap-2 rounded-2xl transition-all duration-200 ${
                            canDrag ? "cursor-grab active:cursor-grabbing" : ""
                          } ${isDragging ? "opacity-45 scale-[0.98]" : ""} ${
                            isDragOver
                              ? "ring-2 ring-[var(--accent)] bg-[var(--surface-hover)] p-1.5 -m-1.5"
                              : highlightedSampleId === sample.id
                                ? "ring-2 ring-[var(--star-filled)] bg-[var(--surface-hover)] p-1.5 -m-1.5"
                                : ""
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            {model.samples.length > 1 ? (
                              <span
                                className="mt-3 shrink-0 text-[var(--text-subtle)]"
                                title="Kéo thả để sắp xếp mẫu giọng"
                                aria-hidden="true"
                              >
                                <GripVertical className="h-4 w-4" />
                              </span>
                            ) : null}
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
                                generationTime={sample.generation_time ?? null}
                                generationUnit={sample.generation_unit ?? null}
                                gpu={sample.gpu ?? null}
                                fileName={sample.name}
                                fileSize={sample.size}
                                audioId={`mobile-${sample.id}`}
                                activeAudioId={activeAudioId}
                                onActivate={setActiveAudioId}
                              />
                            </div>
                          </div>
                          <div className={model.samples.length > 1 ? "self-start pl-6" : "self-start"}>
                            <StarRating
                              value={sample.rating ?? null}
                              saving={Boolean(
                                savingRatingKeys[`${model.id}:${sample.id}`]
                              )}
                              label={`${model.name} - ${sample.name}`}
                              onChange={(next) =>
                                handleRateSample(model.id, sample.id, next)
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-faint)]">Chưa có mẫu giọng</p>
                )}
              </article>
            ))}
          </div>
        </>
      )}

        </>
      )}

      {formState ? (
        <ModelFormModal
          mode={formState.mode}
          initialModel={formState.model}
          availableNotes={notes}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
          onUnauthorized={handleUnauthorized}
        />
      ) : null}

      {deleteTarget ? (
        <DeleteConfirmModal
          modelName={deleteTarget.name}
          deleting={deleting}
          error={deleteError}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      ) : null}
    </div>
  );
}
