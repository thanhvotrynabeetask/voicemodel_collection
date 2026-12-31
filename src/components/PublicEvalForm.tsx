"use client";

import { useState } from "react";
import {
  AlertCircle,
  AudioLines,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Send,
} from "lucide-react";
import type { EvalScoresMap, PublicEvalFormData } from "@/lib/types";
import { AudioPlayer } from "@/components/AudioPlayer";
import { ThemeToggle } from "@/components/ThemeToggle";

interface PublicEvalFormProps {
  form: PublicEvalFormData;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function PublicEvalForm({ form }: PublicEvalFormProps) {
  const [status, setStatus] = useState(form.effective_status);
  const [reviewerName, setReviewerName] = useState("");
  const [note, setNote] = useState("");
  const [scores, setScores] = useState<EvalScoresMap>({});
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scaleOptions = Array.from(
    { length: form.scale_max },
    (_, i) => i + 1
  );

  const totalFields = form.models.length * form.criteria.length;
  const filledFields = form.models.reduce((acc, model) => {
    const mScores = scores[model.key] ?? {};
    return (
      acc +
      form.criteria.filter((c) => typeof mScores[c.key] === "number").length
    );
  }, 0);

  const handleSelectScore = (
    modelKey: string,
    criterionKey: string,
    value: number
  ) => {
    setScores((prev) => ({
      ...prev,
      [modelKey]: {
        ...(prev[modelKey] ?? {}),
        [criterionKey]: value,
      },
    }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (filledFields < totalFields) {
      setError(
        `Vui lòng chấm đủ tất cả tiêu chí (${filledFields}/${totalFields}).`
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/evals/public/${form.token}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewer_name: reviewerName.trim() || null,
          scores,
          note: note.trim() || null,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (res.status === 410) {
        setStatus("closed");
        setError(data.error || "Link đánh giá đã đóng.");
        return;
      }

      if (!res.ok) {
        setError(data.error || "Không thể gửi kết quả đánh giá.");
        return;
      }

      setStatus("submitted");
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  if (status !== "open") {
    const isSubmitted = status === "submitted";
    return (
      <div className="relative mx-auto flex min-h-screen max-w-lg items-center justify-center px-4 py-12">
        <div className="absolute right-5 top-5">
          <ThemeToggle />
        </div>
        <div className="neu-card w-full rounded-3xl p-8 text-center space-y-4">
          <div className="neu-inset mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--accent)]">
            {isSubmitted ? (
              <CheckCircle2 className="h-7 w-7" />
            ) : (
              <Lock className="h-6 w-6" />
            )}
          </div>
          <h1 className="text-xl font-bold text-[var(--text-main)]">
            {isSubmitted
              ? "Đã ghi nhận kết quả đánh giá!"
              : status === "expired"
                ? "Link đánh giá đã hết hạn"
                : "Form đánh giá đã đóng"}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            {isSubmitted
              ? "Cảm ơn bạn đã hoàn thành bài eval. Kết quả đã được gửi về hệ thống và link này đã tự động đóng lại."
              : "Bài đánh giá này không còn nhận phản hồi nữa."}
          </p>
          <p className="text-xs text-[var(--text-subtle)]">{form.title}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="neu-card-sm flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[var(--accent)]">
            <AudioLines className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">
              {form.title}
            </h1>
            {form.description ? (
              <p className="mt-1 text-sm text-[var(--text-body)]">
                {form.description}
              </p>
            ) : null}
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 font-semibold text-[var(--accent-soft-text)]">
                Thang điểm 1–{form.scale_max}
              </span>
              <span className="neu-inset inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[var(--text-muted)]">
                <Clock className="h-3.5 w-3.5 text-[var(--accent)]" />
                Hết hạn: {formatDateTime(form.expires_at)}
              </span>
            </div>
          </div>
        </div>
        <div className="self-end sm:self-start">
          <ThemeToggle />
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Optional reviewer name */}
        <section className="neu-card rounded-3xl p-5">
          <label
            htmlFor="eval-reviewer"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Tên người chấm (tùy chọn)
          </label>
          <input
            id="eval-reviewer"
            type="text"
            maxLength={100}
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            placeholder="Ví dụ: Minh, Reviewer A..."
            className="neu-input w-full max-w-sm rounded-2xl px-4 py-2.5 text-sm"
          />
        </section>

        {/* Models to score */}
        {form.models.map((model, idx) => (
          <section
            key={model.key}
            className="neu-card rounded-3xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                  Model {idx + 1} / {form.models.length}
                </p>
                <h2 className="text-lg font-bold text-[var(--text-main)]">
                  {model.name}
                </h2>
              </div>

              {model.sample_url || model.sample_female_url ? (
                <div className="flex flex-col gap-2">
                  {model.sample_url ? (
                    <AudioPlayer
                      src={model.sample_url}
                      label="Nam"
                      fileName={model.sample_name}
                      fileSize={model.sample_size}
                      audioId={`eval-male-${model.key}`}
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
                      audioId={`eval-female-${model.key}`}
                      activeAudioId={activeAudioId}
                      onActivate={setActiveAudioId}
                    />
                  ) : null}
                </div>
              ) : (
                <span className="text-xs text-[var(--text-faint)]">
                  Chưa có file audio mẫu
                </span>
              )}
            </div>

            <div className="divide-y divide-[var(--border-divider)] border-t border-[var(--border-subtle)] pt-1">
              {form.criteria.map((criterion) => {
                const selected = scores[model.key]?.[criterion.key];
                return (
                  <div
                    key={criterion.key}
                    className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-sm font-semibold text-[var(--text-main)]">
                        {criterion.name}
                      </p>
                      {criterion.description ? (
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {criterion.description}
                        </p>
                      ) : null}
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-1.5 shrink-0"
                      role="radiogroup"
                      aria-label={`${model.name} - ${criterion.name}`}
                    >
                      {scaleOptions.map((val) => {
                        const active = selected === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() =>
                              handleSelectScore(model.key, criterion.key, val)
                            }
                            className={`h-9 min-w-[36px] rounded-xl px-2 text-xs font-bold tabular-nums cursor-pointer ${
                              active
                                ? "neu-button-accent"
                                : "neu-button text-[var(--text-secondary)]"
                            }`}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {/* General Note */}
        <section className="neu-card rounded-3xl p-5">
          <label
            htmlFor="eval-note"
            className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Nhận xét chung (tùy chọn)
          </label>
          <textarea
            id="eval-note"
            rows={3}
            maxLength={3000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú thêm model nào nghe hợp nhất, điểm yếu/mạnh..."
            className="neu-input w-full resize-y rounded-2xl px-4 py-2.5 text-sm leading-relaxed"
          />
        </section>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl bg-[var(--danger-soft)] px-4 py-3 text-xs font-medium text-[var(--danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[var(--text-muted)]">
            Tiến độ:{" "}
            <span className="font-semibold tabular-nums text-[var(--text-main)]">
              {filledFields}/{totalFields}
            </span>{" "}
            mục đã chấm • Nộp xong link sẽ tự đóng.
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="neu-button-accent inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang gửi kết quả...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Gửi kết quả đánh giá
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
