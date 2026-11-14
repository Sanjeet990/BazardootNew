/**
 * Migrated to Zedux Atomic State Management (@zedux/react)
 * Context API has been completely replaced with Zedux atoms.
 */
export { themeAtom, useTheme } from '../atoms/themeAtom';

export function ThemeProvider({ children }) {
  return children;
}

export { useTheme as default } from '../atoms/themeAtom';
