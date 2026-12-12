import { useState } from 'react';
import { 
  ShieldCheck, 
  ShoppingBag, 
  Store, 
  Building2, 
  MapPin, 
  Truck, 
  Headphones, 
  Wallet, 
  TrendingUp, 
  Users, 
  CheckCircle2, 
  ArrowRight,
  Sparkles
} from 'lucide-react';

// Role metadata dictionary with icons and descriptions
export const ROLE_CONFIG = {
  super_admin: {
    label: 'Super Admin',
    desc: 'Complete system oversight, multi-tier governance and platform settings',
    icon: ShieldCheck,
    color: 'from-purple-600 to-indigo-600',
    badge: 'Level 100',
  },
  admin: {
    label: 'Platform Admin',
    desc: 'Platform management, compliance and department supervision',
    icon: Building2,
    color: 'from-indigo-600 to-blue-600',
    badge: 'Level 90',
  },
  spm: {
    label: 'State Project Manager',
    desc: 'Statewide project oversight, DPM coordination and state revenue',
    icon: MapPin,
    color: 'from-blue-600 to-cyan-600',
    badge: 'Level 80',
  },
  dpm: {
    label: 'District Project Manager',
    desc: 'District operations, merchant onboarding and franchise management',
    icon: Building2,
    color: 'from-cyan-600 to-teal-600',
    badge: 'Level 70',
  },
  franchise: {
    label: 'Zone Franchise',
    desc: 'Local franchise hub, merchant coordination and local delivery hub',
    icon: Store,
    color: 'from-teal-600 to-emerald-600',
    badge: 'Level 60',
  },
  seller: {
    label: 'Store Seller / Merchant',
    desc: 'Product catalog, local store inventory and order fulfillment',
    icon: Store,
    color: 'from-emerald-600 to-green-600',
    badge: 'Level 50',
  },
  sales_manager: {
    label: 'Sales Manager',
    desc: 'Merchant growth, sales targets and field executive supervision',
    icon: TrendingUp,
    color: 'from-amber-600 to-orange-600',
    badge: 'Level 65',
  },
  billing_manager: {
    label: 'Billing & Finance Manager',
    desc: 'Commissions, financial settlements, vendor payouts and invoices',
    icon: Wallet,
    color: 'from-rose-600 to-pink-600',
    badge: 'Level 65',
  },
  customer_support_manager: {
    label: 'Support Manager',
    desc: 'Customer escalations, resolution SLAs and agent management',
    icon: Headphones,
    color: 'from-sky-600 to-blue-600',
    badge: 'Level 65',
  },
  customer_support_agent: {
    label: 'Support Agent',
    desc: 'Ticket triage, customer replies and escalation to support managers',
    icon: Headphones,
    color: 'from-cyan-600 to-sky-600',
    badge: 'Level 45',
  },
  warehouse_manager: {
    label: 'Warehouse Manager',
    desc: 'Inventory intake, dispatch management and stock reconciliation',
    icon: Truck,
    color: 'from-violet-600 to-purple-600',
    badge: 'Level 60',
  },
  delivery_partner: {
    label: 'Delivery Partner',
    desc: 'Assigned orders, route fulfillment and customer handover',
    icon: Truck,
    color: 'from-orange-600 to-amber-600',
    badge: 'Level 30',
  },
  customer: {
    label: 'Customer (Retail Store)',
    desc: 'Browse product catalogs, manage cart, track orders and retail shopping',
    icon: ShoppingBag,
    color: 'from-sky-600 to-indigo-600',
    badge: 'Retail',
  },
};

export default function RoleSelectorModal({ isOpen, roles = [], currentRole, onSelectRole, onClose }) {
  const [selectedRole, setSelectedRole] = useState(() => {
    if (currentRole && roles.includes(currentRole)) return currentRole;
    // Prefer non-customer role first if available
    return roles.find((r) => r !== 'customer') || roles[0] || 'customer';
  });

  if (!isOpen || !roles || roles.length === 0) return null;

  const handleConfirm = () => {
    if (selectedRole) {
      onSelectRole(selectedRole);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden transition-all duration-200 flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-selector-title"
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center shadow-md shadow-sky-500/20 text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 id="role-selector-title" className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Select Portal & Role
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You have multiple assigned privileges. Choose which portal to enter:
              </p>
            </div>
          </div>
        </div>

        {/* Roles List */}
        <div className="p-6 space-y-3 overflow-y-auto flex-1">
          {roles.map((role) => {
            const config = ROLE_CONFIG[role] || {
              label: role.replace('_', ' ').toUpperCase(),
              desc: 'Assigned platform role',
              icon: ShieldCheck,
              color: 'from-slate-600 to-slate-800',
              badge: 'Role',
            };
            const Icon = config.icon;
            const isSelected = selectedRole === role;

            return (
              <div
                key={role}
                onClick={() => setSelectedRole(role)}
                className={`flex items-start space-x-3.5 p-4 rounded-2xl border cursor-pointer transition-all ${
                  isSelected
                    ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40 shadow-sm ring-2 ring-sky-500/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/60'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl bg-gradient-to-tr ${config.color} text-white flex items-center justify-center shadow-sm shrink-0 mt-0.5`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-slate-900 dark:text-white">
                      {config.label}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                      {config.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {config.desc}
                  </p>
                </div>

                <div className="shrink-0 self-center pl-1">
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          {onClose && (
            <button
              onClick={onClose}
              type="button"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
          )}

          <button
            onClick={handleConfirm}
            type="button"
            className="flex-1 inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 active:scale-[0.99]"
          >
            <span>Enter as {ROLE_CONFIG[selectedRole]?.label || selectedRole}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
