"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type ToastTone = "success" | "info" | "error";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  body?: string;
}

interface ToastContextValue {
  showToast: (title: string, options?: { tone?: ToastTone; body?: string }) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

let nextToastId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, options: { tone?: ToastTone; body?: string } = {}) => {
      const id = nextToastId++;
      const tone = options.tone ?? "success";
      setToasts((prev) => [...prev.slice(-2), { id, tone, title, body: options.body }]);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(tone === "error" ? [24, 30, 24] : 14);
        } catch {
          // ignore on unsupported browsers
        }
      }
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[9998] flex flex-col items-center gap-2 px-4"
      >
        <AnimatePresence>
          {toasts.map((t) => {
            const Icon =
              t.tone === "error"
                ? AlertCircle
                : t.tone === "info"
                  ? Info
                  : CheckCircle2;
            const ring =
              t.tone === "error"
                ? "border-red-400/60 bg-[#2C1014] text-white"
                : t.tone === "info"
                  ? "border-[#E6BF70]/60 bg-[#151A3D] text-[#FAF7F2]"
                  : "border-emerald-400/50 bg-[#0D2E25] text-white";
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: -22, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.94 }}
                transition={{ type: "spring", stiffness: 460, damping: 28 }}
                className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 shadow-[0_18px_40px_-14px_rgba(12,13,24,0.5)] ${ring}`}
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#E6BF70]" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold leading-snug">{t.title}</div>
                  {t.body ? (
                    <div className="mt-0.5 text-xs text-white/80">{t.body}</div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss notification"
                  className="rounded-full p-0.5 text-white/70 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
