import { useState, useEffect } from 'react';
import { X, ShieldPlus, Edit, ShieldCheck, FileCheck, Check, Search, AlertCircle } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

/**
 * Modal to Add or Edit a User Role
 */
export function RoleFormModal({ isOpen, roleToEdit = null, onClose, onSuccess }) {
  if (!isOpen) return null;

  const isEditing = Boolean(roleToEdit);
  const [name, setName] = useState(roleToEdit?.name || '');
  const [displayName, setDisplayName] = useState(roleToEdit?.displayName || '');
  const [description, setDescription] = useState(roleToEdit?.description || '');
  const [level, setLevel] = useState(roleToEdit?.level || 10);
  const [department, setDepartment] = useState(roleToEdit?.department || 'sales');
  const [scope, setScope] = useState(roleToEdit?.scope || 'store');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!displayName.trim() || (!isEditing && !name.trim())) {
      toast.warning('Please fill in required fields');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        displayName: displayName.trim(),
        description: description.trim(),
        level: parseInt(level, 10),
        department,
        scope,
      };

      if (!isEditing) {
        payload.name = name.trim();
        await apiClient.post('/api/roles', payload);
        toast.success('Role created successfully');
      } else {
        await apiClient.put(`/api/roles/${roleToEdit._id}`, payload);
        toast.success('Role updated successfully');
      }

      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-sm">
              {isEditing ? <Edit className="w-4 h-4" /> : <ShieldPlus className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Edit Role' : 'Create New Role'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isEditing ? `Modifying role: ${roleToEdit.name}` : 'Add custom organizational role'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {!isEditing && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Role Key / Identifier *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value.toLowerCase().replace(/\s+/g, '_'))}
                placeholder="e.g. territory_head"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">Immutable lowercase code used in RBAC guards</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Display Name *
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Territory Head"
              className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Responsibilities and jurisdictional scope..."
              className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Hierarchy Level (1-100)
              </label>
              <input
                type="number"
                min="10"
                max="100"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500"
              >
                <option value="executive">Executive</option>
                <option value="regional_operations">Regional Ops</option>
                <option value="sales">Sales</option>
                <option value="billing">Billing & Finance</option>
                <option value="customer_support">Customer Support</option>
                <option value="logistics">Logistics</option>
                <option value="commercial">Commercial</option>
                <option value="customer">Customer</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={onClose}
              type="button"
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all shadow-md shadow-purple-600/20 active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? 'Saving...' : isEditing ? 'Update Role' : 'Create Role'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}

/**
 * Modal for Role Document Settings:
 * Configure required documents for a role with per-document Mandatory vs. Optional classification
 */
export function RoleDocumentSettingsModal({ isOpen, role, onClose, onSuccess }) {
  const [docTypes, setDocTypes] = useState([]);
  const [docConfigs, setDocConfigs] = useState({}); // { [docCode]: { selected: boolean, isMandatory: boolean } }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');

  // Fetch document types and sync with role's current requiredDocuments
  useEffect(() => {
    if (!isOpen || !role) return;

    // Initialize docConfigs from role's existing requiredDocuments
    const initialConfigs = {};
    if (Array.isArray(role.requiredDocuments)) {
      role.requiredDocuments.forEach((item) => {
        if (typeof item === 'string') {
          initialConfigs[item] = { selected: true, isMandatory: true };
        } else if (item && typeof item === 'object' && item.code) {
          initialConfigs[item.code] = {
            selected: true,
            isMandatory: item.isMandatory !== false,
          };
        }
      });
    }
    setDocConfigs(initialConfigs);

    async function fetchDocs() {
      setLoading(true);
      try {
        const res = await apiClient.get('/api/document-types', { params: { limit: 100 } });
        setDocTypes(res.data?.data?.documentTypes || []);
      } catch (err) {
        toast.error('Failed to load document types');
      } finally {
        setLoading(false);
      }
    }

    fetchDocs();
  }, [isOpen, role]);

  if (!isOpen || !role) return null;

  // Toggle selection
  const toggleDocSelected = (code) => {
    setDocConfigs((prev) => {
      const current = prev[code];
      const isNowSelected = !current?.selected;
      return {
        ...prev,
        [code]: {
          selected: isNowSelected,
          isMandatory: current?.isMandatory ?? true, // defaults to mandatory when selected
        },
      };
    });
  };

  // Set specific mandatory / optional status
  const setDocMandatory = (code, isMandatory) => {
    setDocConfigs((prev) => ({
      ...prev,
      [code]: {
        selected: true,
        isMandatory,
      },
    }));
  };

  // Quick Action: Select All as Mandatory
  const handleSelectAllMandatory = () => {
    const updated = {};
    docTypes.forEach((d) => {
      updated[d.code] = { selected: true, isMandatory: true };
    });
    setDocConfigs(updated);
  };

  // Quick Action: Select All as Optional
  const handleSelectAllOptional = () => {
    const updated = {};
    docTypes.forEach((d) => {
      updated[d.code] = { selected: true, isMandatory: false };
    });
    setDocConfigs(updated);
  };

  // Quick Action: Clear All
  const handleClearAll = () => {
    setDocConfigs({});
  };

  // Calculate totals
  const selectedEntries = Object.entries(docConfigs).filter(([_, cfg]) => cfg.selected);
  const mandatoryCount = selectedEntries.filter(([_, cfg]) => cfg.isMandatory).length;
  const optionalCount = selectedEntries.filter(([_, cfg]) => !cfg.isMandatory).length;

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = selectedEntries.map(([code, cfg]) => ({
        code,
        isMandatory: Boolean(cfg.isMandatory),
      }));

      await apiClient.put(`/api/roles/${role._id}/documents`, {
        requiredDocuments: payload,
      });

      toast.success(`Updated document settings for ${role.displayName}`);
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update document settings');
    } finally {
      setSaving(false);
    }
  };

  const filteredDocs = docTypes.filter(
    (d) =>
      d.name.toLowerCase().includes(filterQuery.toLowerCase()) ||
      d.code.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-sm">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Document Settings: {role.displayName}
              </h3>
              <p className="text-[11px] text-slate-400">
                Configure mandatory vs. optional documents required for onboarding into role ({role.name})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter & Quick Action Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search document types..."
              className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center space-x-1.5 shrink-0 text-xs">
            <button
              type="button"
              onClick={handleSelectAllMandatory}
              className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 text-[11px] font-semibold"
            >
              All Mandatory
            </button>
            <button
              type="button"
              onClick={handleSelectAllOptional}
              className="px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60 hover:bg-sky-100 text-[11px] font-semibold"
            >
              All Optional
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-[11px] font-semibold"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Stats summary bar */}
        <div className="flex items-center space-x-2 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Selected: <span className="font-bold text-indigo-600 dark:text-indigo-400">{selectedEntries.length}</span>
          </span>
          <span className="text-slate-300 dark:text-slate-700">•</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
            {mandatoryCount} Mandatory
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60">
            {optionalCount} Optional
          </span>
        </div>

        {/* Document Selection List */}
        <div className="max-h-[360px] overflow-y-auto space-y-2 pr-1">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading document types...</div>
          ) : filteredDocs.length > 0 ? (
            filteredDocs.map((doc) => {
              const cfg = docConfigs[doc.code];
              const isSelected = Boolean(cfg?.selected);
              const isMandatory = cfg?.isMandatory ?? true;

              return (
                <div
                  key={doc._id || doc.code}
                  className={`p-3 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-indigo-50/60 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/80 shadow-sm'
                      : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {/* Left: Checkbox + Doc details */}
                  <div
                    onClick={() => toggleDocSelected(doc.code)}
                    className="flex items-start space-x-3 cursor-pointer min-w-0 flex-1"
                  >
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                        <span className="truncate">{doc.name}</span>
                        <span className="font-mono text-[10px] text-slate-400 font-normal">({doc.code})</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate leading-snug">
                        {doc.description || 'Standard verification document'}
                      </p>
                    </div>
                  </div>

                  {/* Right: Mandatory vs Optional Selector (Active only when selected) */}
                  <div className="flex items-center space-x-2 shrink-0 sm:pl-3 sm:border-l border-slate-200 dark:border-slate-800">
                    {isSelected ? (
                      <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => setDocMandatory(doc.code, true)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                            isMandatory
                              ? 'bg-amber-500 text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          * Mandatory
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocMandatory(doc.code, false)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                            !isMandatory
                              ? 'bg-sky-500 text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          Optional
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleDocSelected(doc.code)}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline px-2 py-1"
                      >
                        + Require
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              No document types found matching &quot;{filterQuery}&quot;
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[11px] text-slate-400">
            Selected documents will be required during onboarding verification for this role.
          </span>
          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              type="button"
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Document Settings'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
