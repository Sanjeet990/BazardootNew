import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../atoms/themeAtom';

export default function ThemeToggleFAB() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      className="fixed bottom-20 md:bottom-6 right-3.5 md:right-6 z-40 p-2.5 md:p-3.5 rounded-full shadow-lg md:shadow-xl 
                 bg-slate-900/90 text-amber-300 dark:bg-white/95 dark:text-slate-900
                 hover:scale-110 active:scale-95 transition-all duration-200 
                 border border-slate-700/50 dark:border-slate-200/50 
                 backdrop-blur-md flex items-center justify-center group"
    >
      {theme === 'dark' ? (
        <Sun className="w-4 h-4 md:w-5 md:h-5 transition-transform duration-300 group-hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 md:w-5 md:h-5 transition-transform duration-300 group-hover:-rotate-12" />
      )}
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}
