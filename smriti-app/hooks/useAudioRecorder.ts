"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const MAX_RECORDING_SECONDS = 30;
export const MAX_RECORDING_BYTES = 10_000_000;

export type RecorderMode = "tap" | "hold";
export type RecorderState = "idle" | "recording" | "stopped" | "error";

export interface RecordedClip {
  blob: Blob;
  mimeType: string;
  extension: string;
  durationMs: number;
  objectUrl: string;
}

export interface UseAudioRecorderResult {
  state: RecorderState;
  mode: RecorderMode;
  setMode: (mode: RecorderMode) => void;
  elapsedMs: number;
  remainingSec: number;
  audioLevel: number;
  clip: RecordedClip | null;
  errorMessage: string | null;
  isInAppBrowserBlocked: boolean;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  clearClip: () => void;
}

function pickSupportedMime(): { mimeType: string; extension: string } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "", extension: "webm" };
  }
  const candidates: Array<{ mime: string; ext: string }> = [
    { mime: "audio/webm;codecs=opus", ext: "webm" },
    { mime: "audio/webm", ext: "webm" },
    { mime: "audio/mp4", ext: "m4a" },
    { mime: "audio/ogg;codecs=opus", ext: "ogg" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) {
      return { mimeType: c.mime, extension: c.ext };
    }
  }
  return { mimeType: "", extension: "webm" };
}

function detectWhatsAppInApp(): boolean {
  if (typeof navigator === "undefined") return false;
  return /WhatsApp|FBAN|FBAV|Instagram/i.test(navigator.userAgent);
}

export function useAudioRecorder(
  options: {
    initialMode?: RecorderMode;
    maxSeconds?: number;
    onClipReady?: (clip: RecordedClip) => void;
  } = {}
): UseAudioRecorderResult {
  const maxSeconds = Math.min(options.maxSeconds ?? MAX_RECORDING_SECONDS, MAX_RECORDING_SECONDS);
  const [mode, setMode] = useState<RecorderMode>(options.initialMode ?? "tap");
  const [state, setState] = useState<RecorderState>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isInAppBrowserBlocked, setIsInAppBrowserBlocked] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const meterCtxRef = useRef<AudioContext | null>(null);
  const clipUrlRef = useRef<string | null>(null);
  const cancelRequestedRef = useRef(false);
  const onClipReadyRef = useRef(options.onClipReady);
  onClipReadyRef.current = options.onClipReady;

  const stopTracksAndTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (meterCtxRef.current) {
      meterCtxRef.current.close().catch(() => {});
      meterCtxRef.current = null;
    }
    analyserRef.current = null;
    setAudioLevel(0);
  }, []);

  const clearClip = useCallback(() => {
    if (clipUrlRef.current) {
      URL.revokeObjectURL(clipUrlRef.current);
      clipUrlRef.current = null;
    }
    setClip(null);
    setElapsedMs(0);
    setErrorMessage(null);
    setIsInAppBrowserBlocked(false);
    setState("idle");
  }, []);

  const stopRecording = useCallback(() => {
    cancelRequestedRef.current = true;
    const rec = recorderRef.current;
    if (rec && rec.state === "recording") {
      try {
        rec.stop();
        return;
      } catch {
        stopTracksAndTimers();
        setState("idle");
        return;
      }
    }
    // If stop was pressed while getUserMedia was still resolving, clean up immediately
    stopTracksAndTimers();
    setState((prev) => (prev === "recording" ? "idle" : prev));
  }, [stopTracksAndTimers]);

  const startRecording = useCallback(async () => {
    cancelRequestedRef.current = false;
    setErrorMessage(null);
    setIsInAppBrowserBlocked(false);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setIsInAppBrowserBlocked(detectWhatsAppInApp());
      setErrorMessage(
        detectWhatsAppInApp()
          ? "Microphone is blocked inside this in-app browser. Please open this page in Chrome or Safari to record."
          : "Your browser does not support voice recording. Please open in Chrome or Safari."
      );
      setState("error");
      return;
    }

    if (typeof MediaRecorder === "undefined") {
      setErrorMessage("Voice recording is unavailable in this browser. Try Chrome or Safari.");
      setState("error");
      return;
    }

    try {
      if (clipUrlRef.current) {
        URL.revokeObjectURL(clipUrlRef.current);
        clipUrlRef.current = null;
      }
      setClip(null);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // User released Hold button or tapped Stop before microphone finished opening
      if (cancelRequestedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        setState("idle");
        return;
      }
      streamRef.current = stream;

      const { mimeType, extension } = pickSupportedMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48_000 })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;
      chunksRef.current = [];
      startedAtRef.current = Date.now();

      // Live audio level meter via Web Audio AnalyserNode
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          meterCtxRef.current = ctx;
          analyserRef.current = analyser;
          const samples = new Uint8Array(analyser.frequencyBinCount);

          const pump = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteTimeDomainData(samples);
            let sum = 0;
            for (let i = 0; i < samples.length; i++) {
              const v = ((samples[i] ?? 128) - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / samples.length);
            setAudioLevel(Math.min(1, rms * 4));
            rafRef.current = window.requestAnimationFrame(pump);
          };
          rafRef.current = window.requestAnimationFrame(pump);
        }
      } catch {
        // Non-fatal if analyser cannot attach
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const durationMs = Math.max(300, Math.min(maxSeconds * 1000, Date.now() - startedAtRef.current));
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        stopTracksAndTimers();

        if (blob.size === 0) {
          setErrorMessage("No audio was captured. Please hold or speak a little closer to the mic.");
          setState("error");
          return;
        }
        if (blob.size > MAX_RECORDING_BYTES) {
          setErrorMessage("Recording exceeded 10 MB limit. Please record a shorter clip.");
          setState("error");
          return;
        }

        const objectUrl = URL.createObjectURL(blob);
        clipUrlRef.current = objectUrl;
        const finalClip: RecordedClip = {
          blob,
          mimeType: finalMime.split(";")[0] || "audio/webm",
          extension,
          durationMs,
          objectUrl,
        };
        setClip(finalClip);
        setElapsedMs(durationMs);
        setState("stopped");
        onClipReadyRef.current?.(finalClip);
      };

      recorder.start(250);
      setElapsedMs(0);
      setState("recording");

      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAtRef.current;
        setElapsedMs(Math.min(elapsed, maxSeconds * 1000));
        if (elapsed >= maxSeconds * 1000) {
          if (recorder.state === "recording") {
            recorder.stop();
          }
        }
      }, 100);
    } catch (err) {
      stopTracksAndTimers();
      const errName = err instanceof DOMException ? err.name : "";
      const inApp = detectWhatsAppInApp();
      setIsInAppBrowserBlocked(inApp);
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setErrorMessage(
          inApp
            ? "Microphone access is blocked inside WhatsApp / in-app browser. Tap the menu and choose Open in Chrome or Safari."
            : "Microphone permission was denied. Please allow mic access in your browser settings and try again."
        );
      } else if (errName === "NotFoundError") {
        setErrorMessage("No microphone was detected on this device.");
      } else {
        setErrorMessage("Could not start recording. Try opening this page in Chrome or Safari.");
      }
      setState("error");
    }
  }, [maxSeconds, stopTracksAndTimers]);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state === "recording") {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopTracksAndTimers();
      if (clipUrlRef.current) {
        URL.revokeObjectURL(clipUrlRef.current);
      }
    };
  }, [stopTracksAndTimers]);

  const remainingSec = Math.max(0, Math.ceil((maxSeconds * 1000 - elapsedMs) / 1000));

  return {
    state,
    mode,
    setMode,
    elapsedMs,
    remainingSec,
    audioLevel,
    clip,
    errorMessage,
    isInAppBrowserBlocked,
    startRecording,
    stopRecording,
    clearClip,
  };
}
