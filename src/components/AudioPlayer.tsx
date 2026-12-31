"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, AlertCircle } from "lucide-react";
import { formatDuration, formatFileSize } from "@/lib/format";

interface AudioPlayerProps {
  src: string;
  fileName?: string | null;
  fileSize?: number | null;
  activeAudioId: string | null;
  audioId: string;
  onActivate: (audioId: string | null) => void;
}

export function AudioPlayer({
  src,
  fileName,
  fileSize,
  activeAudioId,
  audioId,
  onActivate,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (activeAudioId !== audioId && isPlaying && audioRef.current) {
      audioRef.current.pause();
    }
  }, [activeAudioId, audioId, isPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
      setError(false);
    };
    const handlePlay = () => {
      setIsPlaying(true);
      onActivate(audioId);
    };
    const handlePause = () => {
      setIsPlaying(false);
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      if (activeAudioId === audioId) {
        onActivate(null);
      }
    };
    const handleError = () => {
      setError(true);
      setIsPlaying(false);
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    };
  }, [audioId, activeAudioId, onActivate]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || error) return;

    if (isPlaying) {
      audio.pause();
      if (activeAudioId === audioId) {
        onActivate(null);
      }
    } else {
      onActivate(audioId);
      try {
        await audio.play();
      } catch {
        setError(true);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    const value = Number(e.target.value);
    if (!audio || !Number.isFinite(value)) return;
    audio.currentTime = value;
    setCurrentTime(value);
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="neu-inset rounded-2xl px-3 py-2.5 min-w-[210px] max-w-[300px]">
      <audio ref={audioRef} src={src} preload="metadata" />
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          disabled={error}
          aria-label={isPlaying ? "Tạm dừng âm thanh" : "Nghe thử âm thanh"}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            isPlaying ? "neu-button-accent" : "neu-button text-[var(--accent-text)]"
          }`}
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" fill="currentColor" />
          ) : (
            <Play className="h-3.5 w-3.5 ml-0.5" fill="currentColor" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] mb-1">
            <span className="truncate font-medium text-[var(--text-strong)]" title={fileName || undefined}>
              {fileName || "Mẫu giọng"}
            </span>
            <span className="shrink-0 tabular-nums">
              {error ? (
                <span className="inline-flex items-center gap-1 text-[var(--danger)]">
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
              disabled={duration <= 0 || error}
              aria-label="Tua âm thanh"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
            />
          </div>
        </div>
      </div>

      {fileSize ? (
        <div className="mt-1 flex items-center gap-1 pl-10 text-[10px] text-[var(--text-subtle)]">
          <Volume2 className="h-3 w-3" />
          <span>{formatFileSize(fileSize)}</span>
        </div>
      ) : null}
    </div>
  );
}
