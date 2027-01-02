"use client";

import { useState } from "react";
import { Star, Loader2 } from "lucide-react";

interface StarRatingProps {
  value: number | null;
  onChange?: (next: number | null) => void;
  readOnly?: boolean;
  disabled?: boolean;
  saving?: boolean;
  size?: "sm" | "md";
  label?: string;
}

const STARS = [1, 2, 3, 4, 5] as const;

export function StarRating({
  value,
  onChange,
  readOnly = false,
  disabled = false,
  saving = false,
  size = "sm",
  label,
}: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const isInteractive = !readOnly && !disabled && !saving && Boolean(onChange);
  const activeValue = hovered ?? value ?? 0;

  const iconClass = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  const handleClick = (star: number) => {
    if (!isInteractive || !onChange) return;
    onChange(value === star ? null : star);
  };

  if (readOnly) {
    return (
      <div
        className="neu-inset inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5"
        role="img"
        aria-label={
          value
            ? `${label ? `${label}: ` : ""}${value} trên 5 sao`
            : `${label ? `${label}: ` : ""}Chưa chấm sao`
        }
      >
        <div className="flex items-center gap-0.5">
          {STARS.map((star) => {
            const filled = (value ?? 0) >= star;
            return (
              <Star
                key={star}
                className={iconClass}
                style={{
                  color: filled ? "var(--star-filled)" : "var(--star-empty)",
                }}
                fill={filled ? "currentColor" : "none"}
                strokeWidth={filled ? 1.8 : 1.7}
              />
            );
          })}
        </div>
        <span className="min-w-[26px] text-right text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
          {value ? `${value}/5` : "—"}
        </span>
      </div>
    );
  }

  return (
    <div
      className="neu-inset inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5"
      role="radiogroup"
      aria-label={
        label ? `Đánh giá sao cho ${label}` : "Đánh giá 5 sao cho mẫu giọng"
      }
      onMouseLeave={() => setHovered(null)}
    >
      <div className="flex items-center gap-0.5">
        {STARS.map((star) => {
          const filled = activeValue >= star;
          const isCurrent = value === star;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={isCurrent}
              aria-label={
                isCurrent ? `Bỏ đánh giá ${star} sao` : `Chấm ${star} sao`
              }
              title={
                isCurrent
                  ? `Đang chọn ${star} sao (bấm lần nữa để bỏ)`
                  : `Chấm ${star} sao`
              }
              disabled={!isInteractive}
              onMouseEnter={() => {
                if (isInteractive) setHovered(star);
              }}
              onFocus={() => {
                if (isInteractive) setHovered(star);
              }}
              onBlur={() => setHovered(null)}
              onClick={() => handleClick(star)}
              className="rounded p-0.5 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer disabled:cursor-default disabled:hover:scale-100"
            >
              <Star
                className={iconClass}
                style={{
                  color: filled ? "var(--star-filled)" : "var(--star-empty)",
                }}
                fill={filled ? "currentColor" : "none"}
                strokeWidth={filled ? 1.8 : 1.7}
              />
            </button>
          );
        })}
      </div>

      <span className="flex min-w-[28px] items-center justify-end text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
        ) : value ? (
          `${value}/5`
        ) : (
          "—"
        )}
      </span>
    </div>
  );
}
