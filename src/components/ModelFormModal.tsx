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

const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = ".mp3,.wav,.ogg,.m4a,.flac,.webm,audio/*";
const ALLOWED_EXT_SET = new Set(["mp3", "wav", "ogg", "m4a", "flac", "webm"]);

function getExt(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx === -1) return "";
  return name.slice(idx + 1).toLowerCase();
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
  onClose,
  onSaved,
  onUnauthorized,
}: ModelFormModalProps) {
  const [name, setName] = useState(initialModel?.name ?? "");
  const [link, setLink] = useState(initialModel?.link ?? "");
  const [note, setNote] = useState(initialModel?.note ?? "");

  const [existingSample, setExistingSample] = useState<{
    key: string;
    name: string | null;
    mime: string | null;
    size: number | null;
  } | null>(
    initialModel?.sample_key
      ? {
          key: initialModel.sample_key,
          name: initialModel.sample_name,
          mime: initialModel.sample_mime,
          size: initialModel.sample_size,
        }
      : null
  );

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [removeExistingSample, setRemoveExistingSample] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    if (file.size <= 0) {
      setError("File âm thanh rỗng.");
      return;
    }
    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      setError("File âm thanh vượt quá giới hạn tối đa 50 MB.");
      return;
    }

    const ext = getExt(file.name);
    const isAudioMime = file.type.startsWith("audio/");
    if (!isAudioMime && !ALLOWED_EXT_SET.has(ext)) {
      setError(
        "Định dạng không hỗ trợ. Vui lòng chọn .mp3, .wav, .ogg, .m4a, .flac hoặc .webm."
      );
      return;
    }

    setSelectedFile(file);
    setRemoveExistingSample(false);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemoveExisting = () => {
    setExistingSample(null);
    setRemoveExistingSample(true);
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
    setUploadProgress(null);

    try {
      let nextSamplePayload: {
        sample_key?: string | null;
        sample_name?: string | null;
        sample_mime?: string | null;
        sample_size?: number | null;
      } = {};

      // 1. If a new audio file is chosen, request presigned PUT URL & upload directly
      if (selectedFile) {
        setStatusText("Đang chuẩn bị tải file âm thanh...");
        const presignRes = await fetch("/api/storage/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: selectedFile.name,
            contentType: selectedFile.type,
            size: selectedFile.size,
          }),
        });

        if (presignRes.status === 401) {
          onUnauthorized();
          return;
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
            presignData.error || "Không thể lấy URL tải file lên."
          );
        }

        setStatusText("Đang tải file âm thanh lên...");
        setUploadProgress(0);
        await uploadWithProgress(
          presignData.uploadUrl,
          selectedFile,
          presignData.contentType,
          (percent) => setUploadProgress(percent)
        );

        nextSamplePayload = {
          sample_key: presignData.objectKey,
          sample_name: selectedFile.name,
          sample_mime: presignData.contentType,
          sample_size: selectedFile.size,
        };
      } else if (removeExistingSample) {
        nextSamplePayload = {
          sample_key: null,
          sample_name: null,
          sample_mime: null,
          sample_size: null,
        };
      }

      // 2. Save metadata to Neon Postgres
      setStatusText("Đang lưu thông tin...");
      const payload = {
        name: trimmedName,
        link: trimmedLink || null,
        note: note.trim() || null,
        ...nextSamplePayload,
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

          {/* 3. Audio Sample */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
              Mẫu giọng (tối đa 50 MB)
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              onChange={handleFileChange}
              disabled={submitting}
              className="hidden"
            />

            {selectedFile ? (
              <div className="neu-inset flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileAudio className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text-main)]">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatFileSize(selectedFile.size)} • File mới sẽ tải lên
                      khi lưu
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearFile}
                  disabled={submitting}
                  className="neu-button flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--danger)] cursor-pointer disabled:opacity-50"
                  title="Bỏ chọn file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : existingSample ? (
              <div className="neu-inset flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileAudio className="h-5 w-5 shrink-0 text-[var(--accent-text)]" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text-main)]">
                      {existingSample.name || "Mẫu giọng hiện tại"}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {existingSample.size
                        ? formatFileSize(existingSample.size)
                        : "Đang lưu trên Neon Storage"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={submitting}
                    className="neu-button rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
                  >
                    Thay file
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveExisting}
                    disabled={submitting}
                    title="Gỡ file âm thanh"
                    className="neu-button flex h-8 w-8 items-center justify-center rounded-xl text-[var(--danger)] cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting}
                className="neu-button flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--border-dashed)] px-4 py-5 text-sm text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
              >
                <Upload className="h-5 w-5 text-[var(--accent)]" />
                <span className="font-medium">Chọn file âm thanh để tải lên</span>
                <span className="text-xs text-[var(--text-subtle)]">
                  MP3, WAV, OGG, M4A, FLAC, WEBM • Tối đa 50 MB
                </span>
              </button>
            )}

            {uploadProgress !== null ? (
              <div className="mt-2.5 space-y-1">
                <div className="flex justify-between text-xs text-[var(--text-muted)]">
                  <span>Tiến độ tải lên</span>
                  <span className="tabular-nums font-medium">
                    {uploadProgress}%
                  </span>
                </div>
                <div className="neu-inset h-2.5 w-full overflow-hidden rounded-full p-0.5">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            ) : null}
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
