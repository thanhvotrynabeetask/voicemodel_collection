"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Trophy,
  Upload,
} from "lucide-react";
import type { EvalFormSummary, VoiceModel } from "@/lib/types";
import {
  EVAL_DURATION_OPTIONS,
  EVAL_MARKDOWN_TEMPLATE,
  matchEvalModels,
  parseEvalMarkdown,
} from "@/lib/eval-markdown";

interface EvalTabProps {
  initialForms: EvalFormSummary[];
  availableModels: VoiceModel[];
  onUnauthorized: () => void;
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

function getStatusBadge(status: EvalFormSummary["effective_status"]) {
  switch (status) {
    case "open":
      return {
        label: "Đang mở",
        cls: "bg-[var(--accent-soft)] text-[var(--accent-soft-text)]",
      };
    case "submitted":
      return {
        label: "Đã nộp",
        cls: "bg-[#2e523f]/25 text-[var(--accent-text)]",
      };
    case "closed":
      return {
        label: "Đã đóng",
        cls: "bg-[var(--code-bg)] text-[var(--text-secondary)]",
      };
    case "expired":
      return {
        label: "Hết hạn",
        cls: "bg-[var(--danger-soft)] text-[var(--danger)]",
      };
  }
}

export function EvalTab({
  initialForms,
  availableModels,
  onUnauthorized,
}: EvalTabProps) {
  const [forms, setForms] = useState<EvalFormSummary[]>(initialForms);
  const [markdown, setMarkdown] = useState("");
  const [durationHours, setDurationHours] = useState<number>(24);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templateCopied, setTemplateCopied] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const preview = useMemo(() => {
    if (!markdown.trim()) return null;
    const parsed = parseEvalMarkdown(markdown);
    if (!parsed.ok || !parsed.data) return parsed;
    return {
      ok: true as const,
      data: {
        ...parsed.data,
        matchedModels: matchEvalModels(parsed.data.models, availableModels),
      },
    };
  }, [markdown, availableModels]);

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(EVAL_MARKDOWN_TEMPLATE);
      setTemplateCopied(true);
      setTimeout(() => setTemplateCopied(false), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([EVAL_MARKDOWN_TEMPLATE], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "eval-template.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      setMarkdown(text);
    } catch {
      setError("Không thể đọc file Markdown.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCreate = async () => {
    if (!markdown.trim()) {
      setError("Vui lòng tải file .md hoặc dán nội dung Markdown.");
      return;
    }
    if (!preview || !preview.ok) {
      setError(
        (preview && !preview.ok && preview.error) ||
          "File Markdown chưa đúng định dạng template."
      );
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/evals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown, durationHours }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        form?: EvalFormSummary;
        error?: string;
      };

      if (!res.ok || !data.form) {
        setError(data.error || "Không thể tạo form đánh giá.");
        return;
      }

      setForms((prev) => [data.form!, ...prev]);
      setMarkdown("");
    } catch {
      setError("Lỗi kết nối máy chủ khi tạo form.");
    } finally {
      setCreating(false);
    }
  };

  const handleCopyLink = async (token: string) => {
    const url = `${window.location.origin}/eval/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      setTimeout(() => {
        setCopiedToken((cur) => (cur === token ? null : cur));
      }, 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleCloseForm = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/evals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close" }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (res.ok) {
        setForms((prev) =>
          prev.map((f) =>
            f.id === id
              ? {
                  ...f,
                  status: "closed",
                  effective_status: "closed",
                  closed_at: new Date().toISOString(),
                }
              : f
          )
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteForm = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/evals/${id}`, { method: "DELETE" });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (res.ok) {
        setForms((prev) => prev.filter((f) => f.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Template Guide Card */}
      <section className="neu-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="neu-inset flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--accent)]">
              <FileCode2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-main)]">
                Markdown Template cho Reasoning Agent
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Sao chép template này đưa cho AI bên ngoài để xuất file `.md` (thang điểm khóa cứng: `1-3`, `1-5`, `1-10`).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyTemplate}
              className="neu-button inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--accent-text)] cursor-pointer"
            >
              {templateCopied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {templateCopied ? "Đã chép" : "Sao chép template"}
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="neu-button inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Tải .md mẫu
            </button>
          </div>
        </div>

        <pre className="neu-inset mt-4 overflow-x-auto rounded-2xl p-4 text-xs leading-relaxed text-[var(--text-strong)]">
          <code>{EVAL_MARKDOWN_TEMPLATE.trim()}</code>
        </pre>
      </section>

      {/* 2. Create Eval Form Card */}
      <section className="neu-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text-main)]">
              Tạo Form Evals từ Markdown
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Form sinh ra dạng link tạm — tự động đóng sau khi hết hạn hoặc khi người dùng bấm Gửi.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="neu-button inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--accent-text)] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Tải file .md
            </button>
            <button
              type="button"
              onClick={() => setMarkdown(EVAL_MARKDOWN_TEMPLATE)}
              className="neu-button rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
            >
              Dùng mẫu thử
            </button>
          </div>
        </div>

        <textarea
          rows={8}
          value={markdown}
          onChange={(e) => {
            setMarkdown(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Dán nội dung Markdown hoặc bấm 'Tải file .md' ở trên..."
          className="neu-input w-full resize-y rounded-2xl px-4 py-3 font-mono text-xs leading-relaxed"
        />

        {/* Live Preview */}
        {preview ? (
          preview.ok && preview.data && "matchedModels" in preview.data ? (
            <div className="neu-inset rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                    Xem trước cấu hình form
                  </p>
                  <h3 className="text-sm font-bold text-[var(--text-main)]">
                    {preview.data.title}
                  </h3>
                </div>
                <span className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent-soft-text)]">
                  Thang điểm 1–{preview.data.scale_max}
                </span>
              </div>

              {preview.data.description ? (
                <p className="text-xs text-[var(--text-body)]">
                  {preview.data.description}
                </p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    Models ({preview.data.matchedModels.length})
                  </p>
                  <ul className="space-y-1">
                    {preview.data.matchedModels.map((m) => (
                      <li
                        key={m.key}
                        className="flex items-center justify-between gap-2 text-xs text-[var(--text-main)]"
                      >
                        <span className="truncate font-medium">{m.name}</span>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                            m.voice_model_id
                              ? "bg-[var(--accent-soft)] text-[var(--accent-soft-text)]"
                              : "bg-[var(--danger-soft)] text-[var(--danger)]"
                          }`}
                        >
                          {m.voice_model_id ? "Đã khớp kho" : "Chưa có trong kho"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    Tiêu chí ({preview.data.criteria.length})
                  </p>
                  <ul className="space-y-1">
                    {preview.data.criteria.map((c) => (
                      <li key={c.key} className="text-xs text-[var(--text-body)]">
                        <span className="font-semibold text-[var(--text-main)]">
                          {c.name}
                        </span>
                        {c.description ? `: ${c.description}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-2xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{"error" in preview ? preview.error : "Markdown không hợp lệ."}</span>
            </div>
          )
        ) : null}

        {error ? (
          <div className="flex items-start gap-2 rounded-2xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-[var(--accent)]" />
            <label
              htmlFor="eval-duration"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Thời gian tồn tại:
            </label>
            <select
              id="eval-duration"
              value={durationHours}
              onChange={(e) => setDurationHours(Number(e.target.value))}
              className="neu-input rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              {EVAL_DURATION_OPTIONS.map((opt) => (
                <option key={opt.hours} value={opt.hours}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleCreate}
            disabled={creating || !preview || !preview.ok}
            className="neu-button-accent inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang tạo...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Tạo form & Lấy link tạm
              </>
            )}
          </button>
        </div>
      </section>

      {/* 3. Created Forms & Collected Results */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-[var(--text-main)]">
          Danh sách Form Evals & Kết quả ({forms.length})
        </h2>

        {forms.length === 0 ? (
          <div className="neu-card rounded-3xl px-6 py-12 text-center">
            <ClipboardCheck className="mx-auto mb-3 h-7 w-7 text-[var(--text-subtle)]" />
            <p className="text-sm font-medium text-[var(--text-strong)]">
              Chưa có form đánh giá nào
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Tạo form từ file Markdown ở phía trên để lấy link tạm gửi người chấm.
            </p>
          </div>
        ) : (
          forms.map((form) => {
            const badge = getStatusBadge(form.effective_status);
            const sub = form.submission;

            // Compute average score per model if submitted
            const averages = new Map<string, number>();
            let topAvg = -1;
            if (sub) {
              for (const model of form.models) {
                const mScores = sub.scores_json[model.key] ?? {};
                const vals = form.criteria
                  .map((c) => mScores[c.key])
                  .filter((v): v is number => typeof v === "number");
                if (vals.length > 0) {
                  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
                  averages.set(model.key, avg);
                  if (avg > topAvg) topAvg = avg;
                }
              }
            }

            return (
              <article
                key={form.id}
                className="neu-card rounded-3xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[var(--text-main)]">
                        {form.title}
                      </h3>
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="rounded-lg bg-[var(--code-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                        Thang 1–{form.scale_max}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Tạo lúc {formatDateTime(form.created_at)} • Hết hạn{" "}
                      {formatDateTime(form.expires_at)}
                      {sub ? ` • Nộp lúc ${formatDateTime(sub.submitted_at)}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(form.token)}
                      className="neu-button inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] cursor-pointer"
                    >
                      {copiedToken === form.token ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedToken === form.token ? "Đã chép link" : "Copy link tạm"}
                    </button>
                    <a
                      href={`/eval/${form.token}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Mở link form"
                      className="neu-button flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-secondary)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    {form.effective_status === "open" ? (
                      <button
                        type="button"
                        onClick={() => handleCloseForm(form.id)}
                        disabled={busyId === form.id}
                        title="Đóng link sớm"
                        className="neu-button inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer disabled:opacity-50"
                      >
                        <Lock className="h-3 w-3" />
                        Đóng
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleDeleteForm(form.id)}
                      disabled={busyId === form.id}
                      title="Xóa form"
                      className="neu-button flex h-8 w-8 items-center justify-center rounded-xl text-[var(--danger)] cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Result matrix if submitted */}
                {sub ? (
                  <div className="neu-inset rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-main)]">
                        Kết quả chấm điểm
                        {sub.reviewer_name ? ` • Người chấm: ${sub.reviewer_name}` : ""}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                            <th className="py-2 pr-4 font-semibold">Model</th>
                            {form.criteria.map((c) => (
                              <th key={c.key} className="px-3 py-2 font-semibold text-center">
                                {c.name}
                              </th>
                            ))}
                            <th className="pl-3 py-2 font-semibold text-right">
                              Điểm TB
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-divider)]">
                          {form.models.map((model) => {
                            const avg = averages.get(model.key);
                            const isWinner =
                              avg !== undefined && avg === topAvg && topAvg > 0;
                            return (
                              <tr key={model.key}>
                                <td className="py-2.5 pr-4 font-semibold text-[var(--text-main)]">
                                  <span className="inline-flex items-center gap-1.5">
                                    {isWinner ? (
                                      <Trophy className="h-3.5 w-3.5 text-[var(--accent)]" />
                                    ) : null}
                                    {model.name}
                                  </span>
                                </td>
                                {form.criteria.map((c) => (
                                  <td
                                    key={c.key}
                                    className="px-3 py-2.5 text-center tabular-nums text-[var(--text-strong)]"
                                  >
                                    {sub.scores_json[model.key]?.[c.key] ?? "—"}
                                  </td>
                                ))}
                                <td className="pl-3 py-2.5 text-right font-bold tabular-nums text-[var(--accent-text)]">
                                  {avg !== undefined
                                    ? `${avg.toFixed(2)} / ${form.scale_max}`
                                    : "—"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {sub.note ? (
                      <div className="border-t border-[var(--border-divider)] pt-2.5 text-xs text-[var(--text-body)] whitespace-pre-wrap">
                        <span className="font-semibold text-[var(--text-main)]">
                          Nhận xét:{" "}
                        </span>
                        {sub.note}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    Models: {form.models.map((m) => m.name).join(", ")} • Tiêu chí:{" "}
                    {form.criteria.map((c) => c.name).join(", ")}
                  </p>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
