"use client";

import { useState } from "react";
import { Lock, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

interface PinGateProps {
  message?: string | null;
  onSuccess: () => void;
}

export function PinGate({ message, onSuccess }: PinGateProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError("Vui lòng nhập mã PIN.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error || "Mã PIN chưa đúng");
        setPin("");
        return;
      }

      onSuccess();
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div className="absolute right-5 top-5">
        <ThemeToggle />
      </div>
      <div className="neu-card w-full max-w-sm rounded-3xl p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="neu-inset mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--accent)]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-main)]">
            Xác thực quản trị
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            Nhập mã PIN để tiếp tục chỉnh sửa danh sách
          </p>
        </div>

        {message ? (
          <div className="mb-4 flex items-start gap-2 rounded-2xl bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs text-[var(--accent-soft-text)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-pin-input"
              className="mb-2 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Mã PIN
            </label>
            <input
              id="admin-pin-input"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              placeholder="••••••"
              className="neu-input w-full rounded-2xl px-4 py-3 text-center text-lg tracking-[0.35em]"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--danger)]"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="neu-button-accent flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang kiểm tra...
              </>
            ) : (
              <>
                Mở khóa
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
