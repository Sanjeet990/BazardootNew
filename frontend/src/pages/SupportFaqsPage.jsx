import { useState, useEffect, useCallback } from 'react';
import {
  HelpCircle,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';

/**
 * User Support -> FAQs Page
 * Displays ONLY enabled FAQs for the logged-in user's role(s),
 * aggregated across all roles if the user holds multiple roles.
 */
export default function SupportFaqsPage() {
  const [roles, setRoles] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState({});

  const fetchSupportFaqs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/roles/support/faqs', {
        params: { search, role: roleFilter },
      });
      const data = res.data?.data;
      const loadedFaqs = data?.faqs || [];
      setRoles(data?.roles || []);
      setFaqs(loadedFaqs);

      // Auto-expand first FAQ if none expanded yet
      if (loadedFaqs.length > 0) {
        setExpandedIds((prev) => {
          if (Object.keys(prev).length > 0) return prev;
          return { [loadedFaqs[0]._id]: true };
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load support FAQs');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Support FAQs',
      description: 'Frequently asked questions tailored to your assigned Bazardoot roles.',
      keywords: 'support, faqs, help, bazardoot',
    });
  }, []);

  useEffect(() => {
    fetchSupportFaqs();
  }, [fetchSupportFaqs]);

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalAcrossRoles = roles.reduce((sum, r) => sum + (r.count || 0), 0);
  const hasMultipleRoles = roles.length > 1;

  return (
    <div className="space-y-5 flex-1 flex flex-col">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Support Center — Frequently Asked Questions
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {hasMultipleRoles
                ? `Aggregated guidance across your ${roles.length} roles (${roles.map((r) => r.displayName).join(', ')})`
                : roles.length === 1
                ? `Help articles & answers for ${roles[0].displayName}`
                : 'Role-specific help articles & answers'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-3 py-1 rounded-xl text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
            {totalAcrossRoles} Available FAQ{totalAcrossRoles === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={fetchSupportFaqs}
            disabled={loading}
            title="Refresh FAQs"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Role Filter Pills (when user has multiple roles) + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {hasMultipleRoles ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                roleFilter === 'all'
                  ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All Roles ({totalAcrossRoles})
            </button>
            {roles.map((r) => (
              <button
                key={r.name}
                type="button"
                onClick={() => setRoleFilter(r.name)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  roleFilter === r.name
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {r.displayName} ({r.count})
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400">
            {roles[0] && (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-500" />
                <span>{roles[0].displayName}</span>
              </span>
            )}
          </div>
        )}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search FAQs..."
            className="w-full sm:w-64 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* FAQs Accordion List */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex-1 flex flex-col overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading support FAQs...</div>
        ) : faqs.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {faqs.map((faq) => {
              const isExpanded = Boolean(expandedIds[faq._id]);
              return (
                <div
                  key={`${faq.roleId}-${faq._id}`}
                  className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(faq._id)}
                    className="w-full p-5 text-left flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                          {faq.roleDisplayName}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {faq.question}
                      </h3>
                    </div>

                    <div className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0 mt-1">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-5 pb-5 pt-0 text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line border-t border-slate-100/70 dark:border-slate-800/50 bg-slate-50/40 dark:bg-slate-800/20">
                      <div className="pt-3">{faq.answer}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 px-6 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <HelpCircle className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {search || roleFilter !== 'all'
                ? 'No FAQs match your filter'
                : 'No FAQs available for your role(s) yet'}
            </p>
            <p className="text-[11px] text-slate-400 max-w-sm">
              Enabled FAQs published by administrators for your assigned role(s) will appear here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
