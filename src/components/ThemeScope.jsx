import { createContext, useContext, useEffect, useMemo } from 'react';
import { UNITY_THEME, buildThemeVars, googleFontsHref } from '../lib/theme';
import { ensureFontLink } from '../lib/fontLoader';
import { PATTERNS } from '../lib/patterns';

// Carries the merged theme OBJECT for non-CSS consumers (headerCopy
// strings, the theme editor). Everything visual flows through the CSS
// custom properties set on the scope div — scoped, not :root, so the
// admin (outside any ThemeScope) keeps the neutral token fallbacks and
// the theme editor can preview a draft theme inside its own scope.
const ThemeContext = createContext(UNITY_THEME);

export function useTheme() {
  return useContext(ThemeContext);
}

/** `theme` must be fully merged (see resolveSiteTheme / mergeTheme). */
export default function ThemeScope({ theme, style, children }) {
  const vars = useMemo(() => {
    const v = buildThemeVars(theme);
    const pattern = PATTERNS[theme.colors.bgPattern] || PATTERNS.solid;
    const p = pattern(theme.colors.surfaceBorder);
    v['--bg-pattern-image'] = p.backgroundImage;
    v['--bg-pattern-size'] = p.backgroundSize;
    return v;
  }, [theme]);

  useEffect(() => {
    ensureFontLink(googleFontsHref(theme.fonts));
  }, [theme.fonts]);

  return (
    <ThemeContext.Provider value={theme}>
      <div style={{ ...vars, ...style }}>{children}</div>
    </ThemeContext.Provider>
  );
}
