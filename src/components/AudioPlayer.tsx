"use client";

import { useEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  AlertCircle,
  Loader2,
  RotateCcw,
  StickyNote,
  Clock,
} from "lucide-react";
import { formatDuration, formatGenerationTime } from "@/lib/format";
import type { SampleGender, SampleRegion, SampleTimeUnit } from "@/lib/types";

interface AudioPlayerProps {
  src: string;
  label?: string;
  tags?: string[];
  gender?: SampleGender | null;
  region?: SampleRegion | null;
  noteTitle?: string | null;
  generationTime?: number | null;
  generationUnit?: SampleTimeUnit | null;
  gpu?: string | null;
  fileName?: string | null;
  fileSize?: number | null; // Kept optional for backwards compatibility; no longer rendered
  activeAudioId: string | null;
  audioId: string;
  onActivate: (audioId: string | null) => void;
}

function getMediaErrorMessage(mediaError: MediaError | null): string {
  if (!mediaError) return "Không thể phát file âm thanh.";
  switch (mediaError.code) {
    case MediaError.MEDIA_ERR_ABORTED:
      return "Đã hủy tải âm thanh.";
    case MediaError.MEDIA_ERR_NETWORK:
      return "Lỗi mạng khi tải file âm thanh.";
    case MediaError.MEDIA_ERR_DECODE:
      return "File âm thanh bị lỗi hoặc codec không hỗ trợ.";
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return "Định dạng hoặc URL âm thanh không được trình duyệt hỗ trợ.";
    default:
      return "Không thể phát file âm thanh.";
  }
}

export function AudioPlayer({
  src,
  label,
  tags,
  gender,
  region,
  noteTitle,
  generationTime,
  generationUnit,
  gpu,
  fileName,
  activeAudioId,
  audioId,
  onActivate,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Reset state when src changes and read cached metadata if already loaded
  useEffect(() => {
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTime(0);
    setErrorMessage(null);

    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    } else {
      setDuration(0);
    }
  }, [src]);

  // Pause this player if another player becomes active
  useEffect(() => {
    const audio = audioRef.current;
    if (activeAudioId !== audioId && audio && !audio.paused) {
      audio.pause();
    }
  }, [activeAudioId, audioId]);

  const syncDuration = (audio: HTMLAudioElement) => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    }
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audio.paused) {
      audio.pause();
      if (activeAudioId === audioId) {
        onActivate(null);
      }
      return;
    }

    if (errorMessage) {
      setErrorMessage(null);
      audio.load();
    }

    onActivate(audioId);
    setIsLoading(true);
    try {
      await audio.play();
    } catch (err) {
      setIsLoading(false);
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      const message =
        err instanceof DOMException && err.name === "NotSupportedError"
          ? "Trình duyệt không hỗ trợ định dạng file này."
          : "Không thể phát file âm thanh.";
      console.warn("[AudioPlayer] play() failed:", { src, err });
      setErrorMessage(message);
      setIsPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    const value = Number(e.target.value);
    if (!audio || !Number.isFinite(value)) return;
    audio.currentTime = value;
    setCurrentTime(value);
  };

  const progress =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const hasExplicitMeta = gender !== undefined || region !== undefined;
  const fallbackTags = tags && tags.length > 0 ? tags : label ? [label] : [];
  const regionLabel =
    region === "bac"
      ? "Bắc"
      : region === "trung"
        ? "Trung"
        : region === "nam"
          ? "Nam"
          : null;
  const showTagRow = hasExplicitMeta
    ? Boolean(gender || regionLabel)
    : fallbackTags.length > 0;
  const genTimeInfo = formatGenerationTime(generationTime, generationUnit);
  const gpuLabel = gpu?.trim() || null;

  return (
    <div className="neu-inset w-full min-w-[210px] rounded-2xl px-3.5 py-2.5">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          syncDuration(e.currentTarget);
          setErrorMessage(null);
        }}
        onDurationChange={(e) => syncDuration(e.currentTarget)}
        onCanPlay={(e) => {
          syncDuration(e.currentTarget);
          setIsLoading(false);
        }}
        onWaiting={() => {
          if (isPlaying) setIsLoading(true);
        }}
        onPlaying={() => {
          setIsLoading(false);
          setIsPlaying(true);
          setErrorMessage(null);
        }}
        onPlay={() => {
          setIsPlaying(true);
          onActivate(audioId);
        }}
        onPause={() => {
          setIsPlaying(false);
          setIsLoading(false);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setIsLoading(false);
          setCurrentTime(0);
          if (activeAudioId === audioId) {
            onActivate(null);
          }
        }}
        onError={(e) => {
          const msg = getMediaErrorMessage(e.currentTarget.error);
          console.warn("[AudioPlayer] media error:", {
            src,
            code: e.currentTarget.error?.code,
            msg,
          });
          setErrorMessage(msg);
          setIsPlaying(false);
          setIsLoading(false);
        }}
      />

      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          title={errorMessage ?? (isPlaying ? "Tạm dừng" : "Nghe thử")}
          aria-label={
            errorMessage
              ? "Thử phát lại âm thanh"
              : isPlaying
                ? "Tạm dừng âm thanh"
                : "Nghe thử âm thanh"
          }
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full cursor-pointer ${
            isPlaying
              ? "neu-button-accent"
              : errorMessage
                ? "neu-button text-[var(--danger)]"
                : "neu-button text-[var(--accent-text)]"
          }`}
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : errorMessage ? (
            <RotateCcw className="h-3.5 w-3.5" />
          ) : isPlaying ? (
            <Pause className="h-3.5 w-3.5" fill="currentColor" />
          ) : (
            <Play className="h-3.5 w-3.5 ml-0.5" fill="currentColor" />
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Top section: Title + gender/region tags (left) | Gen Time & GPU badges (right) */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <p
                className="text-xs font-semibold leading-snug text-[var(--text-strong)] break-words"
                title={fileName || undefined}
              >
                {fileName || "Mẫu giọng"}
              </p>
              {showTagRow ? (
                <div className="flex flex-wrap items-center gap-1">
                  {hasExplicitMeta ? (
                    <>
                      {gender === "nam" ? (
                        <span
                          style={{
                            backgroundColor: "var(--gender-male-bg)",
                            color: "var(--gender-male-text)",
                            borderColor: "var(--gender-male-border)",
                          }}
                          className="shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                        >
                          Nam
                        </span>
                      ) : gender === "nu" ? (
                        <span
                          style={{
                            backgroundColor: "var(--gender-female-bg)",
                            color: "var(--gender-female-text)",
                            borderColor: "var(--gender-female-border)",
                          }}
                          className="shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                        >
                          Nữ
                        </span>
                      ) : null}
                      {regionLabel ? (
                        <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--accent-soft-text)]">
                          {regionLabel}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    fallbackTags.map((tag) => (
                      <span
                        key={tag}
                        className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--accent-soft-text)]"
                      >
                        {tag}
                      </span>
                    ))
                  )}
                </div>
              ) : null}
            </div>
            {genTimeInfo || gpuLabel ? (
              <div className="flex shrink-0 flex-col items-end gap-1">
                {genTimeInfo ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--accent-text)] whitespace-nowrap"
                    title={`Thời gian tạo audio: ${genTimeInfo.full}`}
                  >
                    <Clock className="h-2.5 w-2.5 shrink-0" />
                    <span className="font-medium text-[var(--text-subtle)]">
                      Gen Time:
                    </span>
                    <span>{genTimeInfo.compact}</span>
                  </span>
                ) : null}
                {gpuLabel ? (
                  <span
                    className="inline-flex max-w-[160px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]"
                    title={`GPU: ${gpuLabel}`}
                  >
                    <span className="shrink-0 font-medium text-[var(--text-subtle)]">
                      GPU:
                    </span>
                    <span className="truncate">{gpuLabel}</span>
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Middle row: progress seek bar */}
          <div className="relative h-2 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-100"
                style={{ width: `${progress}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 0}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              disabled={duration <= 0 || Boolean(errorMessage)}
              aria-label="Tua âm thanh"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
            />
          </div>

          {/* Bottom row: linked note text badge (left) + duration (right) */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-0.5">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              {noteTitle ? (
                <span
                  className="inline-flex max-w-[220px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--text-secondary)]"
                  title={`Text mẫu: ${noteTitle}`}
                >
                  <StickyNote className="h-2.5 w-2.5 shrink-0 text-[var(--accent)]" />
                  <span className="truncate">{noteTitle}</span>
                </span>
              ) : null}
            </div>

            <span className="ml-auto shrink-0 text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
              {errorMessage ? (
                <span
                  className="inline-flex items-center gap-1 text-[var(--danger)]"
                  title={errorMessage}
                >
                  <AlertCircle className="h-3 w-3" />
                  Lỗi • Bấm thử lại
                </span>
              ) : (
                `${formatDuration(currentTime)} / ${duration > 0 ? formatDuration(duration) : "--:--"}`
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
