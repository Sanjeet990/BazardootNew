import { useState, useEffect, useRef } from 'react';
import { MoreVertical } from 'lucide-react';

/**
 * Viewport-aware triple-dot row action dropdown menu.
 * Uses fixed positioning from the trigger button's bounding rect so it never
 * gets clipped by table overflow containers, headers, or card borders.
 */
export default function RowActionsMenu({ actions = [] }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, right: 0, openUp: false });
  const btnRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClose = () => setOpen(false);
    window.addEventListener('click', handleClose);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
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
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const estimatedHeight = actions.length * 36 + 12;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < estimatedHeight + 16 && rect.top > estimatedHeight + 16;
      setCoords({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        right: window.innerWidth - rect.right,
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
        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: coords.top,
            right: coords.right,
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
        </div>
      )}
    </div>
  );
}
