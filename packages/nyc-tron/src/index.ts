import type { SpatialPanelProps } from "@viro-external/ui";

/**
 * Stable, renderer-neutral subset of NYC-Tron design tokens.
 * The app owns extraction from its installed NYC-Tron version; this package
 * deliberately does not import the design system or its runtime.
 */
export type TronSpatialMode = "neon" | "classic" | "infrax";

export type TronSpatialTokens = {
  color: {
    surface: string;
    surfaceElevated: string;
    border: string;
    text: string;
    mutedText: string;
    accent: string;
    accentText: string;
  };
  panel: {
    opacity?: number;
    cornerRadiusM?: number;
    curvature?: number;
    glass?: boolean;
    /** Optional material registered by the host with Viro External. */
    surfaceMaterial?: string;
  };
  effects?: {
    glow?: "off" | "low" | "medium" | "high";
  };
};

export type TronSpatialTheme = {
  mode: TronSpatialMode;
  tokens: Readonly<TronSpatialTokens>;
};

export type TronSpatialThemeAdapterOptions = {
  mode: TronSpatialMode;
  /** Resolve tokens from the exact NYC-Tron version and active color scheme. */
  resolveTokens: (mode: TronSpatialMode) => TronSpatialTokens;
};

export type TronSpatialPanelProps = Pick<
  SpatialPanelProps,
  "variant" | "opacity" | "cornerRadius" | "curvature" | "surfaceMaterial"
>;

/**
 * Create a snapshot for one theme mode. Recreate it when the app's scheme or
 * NYC-Tron theme changes; no global ViroUI theme mutation is performed.
 */
export function createTronSpatialTheme(
  options: TronSpatialThemeAdapterOptions,
): TronSpatialTheme {
  const tokens = options.resolveTokens(options.mode);
  assertTokens(tokens);
  return Object.freeze({
    mode: options.mode,
    tokens: Object.freeze({
      ...tokens,
      color: Object.freeze({ ...tokens.color }),
      panel: Object.freeze({ ...tokens.panel }),
      effects: tokens.effects ? Object.freeze({ ...tokens.effects }) : undefined,
    }),
  });
}

/** Convert spatially relevant Tron tokens into the existing SpatialPanel API. */
export function toTronSpatialPanelProps(
  theme: TronSpatialTheme,
): TronSpatialPanelProps {
  const { panel } = theme.tokens;
  return {
    variant: panel.glass ? "glass" : "solid",
    ...(panel.opacity === undefined ? {} : { opacity: panel.opacity }),
    ...(panel.cornerRadiusM === undefined ? {} : { cornerRadius: panel.cornerRadiusM }),
    ...(panel.curvature === undefined ? {} : { curvature: panel.curvature }),
    ...(panel.surfaceMaterial === undefined ? {} : { surfaceMaterial: panel.surfaceMaterial }),
  };
}

function assertTokens(tokens: TronSpatialTokens): void {
  const required = [
    tokens?.color?.surface,
    tokens?.color?.surfaceElevated,
    tokens?.color?.border,
    tokens?.color?.text,
    tokens?.color?.mutedText,
    tokens?.color?.accent,
    tokens?.color?.accentText,
  ];
  if (required.some((value) => typeof value !== "string" || value.length === 0)) {
    throw new TypeError("NYC-Tron spatial theme requires all seven semantic color tokens.");
  }
  const { opacity, cornerRadiusM, curvature } = tokens.panel ?? {};
  if (opacity !== undefined && (opacity < 0 || opacity > 1)) {
    throw new RangeError("panel.opacity must be between 0 and 1.");
  }
  if (cornerRadiusM !== undefined && cornerRadiusM < 0) {
    throw new RangeError("panel.cornerRadiusM cannot be negative.");
  }
  if (curvature !== undefined && (curvature < 0 || curvature > 1)) {
    throw new RangeError("panel.curvature must be between 0 and 1.");
  }
}
