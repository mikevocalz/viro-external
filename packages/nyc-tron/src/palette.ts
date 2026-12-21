import type { SpatialPanelProps } from "@viro-external/ui";

/**
 * Structural mirror of @nyc-tron/core's exported TronTheme (2.0.0).
 * A validated TronTheme is assignable without importing NYC-Tron at runtime.
 */
export type TronTheme = {
  readonly colors: {
    readonly primary: string;
    readonly onPrimary: string;
    readonly surfaceRaised: string;
    readonly surfaceSunken: string;
    readonly border: string;
    readonly text: string;
    readonly textMuted: string;
    readonly focus: string;
    readonly danger?: string;
    readonly onDanger?: string;
    readonly accent?: string;
    readonly info?: string;
    readonly success?: string;
  };
  readonly shape: {
    readonly controlRadius: number;
    readonly cardRadius: number;
    readonly borderWidth: number;
  };
  readonly density: "comfortable" | "compact" | "touch";
  readonly motion: {
    readonly fastMs: number;
    readonly standardMs: number;
  };
};

/** ViroUI's palette contract; primaryText is supplied by Viro PR #99. */
export type ViroUIPalette = {
  card: string;
  panel: string;
  control: string;
  controlLit: string;
  primary: string;
  primaryLit: string;
  primaryText: string;
  dangerText: string;
  success: string;
  successLit: string;
  warning: string;
  warningLit: string;
  danger: string;
  dangerLit: string;
  track: string;
  fill: string;
  text: string;
  secondaryText: string;
  disabledText: string;
};

export type SpatialPanelThemeOptions = {
  /**
   * Convert NYC-Tron's CSS-pixel card radius to Viro's world-space metres.
   * Required to map cardRadius; do not assume CSS px and spatial metres match.
   */
  metersPerCssPixel?: number;
};

export type TronSpatialPanelProps = Pick<SpatialPanelProps, "cornerRadius">;

const color = (value: string | undefined, fallback: string) => value ?? fallback;

/**
 * Map the real NYC-Tron semantic theme to ViroUI's palette.
 * NYC-Tron remains the source of truth; no Tron colors are hardcoded here.
 */
export function toViroUIPalette(theme: TronTheme): ViroUIPalette {
  assertTronTheme(theme);
  const c = theme.colors;
  const primary = c.primary;
  const accent = color(c.accent, primary);
  const success = color(c.success, primary);
  const warning = accent;
  const danger = color(c.danger, primary);
  return {
    card: c.surfaceRaised,
    panel: c.surfaceSunken,
    control: c.surfaceRaised,
    controlLit: accent,
    primary,
    primaryLit: accent,
    primaryText: c.onPrimary,
    dangerText: c.danger === undefined ? c.onPrimary : c.onDanger!,
    success,
    successLit: success,
    warning,
    warningLit: warning,
    danger,
    dangerLit: danger,
    track: c.border,
    fill: accent,
    text: c.text,
    secondaryText: c.textMuted,
    disabledText: c.textMuted,
  };
}

/**
 * Map cardRadius only when the caller supplies an explicit CSS-pixel-to-metre
 * scale. controlRadius and borderWidth remain native control metrics and are
 * not misapplied to world-space panel geometry.
 */
export function getUnmappedTronThemeTokens(options: SpatialPanelThemeOptions = {}): readonly string[] {
  const scale = options.metersPerCssPixel;
  if (scale !== undefined && (!Number.isFinite(scale) || scale <= 0)) {
    throw new RangeError("metersPerCssPixel must be a finite positive number.");
  }
  return Object.freeze([
    "colors.info",
    "colors.focus",
    "shape.controlRadius",
    "shape.borderWidth",
    "density",
    "motion.fastMs",
    "motion.standardMs",
    ...(options.metersPerCssPixel === undefined ? ["shape.cardRadius"] : []),
  ]);
}

export function toTronSpatialPanelProps(
  theme: TronTheme,
  options: SpatialPanelThemeOptions = {},
): TronSpatialPanelProps {
  assertTronTheme(theme);
  const scale = options.metersPerCssPixel;
  if (scale === undefined) return {};
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new RangeError("metersPerCssPixel must be a finite positive number.");
  }
  return { cornerRadius: theme.shape.cardRadius * scale };
}

function assertTronTheme(theme: TronTheme): void {
  const required = [
    theme?.colors?.primary,
    theme?.colors?.onPrimary,
    theme?.colors?.surfaceRaised,
    theme?.colors?.surfaceSunken,
    theme?.colors?.border,
    theme?.colors?.text,
    theme?.colors?.textMuted,
    theme?.colors?.focus,
  ];
  if (required.some((value) => typeof value !== "string" || value.trim().length === 0)) {
    throw new TypeError("Expected a validated NYC-Tron TronTheme with all required semantic colors.");
  }
  if (theme.colors?.danger !== undefined && theme.colors.onDanger === undefined) {\n    throw new TypeError("NYC-Tron themes must provide onDanger when defining a custom danger color.");\n  }\n  for (const [name, value] of Object.entries({\n    ...Object.fromEntries(Object.entries({
      danger: theme.colors?.danger,
      onDanger: theme.colors?.onDanger,
      accent: theme.colors?.accent,
      info: theme.colors?.info,
      success: theme.colors?.success,
    }).filter(([, value]) => value !== undefined)),
  })) {
    if (typeof value !== "string" || value.trim().length === 0) {
      throw new TypeError(`Invalid NYC-Tron semantic color: ${name}`);
    }
  }
  if (!["comfortable", "compact", "touch"].includes(theme.density)) {
    throw new TypeError("Invalid NYC-Tron density.");
  }
  for (const [name, value] of Object.entries({
    controlRadius: theme.shape?.controlRadius,
    cardRadius: theme.shape?.cardRadius,
    borderWidth: theme.shape?.borderWidth,
    fastMs: theme.motion?.fastMs,
    standardMs: theme.motion?.standardMs,
  })) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new RangeError(`Invalid NYC-Tron theme metric: ${name}`);
    }
  }
}
