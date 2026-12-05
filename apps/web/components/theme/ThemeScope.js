import { normalizeTheme, themeVars } from '@/lib/theme';

/**
 * Shows its children in a quiz's or deck's theme. With no theme it adds nothing, so the
 * screen looks exactly as it did before themes existed. The colours themselves are in
 * globals.css ("Quiz and deck themes").
 * @param {object} p
 * @param {object | null | undefined} p.theme  as saved; checked here
 * @param {string} [p.className]
 * @param {import('react').ReactNode} p.children
 */
export default function ThemeScope({ theme, className = '', children, ...rest }) {
  const t = normalizeTheme(theme);
  if (!t) {
    return (
      <div className={className} {...rest}>
        {children}
      </div>
    );
  }
  return (
    <div className={`cl-themed ${className}`} style={themeVars(t)} data-theme={t.preset} {...rest}>
      {children}
    </div>
  );
}
