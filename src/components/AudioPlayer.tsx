"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, AlertCircle, Loader2, RotateCcw } from "lucide-react";
import { formatDuration, formatFileSize } from "@/lib/format";

interface AudioPlayerProps {
  src: string;
  label?: string;
  tags?: string[];
  fileName?: string | null;
  fileSize?: number | null;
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
  fileName,
  fileSize,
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

    // Allow retrying cleanly if a previous load failed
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
        // Play was interrupted by pause() or reload — not a fatal error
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

  return (
    <div className="neu-inset rounded-2xl px-3 py-2.5 min-w-[210px] max-w-[300px]">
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

      <div className="flex items-center gap-2.5">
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
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full cursor-pointer ${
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

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] mb-1">
            <div className="flex min-w-0 items-center gap-1">
              {tags && tags.length > 0 ? (
                tags.map((tag) => (
                  <span
                    key={tag}
                    className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--accent-soft-text)]"
                  >
                    {tag}
                  </span>
                ))
              ) : label ? (
                <span className="shrink-0 rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--accent-soft-text)]">
                  {label}
                </span>
              ) : null}
              <span
                className="truncate font-medium text-[var(--text-strong)]"
                title={fileName || undefined}
              >
                {fileName || "Mẫu giọng"}
              </span>
            </div>
            <span className="shrink-0 tabular-nums">
              {errorMessage ? (
                <span
                  className="inline-flex items-center gap-1 text-[var(--danger)]"
                  title={errorMessage}
                >
                  <AlertCircle className="h-3 w-3" />
                  Lỗi
                </span>
              ) : (
                `${formatDuration(currentTime)} / ${duration > 0 ? formatDuration(duration) : "--:--"}`
              )}
            </span>
          </div>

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
        </div>
      </div>

      {fileSize || errorMessage ? (
        <div className="mt-1 flex items-center justify-between gap-2 pl-10 text-[10px]">
          {fileSize ? (
            <span className="inline-flex items-center gap-1 text-[var(--text-subtle)]">
              <Volume2 className="h-3 w-3" />
              {formatFileSize(fileSize)}
            </span>
          ) : (
            <span />
          )}
          {errorMessage ? (
            <span className="truncate text-[var(--danger)]" title={errorMessage}>
              Bấm để thử lại
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
