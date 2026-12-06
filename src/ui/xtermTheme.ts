import type { ITheme } from '@xterm/xterm';

/**
 * Build an xterm.js theme from the app's CSS custom properties, evaluated at
 * call time. Call again whenever the active theme changes (settings change or
 * a `data-theme` attribute flip) and assign the result to
 * `term.options.theme` — xterm re-renders its palette live.
 */

const THEME_VAR_MAP: Array<[keyof ITheme, string]> = [
  ['background', '--ds-terminal-bg-deep'],
  ['foreground', '--ds-xterm-fg'],
  ['cursor', '--ds-xterm-cursor'],
  ['cursorAccent', '--ds-xterm-cursor-accent'],
  ['selectionBackground', '--ds-xterm-selection'],
  ['black', '--ds-ansi-black'],
  ['red', '--ds-ansi-red'],
  ['green', '--ds-ansi-green'],
  ['yellow', '--ds-ansi-yellow'],
  ['blue', '--ds-ansi-blue'],
  ['magenta', '--ds-ansi-magenta'],
  ['cyan', '--ds-ansi-cyan'],
  ['white', '--ds-ansi-white'],
  ['brightBlack', '--ds-ansi-bright-black'],
  ['brightRed', '--ds-ansi-bright-red'],
  ['brightGreen', '--ds-ansi-bright-green'],
  ['brightYellow', '--ds-ansi-bright-yellow'],
  ['brightBlue', '--ds-ansi-bright-blue'],
  ['brightMagenta', '--ds-ansi-bright-magenta'],
  ['brightCyan', '--ds-ansi-bright-cyan'],
  ['brightWhite', '--ds-ansi-bright-white'],
];

export function xtermThemeFromCss(root?: Element): ITheme {
  const css = getComputedStyle(root ?? document.documentElement);
  const theme: Record<string, string> = {};
  for (const [key, varName] of THEME_VAR_MAP) {
    theme[key] = css.getPropertyValue(varName).trim();
  }
  return theme as ITheme;
}

/**
 * Re-apply `term.options.theme` whenever the app theme changes — both via the
 * settings-changed bridge event and via `data-theme` attribute mutations on
 * `<html>` (some surfaces flip the attribute without persisting settings).
 * Returns a disposer.
 */
export function watchThemeFor(
  term: { options: { theme?: Partial<ITheme> } },
  applyExtra?: () => void
): () => void {
  const apply = () => {
    term.options.theme = xtermThemeFromCss();
    applyExtra?.();
  };
  const handleSettings = () => {
    apply();
  };
  const unsubSettings = window.grove?.settings?.onChanged?.(handleSettings);

  let raf = 0;
  const observer = new MutationObserver(() => {
    // Let the style recalculation land before reading computed vars.
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    if (typeof requestAnimationFrame === 'function') {
      raf = requestAnimationFrame(apply);
    } else {
      apply();
    }
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  return () => {
    if (typeof unsubSettings === 'function') {
      (unsubSettings as () => void)();
    } else {
      window.grove?.settings?.offChanged?.(handleSettings);
    }
    observer.disconnect();
    if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(raf);
    }
  };
}
