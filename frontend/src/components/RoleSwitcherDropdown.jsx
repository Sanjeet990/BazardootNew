import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, Check, ShieldCheck } from 'lucide-react';
import { ROLE_CONFIG } from './RoleSelectorModal';

export default function RoleSwitcherDropdown({ user, activeRole, onSwitchRole, className = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!user || !user.roles || user.roles.length === 0) {
    return null;
  }

  const currentConfig = ROLE_CONFIG[activeRole] || {
    label: activeRole?.replace('_', ' ').toUpperCase() || 'Portal',
    icon: ShieldCheck,
    badge: 'Active',
  };
  const CurrentIcon = currentConfig.icon;

  const handleSelectRole = (role) => {
    setIsOpen(false);
    if (role !== activeRole) {
      onSwitchRole(role);
    }
  };

  return (
    <div ref={containerRef} className={`relative inline-block text-left ${className}`}>
      {/* Switcher Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        aria-label="Switch Role Portal"
        className="inline-flex items-center space-x-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-200/80 dark:border-slate-700 transition-all shadow-sm"
      >
        <CurrentIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
        <span className="hidden sm:inline max-w-[130px] truncate">Portal: {currentConfig.label}</span>
        <span className="sm:hidden">{currentConfig.label?.split(' ')[0]}</span>
        <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-100 text-left">
          <div className="px-3 py-1.5 text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800">
            Switch Active Portal
          </div>

          <div className="max-h-72 overflow-y-auto space-y-0.5 py-1">
            {user.roles.map((r) => {
              const cfg = ROLE_CONFIG[r] || {
                label: r.replace('_', ' ').toUpperCase(),
                icon: ShieldCheck,
                badge: 'Role',
              };
              const ItemIcon = cfg.icon;
              const isCurrent = r === activeRole;

              return (
                <button
                  key={r}
                  onClick={() => handleSelectRole(r)}
                  type="button"
                  className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 font-bold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 truncate">
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}>
                      <ItemIcon className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate">{cfg.label}</span>
                  </div>

                  <div className="flex items-center space-x-1.5 shrink-0 ml-2">
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md font-mono font-medium bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border border-slate-200/50 dark:border-slate-700/50">
                      {cfg.badge}
                    </span>
                    {isCurrent && <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
