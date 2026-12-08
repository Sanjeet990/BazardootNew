import { useState, useEffect } from 'react';
import {
  X,
  ChevronRight,
  Grid,
  Loader2,
  Package,
  ShoppingBag,
  Apple,
  Beef,
  Fish,
  Carrot,
  Cookie,
  Candy,
  Coffee,
  Croissant,
  Pizza,
  Sandwich,
  Cake,
  IceCreamCone,
  CupSoda,
  Milk,
  Wheat,
  Citrus,
  Salad,
  Soup,
} from 'lucide-react';
import apiClient from '../utils/apiClient';

const CATEGORY_ICONS = {
  Package,
  ShoppingBag,
  Apple,
  Beef,
  Fish,
  Carrot,
  Cookie,
  Candy,
  Coffee,
  Croissant,
  Pizza,
  Sandwich,
  Cake,
  IceCreamCone,
  CupSoda,
  Milk,
  Wheat,
  Citrus,
  Salad,
  Soup,
};

/**
 * Left slide-over sidebar showing all root-level storefront categories.
 * Clicking a category opens its catalog view and closes the sidebar.
 */
export default function CategorySidebar({
  isOpen,
  onClose,
  onSelectCategory,
  activeCategoryId = '',
}) {
  const [rootCategories, setRootCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [visible, setVisible] = useState(false);

  // Manage mount/unmount with smooth enter/exit transitions
  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    } else {
      setVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || loaded) return;
    let active = true;
    setLoading(true);
    apiClient
      .get('/api/products/storefront/categories')
      .then((res) => {
        if (!active) return;
        const all = Array.isArray(res.data?.data) ? res.data.data : [];
        const roots = all.filter(
          (cat) => !Array.isArray(cat.parents) || cat.parents.length === 0
        );
        setRootCategories(roots);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setRootCategories([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, loaded]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-300 ease-out ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Left Sidebar Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Categories"
        className={`relative z-10 w-80 max-w-[85vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col safe-top safe-bottom transform transition-transform duration-300 ease-out ${
          visible ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center shrink-0">
              <Grid className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Browse Categories
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Top-level departments
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close categories sidebar"
            className="w-10 h-10 -mr-1.5 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category List */}
        <div className="flex-1 overflow-y-auto py-2 px-2.5 space-y-1">
          <button
            type="button"
            onClick={() => onSelectCategory?.('')}
            className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between text-left transition-colors ${
              !activeCategoryId
                ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                <Grid className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              </div>
              <span className="text-sm truncate">All Categories</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <div className="my-2 border-t border-slate-100 dark:border-slate-800" />

          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-sky-500" />
              <span className="text-xs">Loading categories...</span>
            </div>
          ) : rootCategories.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No categories available right now.
            </div>
          ) : (
            rootCategories.map((cat) => {
              const IconComp = CATEGORY_ICONS[cat.icon] || Package;
              const isActive = activeCategoryId === cat._id;
              return (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => onSelectCategory?.(cat._id)}
                  className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between text-left transition-colors group ${
                    isActive
                      ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-sky-100 dark:bg-sky-900/60 text-sky-600 dark:text-sky-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 group-hover:bg-sky-50 dark:group-hover:bg-slate-700'
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                    </div>
                    <span className="text-sm truncate">{cat.name}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
