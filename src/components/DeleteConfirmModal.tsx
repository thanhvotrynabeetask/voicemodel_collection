"use client";

import { useEffect } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";

interface DeleteConfirmModalProps {
  modelName: string;
  deleting: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  modelName,
  deleting,
  error,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel, deleting]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2e261f]/35 backdrop-blur-[3px] p-4"
      onClick={() => {
        if (!deleting) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div
        className="neu-card w-full max-w-md rounded-3xl p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="neu-inset flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#b5453b]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="delete-modal-title"
                className="text-lg font-bold text-[#332c25]"
              >
                Xác nhận xóa
              </h2>
              <p className="text-xs text-[#6e6357]">
                Hành động này không thể hoàn tác
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            aria-label="Đóng"
            className="neu-button flex h-8 w-8 items-center justify-center rounded-full text-[#6e6357] cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-[#4f453b]">
          Bạn có chắc chắn muốn xóa model{" "}
          <span className="font-semibold text-[#332c25]">{modelName}</span>{" "}
          cùng file âm thanh mẫu (nếu có)?
        </p>

        {error ? (
          <p className="mt-3 rounded-xl bg-[#f7e3e0] px-3 py-2 text-xs font-medium text-[#b5453b]">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="neu-button rounded-2xl px-4 py-2 text-sm font-medium text-[#5c5145] cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="neu-button-danger inline-flex items-center gap-2 rounded-2xl px-5 py-2 text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {deleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang xóa...
              </>
            ) : (
              "Xóa model"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
