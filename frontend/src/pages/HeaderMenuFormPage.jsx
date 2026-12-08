import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Save,
  Eye,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Globe,
  MapPin,
  AlertCircle,
  Link2,
  ExternalLink,
  FileText,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

const BUILTIN_PAGE_OPTIONS = [
  { value: 'home', label: 'Home (#home)' },
  { value: 'categories', label: 'Categories (#categories)' },
  { value: 'about', label: 'About Us (#about)' },
  { value: 'contact', label: 'Contact Us (#contact)' },
  { value: 'privacy-policy', label: 'Privacy Policy (#privacy-policy)' },
  { value: 'return-policy', label: 'Return Policy (#return-policy)' },
  { value: 'refund-policy', label: 'Refund Policy (#refund-policy)' },
  { value: 'login', label: 'Sign In (#login)' },
];

function createDefaultMenuItem() {
  return {
    id: `hm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: '',
    type: 'internal',
    target: 'home',
    openInNewTab: false,
  };
}

export default function HeaderMenuFormPage({ menu, onBack, onSaved, onPreview }) {
  const isEditing = Boolean(menu?._id);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [jurisdictions, setJurisdictions] = useState(null);
  const [dynamicPages, setDynamicPages] = useState([]);

  const [title, setTitle] = useState(menu?.title || '');
  const [scope, setScope] = useState(menu?.scope || '');
  const [stateName, setStateName] = useState(menu?.state || '');
  const [districtName, setDistrictName] = useState(menu?.district || '');
  const [isActive, setIsActive] = useState(menu?.isActive ?? true);
  const [items, setItems] = useState([]);

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      try {
        const [jurRes, pagesRes] = await Promise.all([
          apiClient.get('/api/header-menus/my-jurisdictions'),
          apiClient.get('/api/pages', { params: { limit: 100, status: 'published' } }).catch(() => null),
        ]);
        if (!active) return;

        const jur = jurRes.data?.data || {};
        setJurisdictions(jur);
        setDynamicPages(Array.isArray(pagesRes?.data?.data) ? pagesRes.data.data : []);

        if (!isEditing) {
          const defaultScope = jur.allowedScopes?.[0] || 'global';
          setScope(defaultScope);
          if (defaultScope === 'state' && jur.assignedStates?.length > 0) {
            setStateName(jur.assignedStates[0]);
          } else if (defaultScope === 'district' && jur.assignedDistricts?.length > 0) {
            setStateName(jur.assignedDistricts[0].state);
            setDistrictName(jur.assignedDistricts[0].district);
          }
          setItems([createDefaultMenuItem()]);
        } else {
          const detailRes = await apiClient.get(`/api/header-menus/${menu._id}`);
          if (!active) return;
          const doc = detailRes.data?.data;
          if (doc) {
            setTitle(doc.title || '');
            setScope(doc.scope || 'global');
            setStateName(doc.state || '');
            setDistrictName(doc.district || '');
            setIsActive(doc.isActive ?? true);
            setItems(Array.isArray(doc.draftItems) ? doc.draftItems : []);
          }
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load header menu editor.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [isEditing, menu?._id]);

  const handleScopeChange = (nextScope) => {
    setScope(nextScope);
    if (nextScope === 'global') {
      setStateName('');
      setDistrictName('');
    } else if (nextScope === 'state') {
      setDistrictName('');
      if (jurisdictions?.assignedStates?.length > 0) {
        setStateName(jurisdictions.assignedStates[0]);
      }
    } else if (nextScope === 'district') {
      if (jurisdictions?.assignedDistricts?.length > 0) {
        setStateName(jurisdictions.assignedDistricts[0].state);
        setDistrictName(jurisdictions.assignedDistricts[0].district);
      }
    }
  };

  const addItem = () => {
    setItems((prev) => [...prev, createDefaultMenuItem()]);
  };

  const removeItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveItem = (idx, dir) => {
    setItems((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const updateItem = (idx, patch) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleSave = async (previewAfter = false) => {
    if (!title.trim()) {
      toast.error('Please enter a header menu title.');
      return;
    }
    if (scope === 'state' && !stateName.trim()) {
      toast.error('Please select a state.');
      return;
    }
    if (scope === 'district' && (!stateName.trim() || !districtName.trim())) {
      toast.error('Please select both state and district.');
      return;
    }

    const cleanedItems = items
      .map((it) => ({
        ...it,
        label: String(it.label || '').trim(),
        target: String(it.target || '').trim(),
      }))
      .filter((it) => it.label && it.target);

    if (cleanedItems.length === 0) {
      toast.error('Please add at least one menu link with label and destination.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        scope,
        state: scope === 'global' ? '' : stateName.trim(),
        district: scope === 'district' ? districtName.trim() : '',
        isActive,
        draftItems: cleanedItems,
      };

      const res = isEditing
        ? await apiClient.put(`/api/header-menus/${menu._id}`, payload)
        : await apiClient.post('/api/header-menus', payload);

      const savedDoc = res.data?.data;
      toast.success(res.data?.message || 'Header menu saved successfully.');

      if (previewAfter && savedDoc?._id && onPreview) {
        onPreview(savedDoc._id);
      } else {
        onSaved?.(savedDoc);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save header menu.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 flex items-center justify-center">
        <RefreshCw className="w-6 h-6 text-sky-500 animate-spin" />
      </div>
    );
  }

  const allowedScopes = jurisdictions?.allowedScopes || [];
  const allStatesList = jurisdictions?.states || [];
  const selectedStateObj = allStatesList.find((s) => s.name === stateName);
  const availableDistrictsForAdmin = selectedStateObj?.districts || [];

  const noRegionalJurisdiction =
    (jurisdictions?.activeRole === 'spm' && (!jurisdictions?.assignedStates || jurisdictions.assignedStates.length === 0)) ||
    (jurisdictions?.activeRole === 'dpm' && (!jurisdictions?.assignedDistricts || jurisdictions.assignedDistricts.length === 0));

  const dynamicPageOptions = dynamicPages.map((p) => ({
    value: `page/${p.slug}`,
    label: `${p.title} (#page/${p.slug})`,
  }));

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {isEditing ? 'Edit Header Menu' : 'Create Header Menu'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {jurisdictions?.canCreateGlobal
                ? 'Changes are published immediately to the storefront top bar.'
                : 'Changes require approval from Admin, Super Admin, or Customer Support Manager.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isEditing && onPreview && (
            <button
              type="button"
              onClick={() => onPreview(menu._id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <Eye className="w-4 h-4" />
              <span>Preview</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving || noRegionalJurisdiction}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Header Menu'}</span>
          </button>
        </div>
      </div>

      {noRegionalJurisdiction && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex items-center gap-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="w-5 h-5 shrink-0 text-amber-600" />
          <span>
            No {jurisdictions?.activeRole === 'spm' ? 'states' : 'districts'} are currently assigned to your account.
          </span>
        </div>
      )}

      {/* Details & Targeting */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4 shadow-xs">
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
          Menu Details & Targeting
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Menu Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Ranchi Top Navigation"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Target Scope *
            </label>
            <div className="flex flex-wrap gap-2">
              {allowedScopes.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => handleScopeChange(sc)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    scope === sc
                      ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {sc === 'global' ? <Globe className="w-3.5 h-3.5" /> : <MapPin className="w-3.5 h-3.5" />}
                  <span className="capitalize">{sc}</span>
                </button>
              ))}
            </div>
          </div>

          {(scope === 'state' || scope === 'district') && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                State *
              </label>
              {jurisdictions?.canCreateGlobal ? (
                <select
                  value={stateName}
                  onChange={(e) => {
                    setStateName(e.target.value);
                    setDistrictName('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="">Select State</option>
                  {allStatesList.map((s) => (
                    <option key={s._id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : jurisdictions?.activeRole === 'spm' ? (
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                >
                  {(jurisdictions.assignedStates || []).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={stateName}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-400"
                />
              )}
            </div>
          )}

          {scope === 'district' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                District *
              </label>
              {jurisdictions?.canCreateGlobal ? (
                <select
                  value={districtName}
                  onChange={(e) => setDistrictName(e.target.value)}
                  disabled={!stateName}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500 disabled:opacity-50"
                >
                  <option value="">Select District</option>
                  {availableDistrictsForAdmin.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={`${stateName}::${districtName}`}
                  onChange={(e) => {
                    const [st, dist] = e.target.value.split('::');
                    setStateName(st || '');
                    setDistrictName(dist || '');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                >
                  {(jurisdictions?.assignedDistricts || []).map((item) => (
                    <option key={`${item.state}::${item.district}`} value={`${item.state}::${item.district}`}>
                      {item.district} ({item.state})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Active Status</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              When inactive, this header menu will not be served in the top bar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsActive((v) => !v)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              isActive ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isActive ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Horizontal Menu Items Builder */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
              Horizontal Menu Links ({items.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select an existing page or enter a custom link URL, and reorder links as they appear left-to-right.
            </p>
          </div>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Link</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
            No menu links yet. Click &quot;Add Link&quot; to add your first navigation item.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    <span className="w-6 h-6 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span>Menu Item</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                      title="Move Left / Up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === items.length - 1}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                      title="Move Right / Down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Remove Link"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Link Label */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Link Label *
                    </label>
                    <input
                      type="text"
                      value={item.label || ''}
                      onChange={(e) => updateItem(idx, { label: e.target.value })}
                      placeholder="e.g., Categories"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  {/* Link Source Type */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Link Source
                    </label>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(idx, {
                            type: 'internal',
                            target:
                              item.type === 'custom' || !item.target || item.target.startsWith('http')
                                ? 'home'
                                : item.target,
                          })
                        }
                        className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold border ${
                          item.type !== 'custom'
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Existing Page</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(idx, {
                            type: 'custom',
                            target: item.type === 'custom' ? item.target : 'https://',
                          })
                        }
                        className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold border ${
                          item.type === 'custom'
                            ? 'bg-sky-600 border-sky-600 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Custom Link</span>
                      </button>
                    </div>
                  </div>

                  {/* Link Href / Page Selector */}
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      {item.type === 'custom' ? 'Link Href (URL or #route) *' : 'Select Page *'}
                    </label>
                    {item.type === 'custom' ? (
                      <input
                        type="text"
                        value={item.target || ''}
                        onChange={(e) => updateItem(idx, { target: e.target.value })}
                        placeholder="https://... or #categories"
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      />
                    ) : (
                      <select
                        value={item.target || 'home'}
                        onChange={(e) => {
                          const val = e.target.value;
                          const nextType = val.startsWith('page/') ? 'page' : 'internal';
                          updateItem(idx, { target: val, type: nextType });
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                      >
                        <optgroup label="Storefront Pages">
                          {BUILTIN_PAGE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                        {dynamicPageOptions.length > 0 && (
                          <optgroup label="Custom Pages">
                            {dynamicPageOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    )}
                  </div>
                </div>

                {/* Open in new tab checkbox */}
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={Boolean(item.openInNewTab)}
                    onChange={(e) => updateItem(idx, { openInNewTab: e.target.checked })}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>Open in new tab</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </label>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
