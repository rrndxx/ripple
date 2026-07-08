"use client";

type ToneConfig = {
  frequency: number;
  duration: number;
  type: OscillatorType;
  gain: number;
};

const SOUND_STORAGE_KEY = "cause_effect_sound_enabled";

let audioCtx: AudioContext | null = null;

export function isSoundEnabled() {
  if (typeof window === "undefined") {
    return true;
  }

  const value = window.localStorage.getItem(SOUND_STORAGE_KEY);
  return value !== "false";
}

export function setSoundEnabled(enabled: boolean) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  window.dispatchEvent(
    new CustomEvent("sound-setting-changed", {
      detail: { enabled },
    }),
  );
}

function getAudioContext() {
  if (typeof window === "undefined") {
    return null;
  }

  if (!audioCtx) {
    audioCtx = new window.AudioContext();
  }

  return audioCtx;
}

async function playTone(config: ToneConfig) {
  if (!isSoundEnabled()) {
    return;
  }

  const ctx = getAudioContext();

  if (!ctx) {
    return;
  }

  if (ctx.state === "suspended") {
    await ctx.resume();
  }

  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = config.type;
  oscillator.frequency.value = config.frequency;

  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(config.gain, ctx.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + config.duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);

  oscillator.start();
  oscillator.stop(ctx.currentTime + config.duration + 0.02);
}

export async function playClickSound() {
  await playTone({
    frequency: 520,
    duration: 0.07,
    type: "triangle",
    gain: 0.03,
  });
}

export async function playSuccessSound() {
  await playTone({ frequency: 620, duration: 0.08, type: "sine", gain: 0.03 });
  await playTone({ frequency: 740, duration: 0.09, type: "sine", gain: 0.03 });
}

export async function playErrorSound() {
  await playTone({
    frequency: 260,
    duration: 0.1,
    type: "sawtooth",
    gain: 0.025,
  });
}
