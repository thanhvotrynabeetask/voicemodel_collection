"use client";

import { useState } from "react";
import { Star, Loader2 } from "lucide-react";
import { formatStarValue } from "@/lib/format";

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

function StarGlyph({
  fillState,
  iconClass,
}: {
  fillState: "full" | "half" | "empty";
  iconClass: string;
}) {
  if (fillState === "full") {
    return (
      <Star
        className={iconClass}
        style={{ color: "var(--star-filled)" }}
        fill="currentColor"
        strokeWidth={1.8}
      />
    );
  }

  if (fillState === "half") {
    return (
      <span className={`relative inline-block ${iconClass}`}>
        <Star
          className={`absolute inset-0 ${iconClass}`}
          style={{ color: "var(--star-empty)" }}
          fill="none"
          strokeWidth={1.7}
        />
        <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
          <Star
            className={iconClass}
            style={{ color: "var(--star-filled)" }}
            fill="currentColor"
            strokeWidth={1.8}
          />
        </span>
      </span>
    );
  }

  return (
    <Star
      className={iconClass}
      style={{ color: "var(--star-empty)" }}
      fill="none"
      strokeWidth={1.7}
    />
  );
}

function getFillState(
  starIndex: number,
  displayValue: number
): "full" | "half" | "empty" {
  if (displayValue >= starIndex - 0.001) return "full";
  if (displayValue >= starIndex - 0.5 - 0.001) return "half";
  return "empty";
}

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
  const slotClass = size === "sm" ? "h-5 w-5" : "h-6 w-6";

  const handleClick = (nextVal: number) => {
    if (!isInteractive || !onChange) return;
    const isSame = value !== null && Math.abs(value - nextVal) < 1e-9;
    onChange(isSame ? null : nextVal);
  };

  const formattedCurrent =
    value !== null ? `${formatStarValue(value)}/5` : "—";

  if (readOnly) {
    return (
      <div
        className="neu-inset inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5"
        role="img"
        aria-label={
          value !== null
            ? `${label ? `${label}: ` : ""}${formatStarValue(value)} trên 5 sao`
            : `${label ? `${label}: ` : ""}Chưa chấm sao`
        }
      >
        <div className="flex items-center gap-0.5">
          {STARS.map((star) => (
            <StarGlyph
              key={star}
              fillState={getFillState(star, value ?? 0)}
              iconClass={iconClass}
            />
          ))}
        </div>
        <span className="min-w-[34px] text-right text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
          {formattedCurrent}
        </span>
      </div>
    );
  }

  return (
    <div
      className="neu-inset inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5"
      role="radiogroup"
      aria-label={
        label
          ? `Đánh giá sao cho ${label} (bước 0.5 sao)`
          : "Đánh giá 5 sao (bước 0.5 sao)"
      }
      onMouseLeave={() => setHovered(null)}
    >
      <div className="flex items-center gap-0.5">
        {STARS.map((star) => {
          const halfVal = star - 0.5;
          const fullVal = star;
          const halfChecked = value !== null && Math.abs(value - halfVal) < 1e-9;
          const fullChecked = value !== null && Math.abs(value - fullVal) < 1e-9;
          const fillState = getFillState(star, activeValue);

          return (
            <div
              key={star}
              className={`relative flex ${slotClass} items-center justify-center transition-transform ${
                isInteractive &&
                hovered !== null &&
                hovered >= halfVal &&
                hovered <= fullVal
                  ? "scale-110"
                  : ""
              }`}
            >
              <span className="pointer-events-none flex items-center justify-center">
                <StarGlyph fillState={fillState} iconClass={iconClass} />
              </span>

              {/* Left half hit target (x.5) */}
              <button
                type="button"
                role="radio"
                aria-checked={halfChecked}
                aria-label={
                  halfChecked
                    ? `Bỏ đánh giá ${formatStarValue(halfVal)} sao`
                    : `Chấm ${formatStarValue(halfVal)} sao`
                }
                title={
                  halfChecked
                    ? `Đang chọn ${formatStarValue(halfVal)} sao (bấm lần nữa để bỏ)`
                    : `Chấm ${formatStarValue(halfVal)} sao`
                }
                disabled={!isInteractive}
                onMouseEnter={() => {
                  if (isInteractive) setHovered(halfVal);
                }}
                onFocus={() => {
                  if (isInteractive) setHovered(halfVal);
                }}
                onBlur={() => setHovered(null)}
                onClick={() => handleClick(halfVal)}
                className="absolute inset-y-0 left-0 w-1/2 rounded-l focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer disabled:cursor-default"
              />

              {/* Right half hit target (x.0) */}
              <button
                type="button"
                role="radio"
                aria-checked={fullChecked}
                aria-label={
                  fullChecked
                    ? `Bỏ đánh giá ${formatStarValue(fullVal)} sao`
                    : `Chấm ${formatStarValue(fullVal)} sao`
                }
                title={
                  fullChecked
                    ? `Đang chọn ${formatStarValue(fullVal)} sao (bấm lần nữa để bỏ)`
                    : `Chấm ${formatStarValue(fullVal)} sao`
                }
                disabled={!isInteractive}
                onMouseEnter={() => {
                  if (isInteractive) setHovered(fullVal);
                }}
                onFocus={() => {
                  if (isInteractive) setHovered(fullVal);
                }}
                onBlur={() => setHovered(null)}
                onClick={() => handleClick(fullVal)}
                className="absolute inset-y-0 right-0 w-1/2 rounded-r focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer disabled:cursor-default"
              />
            </div>
          );
        })}
      </div>

      <span className="flex min-w-[34px] items-center justify-end text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
        ) : hovered !== null ? (
          `${formatStarValue(hovered)}/5`
        ) : (
          formattedCurrent
        )}
      </span>
    </div>
  );
}
