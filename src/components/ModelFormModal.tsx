"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Upload,
  Loader2,
  Trash2,
  FileAudio,
  AlertCircle,
  GripVertical,
  Plus,
} from "lucide-react";
import type {
  SampleGender,
  SampleNote,
  SampleRegion,
  SampleTimeUnit,
  VoiceModel,
  VoiceSampleItem,
} from "@/lib/types";
import { formatFileSize } from "@/lib/format";
import { StarRating } from "@/components/StarRating";

interface ModelFormModalProps {
  mode: "create" | "edit";
  initialModel?: VoiceModel | null;
  availableNotes: SampleNote[];
  onClose: () => void;
  onSaved: (model: VoiceModel) => void;
  onUnauthorized: () => void;
}

interface EditableSample {
  id: string;
  key?: string; // present when already uploaded to Neon Storage
  file?: File; // present for newly added local files
  name: string;
  mime: string | null;
  size: number | null;
  gender: SampleGender | null;
  region: SampleRegion | null;
  rating: number | null;
  note_id: string | null;
  generation_time: string;
  generation_unit: SampleTimeUnit | "";
  gpu: string;
  progress: number | null;
}

const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = ".mp3,.wav,.ogg,.m4a,.flac,.webm,audio/*";
const ALLOWED_EXT_SET = new Set(["mp3", "wav", "ogg", "m4a", "flac", "webm"]);

function getExt(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx === -1) return "";
  return name.slice(idx + 1).toLowerCase();
}

function validateAudioFile(file: File): string | null {
  if (file.size <= 0) return `File "${file.name}" rỗng.`;
  if (file.size > MAX_AUDIO_SIZE_BYTES) {
    return `File "${file.name}" vượt quá giới hạn tối đa 50 MB.`;
  }
  const ext = getExt(file.name);
  if (!file.type.startsWith("audio/") && !ALLOWED_EXT_SET.has(ext)) {
    return `File "${file.name}" không đúng định dạng (.mp3, .wav, .ogg, .m4a, .flac, .webm).`;
  }
  return null;
}

function makeTempId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `s_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function uploadWithProgress(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Tải file lên thất bại (HTTP ${xhr.status}).`));
      }
    });

    xhr.addEventListener("error", () => {
      reject(
        new Error(
          "Lỗi mạng hoặc CORS khi tải file lên Neon Object Storage."
        )
      );
    });

    xhr.addEventListener("abort", () => {
      reject(new Error("Quá trình tải file đã bị hủy."));
    });

    xhr.send(file);
  });
}

export function ModelFormModal({
  mode,
  initialModel,
  availableNotes,
  onClose,
  onSaved,
  onUnauthorized,
}: ModelFormModalProps) {
  const [name, setName] = useState(initialModel?.name ?? "");
  const [link, setLink] = useState(initialModel?.link ?? "");
  const [note, setNote] = useState(initialModel?.note ?? "");
  const [samples, setSamples] = useState<EditableSample[]>(() =>
    (initialModel?.samples ?? []).map((s) => ({
      id: s.id,
      key: s.key,
      name: s.name,
      mime: s.mime,
      size: s.size,
      gender: s.gender,
      region: s.region,
      rating: s.rating ?? null,
      note_id: s.note_id ?? null,
      generation_time:
        typeof s.generation_time === "number" && s.generation_time > 0
          ? String(s.generation_time)
          : "",
      generation_unit: s.generation_unit ?? "",
      gpu: s.gpu ?? "",
      progress: null,
    }))
  );

  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draggedSampleId, setDraggedSampleId] = useState<string | null>(null);
  const [dragOverSampleId, setDragOverSampleId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const validNew: EditableSample[] = [];
    for (const file of files) {
      const err = validateAudioFile(file);
      if (err) {
        setError(err);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
      validNew.push({
        id: makeTempId(),
        file,
        name: file.name,
        mime: file.type || null,
        size: file.size,
        gender: null,
        region: null,
        rating: null,
        note_id: null,
        generation_time: "",
        generation_unit: "",
        gpu: "",
        progress: null,
      });
    }

    setError(null);
    setSamples((prev) => [...prev, ...validNew]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const updateSampleTag = (
    id: string,
    patch: Partial<
      Pick<
        EditableSample,
        | "name"
        | "gender"
        | "region"
        | "rating"
        | "note_id"
        | "generation_time"
        | "generation_unit"
        | "gpu"
      >
    >
  ) => {
    setSamples((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const removeSample = (id: string) => {
    setSamples((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSampleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    sampleId: string
  ) => {
    if (samples.length <= 1 || submitting) {
      e.preventDefault();
      return;
    }
    setDraggedSampleId(sampleId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", sampleId);
  };

  const handleSampleDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    if (!draggedSampleId || draggedSampleId === targetId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverSampleId !== targetId) {
      setDragOverSampleId(targetId);
    }
  };

  const handleSampleDragLeave = (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverSampleId((curr) => (curr === targetId ? null : curr));
    }
  };

  const handleSampleDrop = (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    e.preventDefault();
    const sourceId = draggedSampleId || e.dataTransfer.getData("text/plain");
    setDraggedSampleId(null);
    setDragOverSampleId(null);
    if (!sourceId || sourceId === targetId || submitting) return;

    setSamples((prev) => {
      const fromIdx = prev.findIndex((s) => s.id === sourceId);
      const toIdx = prev.findIndex((s) => s.id === targetId);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleSampleDragEnd = () => {
    setDraggedSampleId(null);
    setDragOverSampleId(null);
  };

  const parseSampleGenerationTime = (
    sample: EditableSample
  ):
    | { ok: true; time: number | null; unit: SampleTimeUnit | null }
    | { ok: false; error: string } => {
    const raw = sample.generation_time.trim().replace(",", ".");
    const unit = sample.generation_unit;

    if (!raw && !unit) {
      return { ok: true, time: null, unit: null };
    }

    if (raw && !unit) {
      return {
        ok: false,
        error: `Vui lòng chọn đơn vị thời gian (giây, phút hoặc giờ) cho "${sample.name}".`,
      };
    }

    if (!raw && unit) {
      return {
        ok: false,
        error: `Vui lòng nhập thời gian tạo hoặc bỏ chọn đơn vị cho "${sample.name}".`,
      };
    }

    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0 || num > 999999) {
      return {
        ok: false,
        error: `Thời gian tạo audio của "${sample.name}" phải lớn hơn 0 và hợp lệ.`,
      };
    }

    return { ok: true, time: num, unit: unit as SampleTimeUnit };
  };

  const uploadSingleFile = async (
    sample: EditableSample,
    gen: { time: number | null; unit: SampleTimeUnit | null }
  ): Promise<VoiceSampleItem | null> => {
    if (!sample.file) return null;

    setStatusText(`Đang chuẩn bị tải "${sample.name}"...`);
    const presignRes = await fetch("/api/storage/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: sample.file.name,
        contentType: sample.file.type,
        size: sample.file.size,
      }),
    });

    if (presignRes.status === 401) {
      onUnauthorized();
      return null;
    }

    const presignData = (await presignRes.json().catch(() => ({}))) as {
      uploadUrl?: string;
      objectKey?: string;
      contentType?: string;
      error?: string;
    };

    if (
      !presignRes.ok ||
      !presignData.uploadUrl ||
      !presignData.objectKey ||
      !presignData.contentType
    ) {
      throw new Error(
        presignData.error || `Không thể lấy URL tải "${sample.name}".`
      );
    }

    setStatusText(`Đang tải "${sample.name}"...`);
    setSamples((prev) =>
      prev.map((s) => (s.id === sample.id ? { ...s, progress: 0 } : s))
    );

    await uploadWithProgress(
      presignData.uploadUrl,
      sample.file,
      presignData.contentType,
      (percent) => {
        setSamples((prev) =>
          prev.map((s) => (s.id === sample.id ? { ...s, progress: percent } : s))
        );
      }
    );

    return {
      id: sample.id,
      key: presignData.objectKey,
      name: sample.name.trim() || sample.file.name,
      mime: presignData.contentType,
      size: sample.file.size,
      gender: sample.gender,
      region: sample.region,
      rating: sample.rating,
      note_id: sample.note_id,
      generation_time: gen.time,
      generation_unit: gen.unit,
      gpu: sample.gpu.trim() || null,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Vui lòng nhập tên Voice Model.");
      return;
    }

    const trimmedLink = link.trim();
    if (trimmedLink) {
      try {
        const parsed = new URL(trimmedLink);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          setError("Link nguồn phải bắt đầu bằng http:// hoặc https://");
          return;
        }
      } catch {
        setError("Link nguồn không hợp lệ.");
        return;
      }
    }

    // Validate sample names and generation_time/unit before uploading any file
    const parsedGenMap = new Map<
      string,
      { time: number | null; unit: SampleTimeUnit | null }
    >();
    for (const sample of samples) {
      if (!sample.name.trim()) {
        setError("Tên audio không được để trống.");
        return;
      }
      const check = parseSampleGenerationTime(sample);
      if (!check.ok) {
        setError(check.error);
        return;
      }
      parsedGenMap.set(sample.id, { time: check.time, unit: check.unit });
    }

    setSubmitting(true);
    setError(null);

    try {
      const finalSamples: VoiceSampleItem[] = [];

      for (const sample of samples) {
        const gen = parsedGenMap.get(sample.id) ?? { time: null, unit: null };
        if (sample.file) {
          const uploaded = await uploadSingleFile(sample, gen);
          if (!uploaded) return;
          finalSamples.push(uploaded);
        } else if (sample.key) {
          finalSamples.push({
            id: sample.id,
            key: sample.key,
            name: sample.name.trim(),
            mime: sample.mime,
            size: sample.size,
            gender: sample.gender,
            region: sample.region,
            rating: sample.rating,
            note_id: sample.note_id,
            generation_time: gen.time,
            generation_unit: gen.unit,
            gpu: sample.gpu.trim() || null,
          });
        }
      }

      setStatusText("Đang lưu thông tin...");
      const payload = {
        name: trimmedName,
        link: trimmedLink || null,
        note: note.trim() || null,
        samples: finalSamples,
      };

      const url =
        mode === "create"
          ? "/api/models"
          : `/api/models/${initialModel?.id ?? ""}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        model?: VoiceModel;
        error?: string;
      };

      if (!res.ok || !data.model) {
        throw new Error(data.error || "Không thể lưu dữ liệu Voice Model.");
      }

      onSaved(data.model);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Có lỗi xảy ra khi lưu dữ liệu."
      );
    } finally {
      setSubmitting(false);
      setStatusText(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-bg)] p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="model-form-title"
    >
      <div
        className="neu-card w-full max-w-2xl rounded-3xl p-6 sm:p-7 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2
            id="model-form-title"
            className="text-xl font-bold tracking-tight text-[var(--text-main)]"
          >
            {mode === "create" ? "Thêm Voice Model" : "Sửa Voice Model"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Đóng biểu mẫu"
            className="neu-button flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Name */}
          <div>
            <label
              htmlFor="vm-name"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Tên Model <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              id="vm-name"
              type="text"
              required
              maxLength={160}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Linh (Nữ miền Bắc - Narrator)"
              className="neu-input w-full rounded-2xl px-4 py-2.5 text-sm"
            />
          </div>

          {/* 2. Link */}
          <div>
            <label
              htmlFor="vm-link"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Link nguồn
            </label>
            <input
              id="vm-link"
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://huggingface.co/..."
              className="neu-input w-full rounded-2xl px-4 py-2.5 text-sm"
            />
          </div>

          {/* 3. Unlimited Audio Samples with Gender & Region Tags */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)]">
                  Mẫu giọng ({samples.length})
                </p>
                <p className="text-[11px] text-[var(--text-subtle)]">
                  Không giới hạn số lượng • gắn tag Nam/Nữ và Bắc/Trung/Nam • tối đa 50 MB mỗi file
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_EXTENSIONS}
                onChange={handleAddFiles}
                disabled={submitting}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting}
                className="neu-button inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm audio
              </button>
            </div>

            {samples.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting}
                className="neu-button flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--border-dashed)] px-4 py-5 text-xs text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
              >
                <Upload className="h-5 w-5 text-[var(--accent)]" />
                <span className="font-medium">
                  Chọn 1 hoặc nhiều file âm thanh để tải lên
                </span>
                <span className="text-[11px] text-[var(--text-subtle)]">
                  MP3, WAV, OGG, M4A, FLAC, WEBM
                </span>
              </button>
            ) : (
              <div className="space-y-2.5">
                {samples.map((sample) => {
                  const canDrag = samples.length > 1 && !submitting;
                  const isDragging = draggedSampleId === sample.id;
                  const isDragOver =
                    dragOverSampleId === sample.id &&
                    draggedSampleId !== sample.id;
                  return (
                  <div
                    key={sample.id}
                    draggable={canDrag}
                    onDragStart={(e) => handleSampleDragStart(e, sample.id)}
                    onDragOver={(e) => handleSampleDragOver(e, sample.id)}
                    onDragLeave={(e) => handleSampleDragLeave(e, sample.id)}
                    onDrop={(e) => handleSampleDrop(e, sample.id)}
                    onDragEnd={handleSampleDragEnd}
                    className={`neu-inset rounded-2xl px-3.5 py-3 space-y-2.5 transition-all duration-150 ${
                      canDrag ? "cursor-grab active:cursor-grabbing" : ""
                    } ${isDragging ? "opacity-45 scale-[0.98]" : ""} ${
                      isDragOver
                        ? "ring-2 ring-[var(--accent)] bg-[var(--surface-hover)]"
                        : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        {samples.length > 1 ? (
                          <span
                            className="mt-2 shrink-0 text-[var(--text-subtle)]"
                            title="Kéo thả để sắp xếp mẫu giọng"
                            aria-hidden="true"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>
                        ) : null}
                        <FileAudio className="mt-2 h-4 w-4 shrink-0 text-[var(--accent)]" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <input
                            type="text"
                            maxLength={255}
                            value={sample.name}
                            disabled={submitting}
                            onChange={(e) =>
                              updateSampleTag(sample.id, {
                                name: e.target.value,
                              })
                            }
                            aria-label="Tên hiển thị audio"
                            placeholder="Nhập tên hiển thị cho audio..."
                            className="neu-input w-full rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[var(--text-main)] disabled:opacity-50"
                          />
                          <p className="px-0.5 text-[11px] text-[var(--text-muted)]">
                            {sample.size ? formatFileSize(sample.size) : ""}
                            {sample.file ? " • Chờ tải lên khi lưu" : " • Đã lưu"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSample(sample.id)}
                        disabled={submitting}
                        title="Xóa mẫu giọng này"
                        className="neu-button flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--danger)] cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>

                    {/* Tag selectors & 5-star rating */}
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-[var(--text-subtle)]">
                            Giọng:
                          </span>
                          {(
                            [
                              { value: "nam", label: "Nam" },
                              { value: "nu", label: "Nữ" },
                            ] as const
                          ).map((opt) => {
                            const active = sample.gender === opt.value;
                            const activeStyle = active
                              ? opt.value === "nam"
                                ? {
                                    backgroundColor: "var(--gender-male-bg)",
                                    color: "var(--gender-male-text)",
                                    borderColor: "var(--gender-male-border)",
                                  }
                                : {
                                    backgroundColor: "var(--gender-female-bg)",
                                    color: "var(--gender-female-text)",
                                    borderColor: "var(--gender-female-border)",
                                  }
                              : undefined;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={submitting}
                                onClick={() =>
                                  updateSampleTag(sample.id, {
                                    gender: active ? null : opt.value,
                                  })
                                }
                                style={activeStyle}
                                className={`rounded-lg px-2 py-0.5 font-semibold cursor-pointer disabled:opacity-50 ${
                                  active
                                    ? "border shadow-sm"
                                    : "neu-button text-[var(--text-secondary)]"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-[var(--text-subtle)]">
                            Vùng:
                          </span>
                          {(
                            [
                              { value: "bac", label: "Bắc" },
                              { value: "trung", label: "Trung" },
                              { value: "nam", label: "Nam" },
                            ] as const
                          ).map((opt) => {
                            const active = sample.region === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={submitting}
                                onClick={() =>
                                  updateSampleTag(sample.id, {
                                    region: active ? null : opt.value,
                                  })
                                }
                                className={`rounded-lg px-2 py-0.5 font-semibold cursor-pointer disabled:opacity-50 ${
                                  active
                                    ? "neu-button-accent"
                                    : "neu-button text-[var(--text-secondary)]"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-[var(--text-subtle)]">
                          Đánh giá:
                        </span>
                        <StarRating
                          value={sample.rating}
                          disabled={submitting}
                          label={sample.name}
                          onChange={(next) =>
                            updateSampleTag(sample.id, { rating: next })
                          }
                        />
                      </div>
                    </div>

                    {/* Linked sample text note selector & generation hours */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <label
                          htmlFor={`sample-note-${sample.id}`}
                          className="font-medium text-[var(--text-subtle)] shrink-0"
                        >
                          Text mẫu:
                        </label>
                        <select
                          id={`sample-note-${sample.id}`}
                          value={sample.note_id ?? ""}
                          disabled={submitting || availableNotes.length === 0}
                          onChange={(e) =>
                            updateSampleTag(sample.id, {
                              note_id: e.target.value ? e.target.value : null,
                            })
                          }
                          className="neu-input min-w-0 flex-1 max-w-xs rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-main)] cursor-pointer disabled:opacity-50"
                        >
                          <option value="">
                            {availableNotes.length === 0
                              ? "Chưa có text mẫu trong bảng note"
                              : "— Không gắn text mẫu —"}
                          </option>
                          {availableNotes.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          htmlFor={`sample-time-${sample.id}`}
                          className="font-medium text-[var(--text-subtle)] shrink-0"
                        >
                          Thời gian tạo:
                        </label>
                        <input
                          id={`sample-time-${sample.id}`}
                          type="number"
                          min="0"
                          max="999999"
                          step="any"
                          inputMode="decimal"
                          value={sample.generation_time}
                          disabled={submitting}
                          onChange={(e) =>
                            updateSampleTag(sample.id, {
                              generation_time: e.target.value,
                            })
                          }
                          placeholder="VD: 15, 2.5"
                          className="neu-input w-24 rounded-xl px-2.5 py-1.5 text-[11px] font-medium tabular-nums text-[var(--text-main)] disabled:opacity-50"
                        />
                        <select
                          id={`sample-unit-${sample.id}`}
                          aria-label={`Đơn vị thời gian tạo cho ${sample.name}`}
                          value={sample.generation_unit}
                          disabled={submitting}
                          onChange={(e) =>
                            updateSampleTag(sample.id, {
                              generation_unit: e.target.value as SampleTimeUnit | "",
                            })
                          }
                          className="neu-input rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-main)] cursor-pointer disabled:opacity-50"
                        >
                          <option value="">— Chọn đơn vị —</option>
                          <option value="s">Giây (s)</option>
                          <option value="m">Phút (m)</option>
                          <option value="h">Giờ (h)</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`sample-gpu-${sample.id}`}
                          className="font-medium text-[var(--text-subtle)] shrink-0"
                        >
                          GPU:
                        </label>
                        <input
                          id={`sample-gpu-${sample.id}`}
                          type="text"
                          maxLength={100}
                          value={sample.gpu}
                          disabled={submitting}
                          onChange={(e) =>
                            updateSampleTag(sample.id, {
                              gpu: e.target.value,
                            })
                          }
                          placeholder="VD: RTX 4090, T4, A100..."
                          className="neu-input w-44 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-main)] disabled:opacity-50"
                        />
                      </div>
                    </div>

                    {sample.progress !== null ? (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                          <span>Tiến độ tải lên</span>
                          <span className="tabular-nums font-medium">
                            {sample.progress}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--track-bg)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150"
                            style={{ width: `${sample.progress}%` }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Note */}
          <div>
            <label
              htmlFor="vm-note"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Ghi chú
            </label>
            <textarea
              id="vm-note"
              rows={4}
              maxLength={5000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú về chất giọng, pitch, thông số train, tốc độ đọc..."
              className="neu-input w-full resize-y rounded-2xl px-4 py-2.5 text-sm leading-relaxed"
            />
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="neu-button rounded-2xl px-5 py-2.5 text-sm font-medium text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="neu-button-accent inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {statusText || "Đang lưu..."}
                </>
              ) : mode === "create" ? (
                "Thêm mới"
              ) : (
                "Lưu thay đổi"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
