import { ViroUI } from "@reactvision/react-viro";
import { toViroUIPalette, type TronTheme } from "./palette";

/**
 * Apply one NYC-Tron theme to ViroUI's process-wide palette.
 *
 * ViroUI.setTheme is global, not subtree-scoped. Call this once from the
 * application's theme owner (or whenever that owner changes the theme),
 * before rendering/re-rendering the Viro scene. Do not mount competing
 * per-panel providers. Ordinary NYC-Tron web/mobile UI keeps using its own
 * TronThemeProvider and CSS/Uniwind tokens.
 */
export function applyTronThemeToViro(theme: TronTheme): void {
  if (!("primaryText" in ViroUI.THEME) || !("dangerText" in ViroUI.THEME) || !("successText" in ViroUI.THEME) || !("warningText" in ViroUI.THEME)) {
    throw new Error(
      "This NYC-Tron adapter requires the Viro UI semantic foreground roles from mikevocalz/viro PR #99. Update the sibling Viro fork before applying themes.",
    );
  }
  ViroUI.setTheme(toViroUIPalette(theme));
}
