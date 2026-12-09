import type { GymTheme } from "@gym/shared";

export const defaultTheme: GymTheme = {
  primary: "#173e35",
  secondary: "#e3ece8",
  accent: "#d6ed99",
  background: "#f4f6f5",
};

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

function validHex(value: string | undefined, fallback: string): string {
  return value && HEX_COLOR_RE.test(value) ? value : fallback;
}

export function relativeLuminance(hex: string): number {
  const parts = hex
    .slice(1)
    .match(/.{2}/g)
    ?.map((v) => parseInt(v, 16) / 255) ?? [1, 1, 1];
  return parts
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, idx) => sum + v * [0.2126, 0.7152, 0.0722][idx]!, 0);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lA = relativeLuminance(hexA);
  const lB = relativeLuminance(hexB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Pick dark or light ink with the higher contrast against the given background hex. */
export function ink(hex: string): string {
  const dark = "#111815";
  const light = "#ffffff";
  return contrastRatio(hex, dark) >= contrastRatio(hex, light) ? dark : light;
}

export function normalizeTheme(theme?: Partial<GymTheme> | null): GymTheme {
  return {
    primary: validHex(theme?.primary, defaultTheme.primary),
    secondary: validHex(theme?.secondary, defaultTheme.secondary),
    accent: validHex(theme?.accent, defaultTheme.accent),
    background: validHex(theme?.background, defaultTheme.background),
  };
}

export function themeVars(theme?: Partial<GymTheme> | null): Record<string, string> {
  const normalized = normalizeTheme(theme);
  // Keep app canvas light and neutral if a gym configures a dark background color.
  const canvasBg =
    relativeLuminance(normalized.background) >= 0.72
      ? normalized.background
      : defaultTheme.background;

  return {
    "--primary": normalized.primary,
    "--on-primary": ink(normalized.primary),
    "--secondary": normalized.secondary,
    "--on-secondary": ink(normalized.secondary),
    "--accent": normalized.accent,
    "--on-accent": ink(normalized.accent),
    "--background": canvasBg,
    "--on-background": ink(canvasBg),
  };
}
