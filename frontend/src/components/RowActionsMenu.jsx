import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

const MENU_WIDTH = 144;
const openMenuClosers = new Set();

/**
 * Viewport-aware triple-dot row action dropdown menu.
 *
 * The menu is rendered through a portal into document.body with fixed viewport
 * coordinates. This keeps it out of ancestor stacking/overflow contexts and
 * away from CSS properties such as `backdrop-filter` or `transform`, which
 * would otherwise turn a small wrapper into the containing block for a
 * `position: fixed` child and push the menu off-screen.
 */
export default function RowActionsMenu({ actions = [] }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, openUp: false });
  const btnRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClose = () => setOpen(false);
    openMenuClosers.add(handleClose);
    window.addEventListener('click', handleClose);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      openMenuClosers.delete(handleClose);
      window.removeEventListener('click', handleClose);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [open]);

  const handleToggle = (e) => {
    e.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    Array.from(openMenuClosers).forEach((closeMenu) => closeMenu());
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const estimatedHeight = actions.length * 36 + 12;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < estimatedHeight + 16 && rect.top > estimatedHeight + 16;
      const left = Math.max(
        8,
        Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)
      );
      setCoords({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        left,
        openUp,
      });
    }
    setOpen(true);
  };

  return (
    <div className="inline-block" onClick={(e) => e.stopPropagation()}>
      <button
        ref={btnRef}
        type="button"
        onClick={handleToggle}
        aria-label="Row actions"
        aria-expanded={open}
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open &&
        createPortal(
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              transform: coords.openUp ? 'translateY(-100%)' : 'none',
            }}
            className="z-[90] w-36 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1 text-left"
          >
            {actions.map((action, idx) => {
              const Icon = action.icon;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    action.onClick();
                  }}
                  className={`w-full px-3 py-2 text-xs font-medium flex items-center space-x-2 transition-colors ${
                    action.danger
                      ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {Icon && <Icon className={`w-3.5 h-3.5 ${action.iconClass || ''}`} />}
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
