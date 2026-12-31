"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  Upload,
  Loader2,
  Trash2,
  FileAudio,
  AlertCircle,
} from "lucide-react";
import type { VoiceModel } from "@/lib/types";
import { formatFileSize } from "@/lib/format";

interface ModelFormModalProps {
  mode: "create" | "edit";
  initialModel?: VoiceModel | null;
  onClose: () => void;
  onSaved: (model: VoiceModel) => void;
  onUnauthorized: () => void;
}

interface ExistingSample {
  key: string;
  name: string | null;
  mime: string | null;
  size: number | null;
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
  if (file.size <= 0) return "File âm thanh rỗng.";
  if (file.size > MAX_AUDIO_SIZE_BYTES) {
    return "File âm thanh vượt quá giới hạn tối đa 50 MB.";
  }
  const ext = getExt(file.name);
  if (!file.type.startsWith("audio/") && !ALLOWED_EXT_SET.has(ext)) {
    return "Định dạng không hỗ trợ. Vui lòng chọn .mp3, .wav, .ogg, .m4a, .flac hoặc .webm.";
  }
  return null;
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

interface SampleSlotInputProps {
  label: string;
  existingSample: ExistingSample | null;
  selectedFile: File | null;
  uploadProgress: number | null;
  submitting: boolean;
  onSelectFile: (file: File) => void;
  onClearSelected: () => void;
  onRemoveExisting: () => void;
}

function SampleSlotInput({
  label,
  existingSample,
  selectedFile,
  uploadProgress,
  submitting,
  onSelectFile,
  onClearSelected,
  onRemoveExisting,
}: SampleSlotInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--accent-soft-text)]">
          {label}
        </span>
        <span className="text-[11px] text-[var(--text-subtle)]">
          tối đa 50 MB
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelectFile(file);
          if (inputRef.current) inputRef.current.value = "";
        }}
        disabled={submitting}
        className="hidden"
      />

      {selectedFile ? (
        <div className="neu-inset flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileAudio className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--text-main)]">
                {selectedFile.name}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {formatFileSize(selectedFile.size)} • Sẽ tải lên khi lưu
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearSelected}
            disabled={submitting}
            className="neu-button flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--danger)] cursor-pointer disabled:opacity-50"
            title="Bỏ chọn file"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : existingSample ? (
        <div className="neu-inset flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileAudio className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--text-main)]">
                {existingSample.name || `Mẫu giọng ${label}`}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {existingSample.size
                  ? formatFileSize(existingSample.size)
                  : "Đang lưu trên Neon Storage"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={submitting}
              className="neu-button rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
            >
              Thay
            </button>
            <button
              type="button"
              onClick={onRemoveExisting}
              disabled={submitting}
              title={`Gỡ mẫu giọng ${label}`}
              className="neu-button flex h-7 w-7 items-center justify-center rounded-lg text-[var(--danger)] cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={submitting}
          className="neu-button flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-dashed)] px-4 py-3 text-xs text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
        >
          <Upload className="h-4 w-4 text-[var(--accent)]" />
          <span className="font-medium">Chọn file âm thanh {label}</span>
        </button>
      )}

      {uploadProgress !== null ? (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
            <span>Tải lên mẫu {label}</span>
            <span className="tabular-nums font-medium">{uploadProgress}%</span>
          </div>
          <div className="neu-inset h-2 w-full overflow-hidden rounded-full p-0.5">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ModelFormModal({
  mode,
  initialModel,
  onClose,
  onSaved,
  onUnauthorized,
}: ModelFormModalProps) {
  const [name, setName] = useState(initialModel?.name ?? "");
  const [link, setLink] = useState(initialModel?.link ?? "");
  const [note, setNote] = useState(initialModel?.note ?? "");

  // Male sample (existing sample_* columns)
  const [existingMale, setExistingMale] = useState<ExistingSample | null>(
    initialModel?.sample_key
      ? {
          key: initialModel.sample_key,
          name: initialModel.sample_name,
          mime: initialModel.sample_mime,
          size: initialModel.sample_size,
        }
      : null
  );
  const [selectedMaleFile, setSelectedMaleFile] = useState<File | null>(null);
  const [removeExistingMale, setRemoveExistingMale] = useState(false);
  const [maleProgress, setMaleProgress] = useState<number | null>(null);

  // Female sample (sample_female_* columns)
  const [existingFemale, setExistingFemale] = useState<ExistingSample | null>(
    initialModel?.sample_female_key
      ? {
          key: initialModel.sample_female_key,
          name: initialModel.sample_female_name,
          mime: initialModel.sample_female_mime,
          size: initialModel.sample_female_size,
        }
      : null
  );
  const [selectedFemaleFile, setSelectedFemaleFile] = useState<File | null>(
    null
  );
  const [removeExistingFemale, setRemoveExistingFemale] = useState(false);
  const [femaleProgress, setFemaleProgress] = useState<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  const uploadSingleFile = async (
    file: File,
    label: string,
    onProgress: (p: number) => void
  ): Promise<{
    key: string;
    name: string;
    mime: string;
    size: number;
  } | null> => {
    setStatusText(`Đang chuẩn bị tải mẫu ${label}...`);
    const presignRes = await fetch("/api/storage/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type,
        size: file.size,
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
        presignData.error || `Không thể lấy URL tải mẫu ${label}.`
      );
    }

    setStatusText(`Đang tải mẫu ${label}...`);
    onProgress(0);
    await uploadWithProgress(
      presignData.uploadUrl,
      file,
      presignData.contentType,
      onProgress
    );

    return {
      key: presignData.objectKey,
      name: file.name,
      mime: presignData.contentType,
      size: file.size,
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

    setSubmitting(true);
    setError(null);
    setMaleProgress(null);
    setFemaleProgress(null);

    try {
      const samplePayload: Record<string, string | number | null | undefined> =
        {};

      if (selectedMaleFile) {
        const uploaded = await uploadSingleFile(
          selectedMaleFile,
          "Nam",
          setMaleProgress
        );
        if (!uploaded) return;
        samplePayload.sample_key = uploaded.key;
        samplePayload.sample_name = uploaded.name;
        samplePayload.sample_mime = uploaded.mime;
        samplePayload.sample_size = uploaded.size;
      } else if (removeExistingMale) {
        samplePayload.sample_key = null;
        samplePayload.sample_name = null;
        samplePayload.sample_mime = null;
        samplePayload.sample_size = null;
      }

      if (selectedFemaleFile) {
        const uploaded = await uploadSingleFile(
          selectedFemaleFile,
          "Nữ",
          setFemaleProgress
        );
        if (!uploaded) return;
        samplePayload.sample_female_key = uploaded.key;
        samplePayload.sample_female_name = uploaded.name;
        samplePayload.sample_female_mime = uploaded.mime;
        samplePayload.sample_female_size = uploaded.size;
      } else if (removeExistingFemale) {
        samplePayload.sample_female_key = null;
        samplePayload.sample_female_name = null;
        samplePayload.sample_female_mime = null;
        samplePayload.sample_female_size = null;
      }

      setStatusText("Đang lưu thông tin...");
      const payload = {
        name: trimmedName,
        link: trimmedLink || null,
        note: note.trim() || null,
        ...samplePayload,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-bg)] backdrop-blur-[3px] p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="model-form-title"
    >
      <div
        className="neu-card w-full max-w-xl rounded-3xl p-6 sm:p-7 max-h-[92vh] overflow-y-auto"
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

          {/* 3. Audio Samples (Nam & Nữ) */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] p-3.5">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              Mẫu giọng (MP3, WAV, OGG, M4A, FLAC, WEBM)
            </p>

            <SampleSlotInput
              label="Nam"
              existingSample={existingMale}
              selectedFile={selectedMaleFile}
              uploadProgress={maleProgress}
              submitting={submitting}
              onSelectFile={(file) => {
                const err = validateAudioFile(file);
                if (err) {
                  setError(err);
                  return;
                }
                setError(null);
                setSelectedMaleFile(file);
                setRemoveExistingMale(false);
              }}
              onClearSelected={() => setSelectedMaleFile(null)}
              onRemoveExisting={() => {
                setExistingMale(null);
                setRemoveExistingMale(true);
              }}
            />

            <div className="border-t border-[var(--border-divider)]" />

            <SampleSlotInput
              label="Nữ"
              existingSample={existingFemale}
              selectedFile={selectedFemaleFile}
              uploadProgress={femaleProgress}
              submitting={submitting}
              onSelectFile={(file) => {
                const err = validateAudioFile(file);
                if (err) {
                  setError(err);
                  return;
                }
                setError(null);
                setSelectedFemaleFile(file);
                setRemoveExistingFemale(false);
              }}
              onClearSelected={() => setSelectedFemaleFile(null)}
              onRemoveExisting={() => {
                setExistingFemale(null);
                setRemoveExistingFemale(true);
              }}
            />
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
