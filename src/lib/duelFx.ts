/**
 * Tiny procedural sound/haptic layer for post-match Duel reactions.
 * No audio files or external requests: short Web Audio envelopes only.
 * Browsers require a user gesture before audio can start, so send handlers call
 * `unlockDuelAudio()` and every failure is swallowed silently.
 */

export type DuelFxTone =
  | "quick"
  | "anim_quick"
  | "emote"
  | "anim_emote"
  | "context"
  | "podium";

let audioContext: AudioContext | null = null;
let unlocked = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (
      window as unknown as {
        webkitAudioContext?: typeof AudioContext;
      }
    ).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!audioContext) audioContext = new Ctor();
    return audioContext;
  } catch {
    return null;
  }
}

export function unlockDuelAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }
  if (!unlocked) unlocked = true;
}

function userHasActivated(): boolean {
  if (typeof navigator === "undefined") return false;
  const activation = (
    navigator as Navigator & {
      userActivation?: { hasBeenActive?: boolean };
    }
  ).userActivation;
  if (activation && typeof activation.hasBeenActive === "boolean") {
    return activation.hasBeenActive;
  }
  return true;
}

function note(
  ctx: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  type: OscillatorType,
  volume: number,
): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function playTone(tone: DuelFxTone): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }
  const now = ctx.currentTime + 0.01;
  switch (tone) {
    case "quick":
      note(ctx, 520, now, 0.11, "sine", 0.035);
      note(ctx, 700, now + 0.045, 0.12, "sine", 0.03);
      break;
    case "anim_quick":
      note(ctx, 587, now, 0.1, "triangle", 0.04);
      note(ctx, 784, now + 0.07, 0.12, "triangle", 0.035);
      note(ctx, 988, now + 0.14, 0.16, "sine", 0.03);
      break;
    case "emote":
      note(ctx, 392, now, 0.12, "sine", 0.035);
      break;
    case "anim_emote":
      note(ctx, 440, now, 0.1, "triangle", 0.04);
      note(ctx, 660, now + 0.08, 0.12, "triangle", 0.038);
      note(ctx, 880, now + 0.17, 0.16, "sine", 0.03);
      break;
    case "context":
      note(ctx, 523, now, 0.1, "triangle", 0.038);
      note(ctx, 659, now + 0.075, 0.11, "triangle", 0.035);
      note(ctx, 523, now + 0.16, 0.14, "triangle", 0.03);
      break;
    case "podium":
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
        note(ctx, freq, now + index * 0.11, 0.24, "triangle", 0.04);
        note(ctx, freq / 2, now + index * 0.11, 0.24, "sine", 0.022);
      });
      break;
    default:
      break;
  }
}

function haptic(pattern: number | number[]): void {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  if (!userHasActivated()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* non-fatal */
  }
}

export function playDuelFx(tone: DuelFxTone, opts?: { haptic?: boolean }): void {
  if (!userHasActivated()) return;
  try {
    playTone(tone);
  } catch {
    /* audio unsupported or blocked */
  }
  if (opts?.haptic === false) return;
  switch (tone) {
    case "quick":
      haptic(8);
      break;
    case "anim_quick":
      haptic([12, 24, 12]);
      break;
    case "emote":
      haptic(10);
      break;
    case "anim_emote":
      haptic([18, 26, 18]);
      break;
    case "context":
      haptic([10, 24, 10, 24]);
      break;
    case "podium":
      haptic([24, 40, 48]);
      break;
    default:
      break;
  }
}

let audioUnlockedByGesture = false;

export function primeDuelAudioOnce(): void {
  if (audioUnlockedByGesture || typeof document === "undefined") return;
  const unlock = () => {
    audioUnlockedByGesture = true;
    unlockDuelAudio();
    document.removeEventListener("pointerdown", unlock);
    document.removeEventListener("keydown", unlock);
  };
  document.addEventListener("pointerdown", unlock, { passive: true });
  document.addEventListener("keydown", unlock);
}
