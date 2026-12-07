import { useState, useEffect, useMemo } from 'react';
import {
  X,
  MapPin,
  Compass,
  Search,
  Check,
  Building2,
  Globe2,
  AlertCircle,
  Store,
  Hash,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

/**
 * Modal to Manage States / Union Territories Jurisdiction for SPM (State Project Manager)
 */
export function ManageStatesModal({ isOpen, user, onClose, onSuccess }) {
  const [statesList, setStatesList] = useState([]);
  const [selectedStates, setSelectedStates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // all, state, union_territory

  useEffect(() => {
    if (!isOpen || !user) return;

    // Initialize with current user's assigned states
    setSelectedStates(Array.isArray(user.assignedStates) ? [...user.assignedStates] : []);

    async function fetchStates() {
      setLoading(true);
      try {
        const res = await apiClient.get('/api/states');
        setStatesList(res.data?.data?.states || []);
      } catch (err) {
        toast.error('Failed to load States of India');
      } finally {
        setLoading(false);
      }
    }

    fetchStates();
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const toggleState = (stateName) => {
    setSelectedStates((prev) =>
      prev.includes(stateName)
        ? prev.filter((s) => s !== stateName)
        : [...prev, stateName]
    );
  };

  const handleSelectAll = () => {
    const names = filteredStates.map((s) => s.name);
    setSelectedStates((prev) => [...new Set([...prev, ...names])]);
  };

  const handleClearAll = () => {
    setSelectedStates([]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.put(`/api/users/${user._id}/states`, {
        states: selectedStates,
      });
      toast.success(`Updated states jurisdiction for ${user.name}`);
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update assigned states');
    } finally {
      setSaving(false);
    }
  };

  const filteredStates = statesList.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.code.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === 'all' || s.type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-sm">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Manage States Jurisdiction (SPM)
              </h3>
              <p className="text-[11px] text-slate-400">
                Assign state/UT governance territories to <span className="font-semibold text-slate-700 dark:text-slate-200">{user.name}</span>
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

        {/* Toolbar: Search, Type Filter & Quick Selection */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1 shrink-0">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search states, UTs or code..."
              className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center space-x-1.5 shrink-0 text-xs">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
            >
              <option value="all">All Territories (36)</option>
              <option value="state">States (28)</option>
              <option value="union_territory">UTs (8)</option>
            </select>
            <button
              type="button"
              onClick={handleSelectAll}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-[11px] font-semibold"
            >
              Select All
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

        {/* Selected Counter & Chips preview */}
        <div className="flex items-center justify-between text-xs py-1 shrink-0">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Assigned Territories:
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
              {selectedStates.length} Selected
            </span>
          </div>
        </div>

        {/* States Grid */}
        <div className="flex-1 min-h-0 max-h-[350px] overflow-y-auto pr-1">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading Indian States & UTs...</div>
          ) : filteredStates.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredStates.map((st) => {
                const isSelected = selectedStates.includes(st.name);

                return (
                  <div
                    key={st.code}
                    onClick={() => toggleState(st.name)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {st.name}
                        </p>
                        <p className="text-[10px] text-slate-400 flex items-center space-x-1.5">
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{st.code}</span>
                          <span>•</span>
                          <span>{st.districts?.length || 0} districts</span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 ml-2 ${
                        st.type === 'union_territory'
                          ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {st.type === 'union_territory' ? 'UT' : 'State'}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              No states or UTs found matching &quot;{search}&quot;
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <span className="text-[11px] text-slate-400">
            SPM oversees all regional operations and DPMs within assigned states.
          </span>
          <div className="flex items-center justify-end space-x-2 shrink-0">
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
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Assigned States'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

/**
 * Modal to Manage Districts Jurisdiction for DPM (District Project Manager)
 */
export function ManageDistrictsModal({ isOpen, user, onClose, onSuccess }) {
  const [statesList, setStatesList] = useState([]);
  const [selectedDistricts, setSelectedDistricts] = useState([]); // [{ state: 'Bihar', district: 'Patna' }]
  const [selectedStateCode, setSelectedStateCode] = useState('BR'); // Default Bihar or first state
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [districtSearch, setDistrictSearch] = useState('');

  useEffect(() => {
    if (!isOpen || !user) return;

    // Initialize with current user's assigned districts
    const existing = (user.assignedDistricts || []).map((d) => ({
      state: d.state,
      district: d.district,
    }));
    setSelectedDistricts(existing);

    async function fetchStates() {
      setLoading(true);
      try {
        const res = await apiClient.get('/api/states');
        const list = res.data?.data?.states || [];
        setStatesList(list);
        if (list.length > 0) {
          // If user already has a district, switch to that state by default
          if (existing.length > 0) {
            const firstState = list.find((s) => s.name === existing[0].state);
            if (firstState) setSelectedStateCode(firstState.code);
          } else {
            setSelectedStateCode(list[0].code);
          }
        }
      } catch (err) {
        toast.error('Failed to load States and Districts of India');
      } finally {
        setLoading(false);
      }
    }

    fetchStates();
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const activeState = statesList.find((s) => s.code === selectedStateCode) || statesList[0];

  const isDistrictSelected = (stateName, districtName) => {
    return selectedDistricts.some(
      (d) => d.state === stateName && d.district === districtName
    );
  };

  const toggleDistrict = (stateName, districtName) => {
    setSelectedDistricts((prev) => {
      const exists = prev.some(
        (d) => d.state === stateName && d.district === districtName
      );
      if (exists) {
        return prev.filter(
          (d) => !(d.state === stateName && d.district === districtName)
        );
      }
      return [...prev, { state: stateName, district: districtName }];
    });
  };

  const handleSelectAllInState = () => {
    if (!activeState) return;
    const toAdd = (activeState.districts || []).map((d) => ({
      state: activeState.name,
      district: d,
    }));

    setSelectedDistricts((prev) => {
      const remaining = prev.filter((d) => d.state !== activeState.name);
      return [...remaining, ...toAdd];
    });
  };

  const handleClearInState = () => {
    if (!activeState) return;
    setSelectedDistricts((prev) => prev.filter((d) => d.state !== activeState.name));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.put(`/api/users/${user._id}/districts`, {
        districts: selectedDistricts,
      });
      toast.success(`Updated districts jurisdiction for ${user.name}`);
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update assigned districts');
    } finally {
      setSaving(false);
    }
  };

  const filteredDistricts = (activeState?.districts || []).filter((d) =>
    d.toLowerCase().includes(districtSearch.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-sm">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Manage Districts Jurisdiction (DPM)
              </h3>
              <p className="text-[11px] text-slate-400">
                Assign district governance jurisdiction to <span className="font-semibold text-slate-700 dark:text-slate-200">{user.name}</span>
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

        {/* Selected Districts Pills Counter */}
        <div className="flex items-center justify-between text-xs py-1 shrink-0">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Assigned Districts:
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
              {selectedDistricts.length} Selected
            </span>
          </div>

          {selectedDistricts.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedDistricts([])}
              className="text-[11px] text-rose-500 hover:underline font-semibold"
            >
              Clear All Districts
            </button>
          )}
        </div>

        {/* 2-Column Picker: Left State Selector / Right Districts in State */}
        <div className="grid grid-cols-1 grid-rows-[minmax(0,2fr)_minmax(0,3fr)] md:grid-cols-12 md:grid-rows-[minmax(0,1fr)] gap-3 h-[480px] md:h-[400px] shrink min-h-0">
          
          {/* Left: States list (4 cols) */}
          <div className="md:col-span-4 h-full min-h-0 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 flex flex-col overflow-hidden bg-slate-50/50 dark:bg-slate-950/40">
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1 shrink-0">
              Select State / UT
            </h4>
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-1">
              {statesList.map((st) => {
                const countInState = selectedDistricts.filter((d) => d.state === st.name).length;
                const isActive = st.code === selectedStateCode;

                return (
                  <button
                    key={st.code}
                    type="button"
                    onClick={() => {
                      setSelectedStateCode(st.code);
                      setDistrictSearch('');
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-all text-left ${
                      isActive
                        ? 'bg-amber-500 text-white shadow-sm font-bold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{st.name}</span>
                    {countInState > 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {countInState}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Districts in Active State (8 cols) */}
          <div className="md:col-span-8 h-full min-h-0 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-col bg-white dark:bg-slate-900 overflow-hidden">
            
            {/* Active State Header & District Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                  <span>{activeState?.name}</span>
                  <span className="font-mono text-[10px] text-amber-500 font-bold">({activeState?.code})</span>
                </h4>
                <p className="text-[10px] text-slate-400">
                  {activeState?.districts?.length || 0} total districts in this state
                </p>
              </div>

              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={handleSelectAllInState}
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleClearInState}
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                >
                  Clear State
                </button>
              </div>
            </div>

            {/* Filter input */}
            <div className="relative my-2 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={districtSearch}
                onChange={(e) => setDistrictSearch(e.target.value)}
                placeholder={`Search districts in ${activeState?.name || ''}...`}
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Districts Grid */}
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
              {filteredDistricts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {filteredDistricts.map((distName) => {
                    const isSelected = isDistrictSelected(activeState.name, distName);

                    return (
                      <div
                        key={distName}
                        onClick={() => toggleDistrict(activeState.name, distName)}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 shadow-sm'
                            : 'bg-slate-50/40 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div
                            className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-amber-500 text-white'
                                : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {distName}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-400">
                  No districts matching &quot;{districtSearch}&quot;
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <span className="text-[11px] text-slate-400">
            DPM manages merchant onboarding and franchise operations in assigned districts.
          </span>
          <div className="flex items-center justify-end space-x-2 shrink-0">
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
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-md shadow-amber-500/20 active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Assigned Districts'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

/**
 * Modal to Manage Serviceable Areas for Seller
 * Supports: All India, States / UTs, Districts, and 6-digit Indian Pin Codes
 */
export function ManageSellerAreasModal({ isOpen, user, onClose, onSuccess }) {
  const [statesList, setStatesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [isAllIndia, setIsAllIndia] = useState(false);
  const [selectedStates, setSelectedStates] = useState([]);
  const [selectedDistricts, setSelectedDistricts] = useState([]);
  const [selectedPincodes, setSelectedPincodes] = useState([]);

  const [areaTab, setAreaTab] = useState('states'); // 'states' | 'districts' | 'pincodes'
  const [stateSearch, setStateSearch] = useState('');
  const [stateTypeFilter, setStateTypeFilter] = useState('all');
  const [selectedStateCode, setSelectedStateCode] = useState('BR');
  const [districtSearch, setDistrictSearch] = useState('');
  const [pincodeInput, setPincodeInput] = useState('');
  const [pincodeFilter, setPincodeFilter] = useState('');

  useEffect(() => {
    if (!isOpen || !user) return;

    const areas = user.sellerServiceAreas || {};
    setIsAllIndia(Boolean(areas.isAllIndia));
    setSelectedStates(Array.isArray(areas.states) ? [...areas.states] : []);
    const existingDistricts = (areas.districts || []).map((d) => ({
      state: d.state,
      district: d.district,
    }));
    setSelectedDistricts(existingDistricts);
    setSelectedPincodes(Array.isArray(areas.pincodes) ? [...areas.pincodes] : []);
    setPincodeInput('');
    setPincodeFilter('');
    setStateSearch('');
    setDistrictSearch('');

    // Auto-select the first populated tab if not All India
    if (!areas.isAllIndia) {
      if ((areas.states || []).length > 0) setAreaTab('states');
      else if (existingDistricts.length > 0) setAreaTab('districts');
      else if ((areas.pincodes || []).length > 0) setAreaTab('pincodes');
      else setAreaTab('states');
    }

    async function fetchStates() {
      setLoading(true);
      try {
        const res = await apiClient.get('/api/states');
        const list = res.data?.data?.states || [];
        setStatesList(list);
        if (list.length > 0) {
          if (existingDistricts.length > 0) {
            const firstState = list.find((s) => s.name === existingDistricts[0].state);
            if (firstState) setSelectedStateCode(firstState.code);
          } else {
            setSelectedStateCode(list[0].code);
          }
        }
      } catch (err) {
        toast.error('Failed to load States and Districts of India');
      } finally {
        setLoading(false);
      }
    }

    fetchStates();
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const activeState = statesList.find((s) => s.code === selectedStateCode) || statesList[0];

  const toggleState = (stateName) => {
    setSelectedStates((prev) =>
      prev.includes(stateName) ? prev.filter((s) => s !== stateName) : [...prev, stateName]
    );
  };

  const isDistrictSelected = (stateName, districtName) =>
    selectedDistricts.some((d) => d.state === stateName && d.district === districtName);

  const toggleDistrict = (stateName, districtName) => {
    setSelectedDistricts((prev) => {
      const exists = prev.some((d) => d.state === stateName && d.district === districtName);
      if (exists) {
        return prev.filter((d) => !(d.state === stateName && d.district === districtName));
      }
      return [...prev, { state: stateName, district: districtName }];
    });
  };

  const handleSelectAllDistrictsInState = () => {
    if (!activeState) return;
    const toAdd = (activeState.districts || []).map((d) => ({
      state: activeState.name,
      district: d,
    }));
    setSelectedDistricts((prev) => {
      const remaining = prev.filter((d) => d.state !== activeState.name);
      return [...remaining, ...toAdd];
    });
  };

  const handleClearDistrictsInState = () => {
    if (!activeState) return;
    setSelectedDistricts((prev) => prev.filter((d) => d.state !== activeState.name));
  };

  const handleAddPincodes = (e) => {
    e?.preventDefault();
    if (!pincodeInput.trim()) return;

    const tokens = pincodeInput
      .split(/[\s,;|]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const valid = [];
    const invalid = [];

    tokens.forEach((pin) => {
      if (/^[1-9][0-9]{5}$/.test(pin)) {
        valid.push(pin);
      } else {
        invalid.push(pin);
      }
    });

    if (valid.length > 0) {
      setSelectedPincodes((prev) => [...new Set([...prev, ...valid])]);
      setPincodeInput('');
    }

    if (invalid.length > 0) {
      toast.warning(
        `Ignored invalid PIN code(s): ${invalid.slice(0, 4).join(', ')} (must be 6 digits starting with 1-9)`
      );
    }
  };

  const handleRemovePincode = (pin) => {
    setSelectedPincodes((prev) => prev.filter((p) => p !== pin));
  };

  const handleClearAllGranular = () => {
    setSelectedStates([]);
    setSelectedDistricts([]);
    setSelectedPincodes([]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await apiClient.put(`/api/users/${user._id}/seller-areas`, {
        isAllIndia,
        states: isAllIndia ? [] : selectedStates,
        districts: isAllIndia ? [] : selectedDistricts,
        pincodes: isAllIndia ? [] : selectedPincodes,
      });
      toast.success(res.data?.message || `Updated serviceable areas for ${user.name}`);
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update seller serviceable areas');
    } finally {
      setSaving(false);
    }
  };

  const filteredStates = statesList.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(stateSearch.toLowerCase()) ||
      s.code.toLowerCase().includes(stateSearch.toLowerCase());
    const matchesType = stateTypeFilter === 'all' || s.type === stateTypeFilter;
    return matchesSearch && matchesType;
  });

  const filteredDistricts = (activeState?.districts || []).filter((d) =>
    d.toLowerCase().includes(districtSearch.toLowerCase())
  );

  const filteredPincodes = selectedPincodes.filter((p) =>
    p.includes(pincodeFilter.trim())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shadow-sm">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Manage Seller Serviceable Areas
              </h3>
              <p className="text-[11px] text-slate-400">
                Assign All India, States, Districts, or PIN codes for <span className="font-semibold text-slate-700 dark:text-slate-200">{user.name}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* All India Coverage Toggle Card */}
        <div
          onClick={() => setIsAllIndia((prev) => !prev)}
          className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-3 shrink-0 ${
            isAllIndia
              ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-800 shadow-sm'
              : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center space-x-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isAllIndia
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                All India Coverage
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Seller can serve all States, Union Territories, Districts, and PIN codes nationwide
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isAllIndia}
            onClick={(e) => {
              e.stopPropagation();
              setIsAllIndia((prev) => !prev);
            }}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              isAllIndia ? 'bg-sky-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${
                isAllIndia ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Summary & Area Mode Tabs */}
        {!isAllIndia && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAreaTab('states')}
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    areaTab === 'states'
                      ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>States</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
                    {selectedStates.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAreaTab('districts')}
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    areaTab === 'districts'
                      ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Districts</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                    {selectedDistricts.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAreaTab('pincodes')}
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    areaTab === 'pincodes'
                      ? 'bg-white dark:bg-slate-900 text-violet-600 dark:text-violet-400 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Hash className="w-3.5 h-3.5" />
                  <span>Pin Codes</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
                    {selectedPincodes.length}
                  </span>
                </button>
              </div>

              {(selectedStates.length > 0 || selectedDistricts.length > 0 || selectedPincodes.length > 0) && (
                <button
                  type="button"
                  onClick={handleClearAllGranular}
                  className="text-[11px] font-semibold text-rose-500 hover:underline"
                >
                  Clear All Areas
                </button>
              )}
            </div>

            {/* TAB 1: STATES */}
            {areaTab === 'states' && (
              <div className="flex flex-col gap-3 flex-1 min-h-0">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={stateSearch}
                      onChange={(e) => setStateSearch(e.target.value)}
                      placeholder="Search states, UTs or code..."
                      className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="flex items-center space-x-1.5 shrink-0 text-xs">
                    <select
                      value={stateTypeFilter}
                      onChange={(e) => setStateTypeFilter(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
                    >
                      <option value="all">All Territories</option>
                      <option value="state">States</option>
                      <option value="union_territory">UTs</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const names = filteredStates.map((s) => s.name);
                        setSelectedStates((prev) => [...new Set([...prev, ...names])]);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-[11px] font-semibold"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedStates([])}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-[11px] font-semibold"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 max-h-[340px] overflow-y-auto pr-1">
                  {loading ? (
                    <div className="py-12 text-center text-xs text-slate-400">Loading States & UTs...</div>
                  ) : filteredStates.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {filteredStates.map((st) => {
                        const isSelected = selectedStates.includes(st.name);
                        return (
                          <div
                            key={st.code}
                            onClick={() => toggleState(st.name)}
                            className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                              isSelected
                                ? 'bg-sky-50/70 dark:bg-sky-950/40 border-sky-300 dark:border-sky-800 shadow-sm'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center space-x-3 min-w-0">
                              <div
                                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? 'bg-sky-600 text-white'
                                    : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                                }`}
                              >
                                {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{st.name}</p>
                                <p className="text-[10px] text-slate-400">
                                  <span className="font-mono font-bold text-sky-600 dark:text-sky-400">{st.code}</span> • {st.districts?.length || 0} districts
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-12 text-center text-xs text-slate-400">
                      No states or UTs found matching &quot;{stateSearch}&quot;
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: DISTRICTS */}
            {areaTab === 'districts' && (
              <div className="grid grid-cols-1 grid-rows-[minmax(0,2fr)_minmax(0,3fr)] md:grid-cols-12 md:grid-rows-[minmax(0,1fr)] gap-3 h-[420px] md:h-[360px] shrink min-h-0">
                <div className="md:col-span-4 h-full min-h-0 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 flex flex-col overflow-hidden bg-slate-50/50 dark:bg-slate-950/40">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1 shrink-0">
                    Select State / UT
                  </h4>
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-1">
                    {statesList.map((st) => {
                      const countInState = selectedDistricts.filter((d) => d.state === st.name).length;
                      const isActive = st.code === selectedStateCode;
                      return (
                        <button
                          key={st.code}
                          type="button"
                          onClick={() => {
                            setSelectedStateCode(st.code);
                            setDistrictSearch('');
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-all text-left ${
                            isActive
                              ? 'bg-amber-500 text-white shadow-sm font-bold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate">{st.name}</span>
                          {countInState > 0 && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {countInState}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="md:col-span-8 h-full min-h-0 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-col bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                        <span>{activeState?.name}</span>
                        <span className="font-mono text-[10px] text-amber-500 font-bold">({activeState?.code})</span>
                      </h4>
                      <p className="text-[10px] text-slate-400">
                        {activeState?.districts?.length || 0} total districts
                      </p>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={handleSelectAllDistrictsInState}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={handleClearDistrictsInState}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                      >
                        Clear State
                      </button>
                    </div>
                  </div>

                  <div className="relative my-2 shrink-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={districtSearch}
                      onChange={(e) => setDistrictSearch(e.target.value)}
                      placeholder={`Search districts in ${activeState?.name || ''}...`}
                      className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                    {filteredDistricts.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {filteredDistricts.map((distName) => {
                          const isSelected = isDistrictSelected(activeState.name, distName);
                          return (
                            <div
                              key={distName}
                              onClick={() => toggleDistrict(activeState.name, distName)}
                              className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                                isSelected
                                  ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 shadow-sm'
                                  : 'bg-slate-50/40 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center space-x-2.5 min-w-0">
                                <div
                                  className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? 'bg-amber-500 text-white'
                                      : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                  {distName}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-12 text-center text-xs text-slate-400">
                        No districts matching &quot;{districtSearch}&quot;
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PIN CODES */}
            {areaTab === 'pincodes' && (
              <div className="flex flex-col gap-3 flex-1 min-h-0">
                <form onSubmit={handleAddPincodes} className="flex flex-col sm:flex-row gap-2 shrink-0">
                  <div className="relative flex-1">
                    <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pincodeInput}
                      onChange={(e) => setPincodeInput(e.target.value)}
                      placeholder="Enter 6-digit PIN code(s), separated by comma or space (e.g. 800001, 110001)"
                      className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors shrink-0 shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add PIN(s)</span>
                  </button>
                </form>

                {selectedPincodes.length > 0 && (
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <div className="relative w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={pincodeFilter}
                        onChange={(e) => setPincodeFilter(e.target.value)}
                        placeholder="Filter added PINs..."
                        className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-violet-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPincodes([])}
                      className="inline-flex items-center space-x-1 text-[11px] font-semibold text-rose-500 hover:underline"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear PINs</span>
                    </button>
                  </div>
                )}

                <div className="flex-1 min-h-[180px] max-h-[300px] overflow-y-auto p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                  {filteredPincodes.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {filteredPincodes.map((pin) => (
                        <span
                          key={pin}
                          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/60 shadow-sm"
                        >
                          <span>{pin}</span>
                          <button
                            type="button"
                            onClick={() => handleRemovePincode(pin)}
                            aria-label={`Remove ${pin}`}
                            className="p-0.5 rounded-md hover:bg-violet-200/60 dark:hover:bg-violet-900/60 text-violet-500 hover:text-rose-500 transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center py-10 text-center text-xs text-slate-400">
                      <Hash className="w-6 h-6 text-slate-300 dark:text-slate-600 mb-1.5" />
                      <p>
                        {selectedPincodes.length > 0
                          ? `No added PIN codes matching "${pincodeFilter}"`
                          : 'No PIN codes added yet. Enter 6-digit Indian PIN codes above.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <span className="text-[11px] text-slate-400">
            {isAllIndia
              ? 'All India coverage active — seller serves every location.'
              : `Selected: ${selectedStates.length} State(s) • ${selectedDistricts.length} District(s) • ${selectedPincodes.length} PIN(s)`}
          </span>
          <div className="flex items-center justify-end space-x-2 shrink-0">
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
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Serviceable Areas'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
