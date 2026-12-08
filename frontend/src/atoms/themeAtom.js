import { useEffect } from 'react';
import { atom, useAtomState } from '@zedux/react';

const getInitialTheme = () => {
  const savedTheme = localStorage.getItem('bd_theme');
  if (savedTheme) {
    return savedTheme;
  }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
};

// Zedux atomic state for theme
export const themeAtom = atom('theme', getInitialTheme());

export function useTheme() {
  const [theme, setThemeState] = useAtomState(themeAtom);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', theme === 'dark' ? '#0f172a' : '#ffffff');
    }
    localStorage.setItem('bd_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const setTheme = (newTheme) => {
    setThemeState(newTheme);
  };

  return { theme, toggleTheme, setTheme };
}

export default themeAtom;
