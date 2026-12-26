/**
 * Synthesized Web Audio earcons for /listen — zero external MP3 loading delay.
 * Strictly unlocked/resumed inside a user gesture so iOS Safari never mutes playback.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

export async function unlockEarcons(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      // Ignore if browser rejects outside gesture
    }
  }
}

export function vibrateSoft(pattern: number | number[] = 18): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Gracefully skipped on iOS Safari / desktop
    }
  }
}

function playTone(
  frequency: number,
  durationSec: number,
  delaySec = 0,
  volume = 0.08,
  type: OscillatorType = "sine"
): void {
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

/** Gentle rising chime when microphone starts listening */
export function playListeningChime(): void {
  playTone(440, 0.14, 0, 0.07, "sine");
  playTone(587.33, 0.18, 0.09, 0.06, "sine");
  vibrateSoft(20);
}

/** Soft low tick while processing query */
export function playProcessingTick(): void {
  playTone(392, 0.08, 0, 0.04, "triangle");
}

/** Warm major chord right before playing a confirmed original family recording */
export function playFoundWarmChord(): void {
  playTone(261.63, 0.45, 0, 0.05, "sine");
  playTone(329.63, 0.45, 0.05, 0.05, "sine");
  playTone(392.0, 0.55, 0.1, 0.055, "sine");
  playTone(523.25, 0.65, 0.15, 0.04, "sine");
  vibrateSoft([16, 40, 20]);
}

/** Gentle descending bell when no confirmed story matched (`found: false`) */
export function playUnansweredBell(): void {
  playTone(440, 0.28, 0, 0.055, "sine");
  playTone(349.23, 0.36, 0.16, 0.045, "sine");
}
