"use client";

type HapticIntensity = "light" | "medium" | "heavy";
type HapticPattern = "success" | "error" | "warning" | "info" | "click" | "navigation";

interface HapticOptions {
  intensity?: HapticIntensity;
  pattern?: HapticPattern;
}

const vibrationPatterns: Record<HapticPattern, number[]> = {
  success: [50, 30, 50], // Two short pulses
  error: [100, 50, 100, 50, 100], // Three longer pulses
  warning: [75, 50, 75], // Two medium pulses
  info: [30], // Single short pulse
  click: [10], // Very short tap
  navigation: [20, 10, 20], // Quick double tap
};

const intensityMultiplier: Record<HapticIntensity, number> = {
  light: 0.5,
  medium: 1,
  heavy: 1.5,
};

// Haptics hold no state, so the functions live at module scope and the hook
// returns one shared object. A fresh object per render made every callback
// that depends on it (and the snackbar context value) change on each render.
function vibrate(options: HapticOptions = {}) {
  const { intensity = "medium", pattern = "click" } = options;

  // Check if vibration API is supported
  if (typeof navigator === "undefined" || !navigator.vibrate) {
    return false;
  }

  const basePattern = vibrationPatterns[pattern];
  const multiplier = intensityMultiplier[intensity];

  // Apply intensity multiplier to vibration durations
  const adjustedPattern = basePattern.map((duration) =>
    Math.round(duration * multiplier)
  );

  try {
    navigator.vibrate(adjustedPattern);
    return true;
  } catch {
    return false;
  }
}

const haptics = {
  vibrate,
  success: (intensity: HapticIntensity = "medium") =>
    vibrate({ pattern: "success", intensity }),
  error: (intensity: HapticIntensity = "heavy") =>
    vibrate({ pattern: "error", intensity }),
  warning: (intensity: HapticIntensity = "medium") =>
    vibrate({ pattern: "warning", intensity }),
  info: (intensity: HapticIntensity = "light") =>
    vibrate({ pattern: "info", intensity }),
  click: (intensity: HapticIntensity = "light") =>
    vibrate({ pattern: "click", intensity }),
  navigation: (intensity: HapticIntensity = "light") =>
    vibrate({ pattern: "navigation", intensity }),
};

export function useHaptics() {
  return haptics;
}
