import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Save,
  Eye,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Type,
  Image as ImageIcon,
  Images,
  Columns3,
  LayoutGrid,
  Link2,
  Search,
  RefreshCw,
  Check,
  X,
  Globe,
  MapPin,
  AlertCircle,
  Store,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import MediaImagePicker from '../components/MediaImagePicker';
import { HOMEPAGE_BACKGROUNDS } from '../utils/homepageBackgrounds';
import DynamicHomepageBackground from '../components/homepageBackgrounds/DynamicHomepageBackground';

const WIDGET_TYPES = [
  { type: 'text', label: 'Text', icon: Type, desc: 'Styled text block with custom font, color & CSS' },
  { type: 'banner', label: 'Banner', icon: ImageIcon, desc: 'Single banner image from media gallery' },
  { type: 'slider', label: 'Slider', icon: Images, desc: 'Multi-image carousel with captions & links' },
  { type: 'horizontal_list', label: 'Horizontal List', icon: Columns3, desc: 'Horizontal strip of products or categories' },
  { type: 'vertical_list', label: 'Vertical List', icon: LayoutGrid, desc: 'Vertical grid of products or categories' },
  { type: 'sellers', label: 'Sellers', icon: Store, desc: 'Independent sellers scoped by location' },
  { type: 'hyperlink', label: 'Hyperlink', icon: Link2, desc: 'Clickable link with custom styling' },
];

function createDefaultWidget(type) {
  const id = `w_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  switch (type) {
    case 'text':
      return {
        id,
        type,
        config: {
          text: '',
          fontSize: '20px',
          fontColor: '#0f172a',
          cssClass: '',
          cssStyle: '',
        },
      };
    case 'banner':
      return {
        id,
        type,
        config: {
          mediaId: '',
          imageUrl: '',
          altText: '',
          linkUrl: '',
        },
      };
    case 'slider':
      return {
        id,
        type,
        config: {
          slides: [],
        },
      };
    case 'horizontal_list':
    case 'vertical_list':
      return {
        id,
        type,
        config: {
          title: '',
          entityType: 'product',
          itemIds: [],
          limit: 8,
        },
        resolvedItems: [],
      };
    case 'sellers':
      return {
        id,
        type,
        config: {
          title: '',
          itemIds: [],
          limit: 8,
        },
        resolvedItems: [],
      };
    case 'hyperlink':
    default:
      return {
        id,
        type: 'hyperlink',
        config: {
          text: '',
          url: '',
          openInNewTab: false,
          cssClass: '',
          cssStyle: '',
        },
      };
  }
}

function getMediaUrl(val) {
  if (!val) return '';
  if (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/')) return val;
  return `/api/media/${val}/file`;
}

/**
 * Search & multi-select picker for Products or Categories inside list widgets.
 */
function EntityItemSelector({ entityType, selectedIds = [], selectedItemsMap, onToggleItem, onMoveItem }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      if (entityType === 'category') {
        const res = await apiClient.get('/api/products/storefront/categories');
        const all = res.data?.data || [];
        const q = query.trim().toLowerCase();
        setResults(q ? all.filter((c) => c.name?.toLowerCase().includes(q)) : all);
      } else {
        const res = await apiClient.get('/api/products/storefront', {
          params: { page: 1, limit: 20, search: query.trim() },
        });
        setResults(res.data?.data || []);
      }
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [entityType, query]);

  useEffect(() => {
    const timer = setTimeout(fetchItems, 200);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  return (
    <div className="space-y-3">
      {/* Selected items */}
      {selectedIds.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Selected {entityType === 'category' ? 'Categories' : 'Products'} ({selectedIds.length})
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {selectedIds.map((id, idx) => {
              const item = selectedItemsMap.get(id);
              return (
                <div
                  key={id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 w-4 shrink-0">
                      {idx + 1}.
                    </span>
                    {item?.coverImage && (
                      <img
                        src={getMediaUrl(item.coverImage)}
                        alt={item.name}
                        className="w-7 h-7 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    )}
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {item?.name || id}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMoveItem(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveItem(idx, 1)}
                      disabled={idx === selectedIds.length - 1}
                      className="p-1 rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleItem(item || { _id: id })}
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      title="Remove"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search box */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${entityType === 'category' ? 'categories' : 'products'} to add...`}
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
        />
      </div>

      {/* Results list */}
      <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="p-4 flex items-center justify-center text-xs text-slate-400 gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Loading...</span>
          </div>
        ) : results.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400">No matching items found.</div>
        ) : (
          results.map((item) => {
            const isSelected = selectedIds.includes(item._id);
            return (
              <button
                key={item._id}
                type="button"
                onClick={() => onToggleItem(item)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'bg-sky-50/70 dark:bg-sky-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.coverImage ? (
                    <img
                      src={getMediaUrl(item.coverImage)}
                      alt={item.name}
                      className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {item.name}
                    </p>
                    {entityType === 'product' && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        ₹{item.sellingPrice ?? item.mrp ?? 0}
                      </p>
                    )}
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                    isSelected
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

/**
 * Search & multi-select picker for Independent Sellers, automatically scoped to homepage state/district.
 */
function SellerSelector({ scope, stateName, districtName, selectedIds = [], selectedItemsMap, onToggleItem, onMoveItem }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchSellers = useCallback(async () => {
    if ((scope === 'state' && !stateName) || (scope === 'district' && !districtName)) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.get('/api/homepages/sellers/search', {
        params: {
          search: query.trim(),
          scope: scope || 'global',
          state: stateName || '',
          district: districtName || '',
        },
      });
      setResults(res.data?.data || []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [query, scope, stateName, districtName]);

  useEffect(() => {
    const timer = setTimeout(fetchSellers, 200);
    return () => clearTimeout(timer);
  }, [fetchSellers]);

  const scopeNotice =
    scope === 'district'
      ? districtName
        ? `Showing independent sellers in ${districtName}${stateName ? `, ${stateName}` : ''}`
        : 'Select a target district above to search sellers in that district'
      : scope === 'state'
      ? stateName
        ? `Showing independent sellers in ${stateName}`
        : 'Select a target state above to search sellers in that state'
      : 'Showing independent sellers across all regions';

  return (
    <div className="space-y-3">
      <div className="px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
        <MapPin className="w-3.5 h-3.5 shrink-0" />
        <span>{scopeNotice}</span>
      </div>

      {/* Selected sellers */}
      {selectedIds.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Selected Sellers ({selectedIds.length})
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {selectedIds.map((id, idx) => {
              const seller = selectedItemsMap.get(id);
              const displayName = seller?.businessName || seller?.name || id;
              const locText = [seller?.city, seller?.district, seller?.state].filter(Boolean).join(', ');
              return (
                <div
                  key={id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 w-4 shrink-0">
                      {idx + 1}.
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                      <Store className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {displayName}
                      </p>
                      {locText && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{locText}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMoveItem(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveItem(idx, 1)}
                      disabled={idx === selectedIds.length - 1}
                      className="p-1 rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleItem(seller || { _id: id })}
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      title="Remove"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search box */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search independent sellers by name, store, or city..."
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
        />
      </div>

      {/* Results list */}
      <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="p-4 flex items-center justify-center text-xs text-slate-400 gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Searching sellers...</span>
          </div>
        ) : results.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400">
            No matching sellers found for this region.
          </div>
        ) : (
          results.map((seller) => {
            const isSelected = selectedIds.includes(seller._id);
            const locText = [seller.city, seller.district, seller.state].filter(Boolean).join(', ');
            return (
              <button
                key={seller._id}
                type="button"
                onClick={() => onToggleItem(seller)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'bg-sky-50/70 dark:bg-sky-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                    <Store className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {seller.businessName || seller.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {seller.name}{locText ? ` • ${locText}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                    isSelected
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function HomepageFormPage({ homepage, onBack, onSaved, onPreview }) {
  const isEditing = Boolean(homepage?._id);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [jurisdictions, setJurisdictions] = useState(null);

  const [title, setTitle] = useState(homepage?.title || '');
  const [scope, setScope] = useState(homepage?.scope || '');
  const [stateName, setStateName] = useState(homepage?.state || '');
  const [districtName, setDistrictName] = useState(homepage?.district || '');
  const [isActive, setIsActive] = useState(homepage?.isActive ?? true);
  const [dynamicBackground, setDynamicBackground] = useState(homepage?.dynamicBackground || '');
  const [widgets, setWidgets] = useState([]);
  const [itemsCache, setItemsCache] = useState(() => new Map());

  // Slider slide adding state: { [widgetId]: boolean }
  const [addingSlideFor, setAddingSlideFor] = useState(null);
  const [newSlideMediaId, setNewSlideMediaId] = useState('');

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      try {
        const jurRes = await apiClient.get('/api/homepages/my-jurisdictions');
        if (!active) return;
        const jur = jurRes.data?.data || {};
        setJurisdictions(jur);

        // Set default scope if creating new
        if (!isEditing) {
          const defaultScope = jur.allowedScopes?.[0] || 'global';
          setScope(defaultScope);
          if (defaultScope === 'state' && jur.assignedStates?.length > 0) {
            setStateName(jur.assignedStates[0]);
          } else if (defaultScope === 'district' && jur.assignedDistricts?.length > 0) {
            setStateName(jur.assignedDistricts[0].state);
            setDistrictName(jur.assignedDistricts[0].district);
          }
        } else {
          const detailRes = await apiClient.get(`/api/homepages/${homepage._id}`);
          if (!active) return;
          const doc = detailRes.data?.data;
          if (doc) {
            setTitle(doc.title || '');
            setScope(doc.scope || 'global');
            setStateName(doc.state || '');
            setDistrictName(doc.district || '');
            setIsActive(doc.isActive ?? true);
            setDynamicBackground(doc.dynamicBackground || '');
            const loadedWidgets = doc.draftWidgets || [];
            setWidgets(loadedWidgets);

            // Seed item cache from hydrated resolvedItems
            const nextMap = new Map();
            loadedWidgets.forEach((w) => {
              (w.resolvedItems || []).forEach((it) => {
                if (it?._id) nextMap.set(it._id, it);
              });
            });
            setItemsCache(nextMap);
          }
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load homepage editor.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [isEditing, homepage?._id]);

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

  const addWidget = (type) => {
    setWidgets((prev) => [...prev, createDefaultWidget(type)]);
  };

  const removeWidget = (idx) => {
    setWidgets((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveWidget = (idx, dir) => {
    setWidgets((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const updateWidgetConfig = (idx, patch) => {
    setWidgets((prev) =>
      prev.map((w, i) => (i === idx ? { ...w, config: { ...w.config, ...patch } } : w))
    );
  };

  const handleToggleListItem = (widgetIdx, item) => {
    if (!item?._id) return;
    setItemsCache((prev) => {
      const next = new Map(prev);
      next.set(item._id, item);
      return next;
    });
    setWidgets((prev) =>
      prev.map((w, i) => {
        if (i !== widgetIdx) return w;
        const current = Array.isArray(w.config?.itemIds) ? w.config.itemIds : [];
        const exists = current.includes(item._id);
        const nextIds = exists ? current.filter((id) => id !== item._id) : [...current, item._id];
        return { ...w, config: { ...w.config, itemIds: nextIds } };
      })
    );
  };

  const handleMoveListItem = (widgetIdx, itemIdx, dir) => {
    setWidgets((prev) =>
      prev.map((w, i) => {
        if (i !== widgetIdx) return w;
        const current = [...(w.config?.itemIds || [])];
        const nextIdx = itemIdx + dir;
        if (nextIdx < 0 || nextIdx >= current.length) return w;
        const [moved] = current.splice(itemIdx, 1);
        current.splice(nextIdx, 0, moved);
        return { ...w, config: { ...w.config, itemIds: current } };
      })
    );
  };

  const handleAddSlide = (widgetIdx, mediaId) => {
    if (!mediaId) return;
    setWidgets((prev) =>
      prev.map((w, i) => {
        if (i !== widgetIdx) return w;
        const slides = [...(w.config?.slides || [])];
        slides.push({
          id: `slide_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          mediaId,
          imageUrl: `/api/media/${mediaId}/file`,
          caption: '',
          linkUrl: '',
        });
        return { ...w, config: { ...w.config, slides } };
      })
    );
    setNewSlideMediaId('');
    setAddingSlideFor(null);
  };

  const handleUpdateSlide = (widgetIdx, slideIdx, patch) => {
    setWidgets((prev) =>
      prev.map((w, i) => {
        if (i !== widgetIdx) return w;
        const slides = (w.config?.slides || []).map((s, si) => (si === slideIdx ? { ...s, ...patch } : s));
        return { ...w, config: { ...w.config, slides } };
      })
    );
  };

  const handleMoveSlide = (widgetIdx, slideIdx, dir) => {
    setWidgets((prev) =>
      prev.map((w, i) => {
        if (i !== widgetIdx) return w;
        const slides = [...(w.config?.slides || [])];
        const nextIdx = slideIdx + dir;
        if (nextIdx < 0 || nextIdx >= slides.length) return w;
        const [moved] = slides.splice(slideIdx, 1);
        slides.splice(nextIdx, 0, moved);
        return { ...w, config: { ...w.config, slides } };
      })
    );
  };

  const handleRemoveSlide = (widgetIdx, slideIdx) => {
    setWidgets((prev) =>
      prev.map((w, i) => {
        if (i !== widgetIdx) return w;
        const slides = (w.config?.slides || []).filter((_, si) => si !== slideIdx);
        return { ...w, config: { ...w.config, slides } };
      })
    );
  };

  const handleSave = async (previewAfter = false) => {
    if (!title.trim()) {
      toast.error('Please enter a homepage title.');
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

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        scope,
        state: scope === 'global' ? '' : stateName.trim(),
        district: scope === 'district' ? districtName.trim() : '',
        isActive,
        dynamicBackground: dynamicBackground || '',
        draftWidgets: widgets.map(({ id, type, config }) => ({ id, type, config })),
      };

      const res = isEditing
        ? await apiClient.put(`/api/homepages/${homepage._id}`, payload)
        : await apiClient.post('/api/homepages', payload);

      const savedDoc = res.data?.data;
      toast.success(res.data?.message || 'Homepage saved successfully.');

      if (previewAfter && savedDoc?._id && onPreview) {
        onPreview(savedDoc._id);
      } else {
        onSaved?.(savedDoc);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save homepage.');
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

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              {isEditing ? 'Edit Homepage' : 'Create Homepage'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {jurisdictions?.canCreateGlobal
                ? 'Changes are published immediately to the storefront.'
                : 'Changes require approval from Admin, Super Admin, or Customer Support Manager.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isEditing && onPreview && (
            <button
              type="button"
              onClick={() => onPreview(homepage._id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Eye className="w-4 h-4" />
              <span>Preview</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving || noRegionalJurisdiction}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Homepage'}</span>
          </button>
        </div>
      </div>

      {noRegionalJurisdiction && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex items-center gap-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="w-5 h-5 shrink-0 text-amber-600" />
          <span>
            No {jurisdictions?.activeRole === 'spm' ? 'states' : 'districts'} are currently assigned to your account. Contact an Admin to assign your jurisdiction.
          </span>
        </div>
      )}

      {/* Basic Settings Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4 shadow-xs">
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
          Homepage Details & Targeting
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Homepage Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Festive Sale - Bihar"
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

          {/* State Selector */}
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

          {/* District Selector */}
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

        {/* Active toggle */}
        <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Active Status</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              When inactive, this homepage will not be served to customers even if approved.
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

      {/* Dynamic Festival Background */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-4 shadow-xs">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
            Dynamic Festival Background
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Optional animated background rendered below homepage widgets on the storefront. Choose a festival theme.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Background Theme
            </label>
            <select
              value={dynamicBackground}
              onChange={(e) => setDynamicBackground(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            >
              <option value="">None (No dynamic background)</option>
              {HOMEPAGE_BACKGROUNDS.map((bg) => (
                <option key={bg.key} value={bg.key}>
                  {bg.emoji} {bg.label}
                </option>
              ))}
            </select>
            {dynamicBackground && (
              <button
                type="button"
                onClick={() => setDynamicBackground('')}
                className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
              >
                Remove background
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="block text-xs font-bold text-slate-700 dark:text-slate-300">Preview</p>
            {dynamicBackground ? (
              <DynamicHomepageBackground backgroundKey={dynamicBackground} />
            ) : (
              <div className="h-32 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                Select a background to preview
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Widget Palette */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
            Add Widget
          </h3>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {widgets.length} widget{widgets.length === 1 ? '' : 's'} added
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {WIDGET_TYPES.map((wt) => {
            const Icon = wt.icon;
            return (
              <button
                key={wt.type}
                type="button"
                onClick={() => addWidget(wt.type)}
                className="flex flex-col items-center text-center p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors group"
              >
                <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-sky-600 dark:text-sky-400 mb-2 group-hover:scale-105 transition-transform">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{wt.label}</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {wt.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Widgets List */}
      <div className="space-y-4">
        {widgets.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No widgets added yet</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Click any widget type above to start building this homepage.
            </p>
          </div>
        ) : (
          widgets.map((widget, idx) => {
            const meta = WIDGET_TYPES.find((wt) => wt.type === widget.type) || WIDGET_TYPES[0];
            const WIcon = meta.icon;
            const cfg = widget.config || {};

            return (
              <div
                key={widget.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden"
              >
                {/* Widget Header */}
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-xs font-extrabold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <WIcon className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                      {meta.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveWidget(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                      title="Move Up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveWidget(idx, 1)}
                      disabled={idx === widgets.length - 1}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                      title="Move Down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeWidget(idx)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="Delete Widget"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Widget Body */}
                <div className="p-4 sm:p-5 space-y-4">
                  {widget.type === 'text' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-2 space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Text to Display
                        </label>
                        <textarea
                          rows={2}
                          value={cfg.text || ''}
                          onChange={(e) => updateWidgetConfig(idx, { text: e.target.value })}
                          placeholder="Enter heading or promotional text..."
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Font Size
                        </label>
                        <input
                          type="text"
                          value={cfg.fontSize || ''}
                          onChange={(e) => updateWidgetConfig(idx, { fontSize: e.target.value })}
                          placeholder="e.g., 24px or 1.5rem"
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Font Color
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={cfg.fontColor || '#0f172a'}
                            onChange={(e) => updateWidgetConfig(idx, { fontColor: e.target.value })}
                            className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                          />
                          <input
                            type="text"
                            value={cfg.fontColor || ''}
                            onChange={(e) => updateWidgetConfig(idx, { fontColor: e.target.value })}
                            placeholder="#0f172a"
                            className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          CSS Class
                        </label>
                        <input
                          type="text"
                          value={cfg.cssClass || ''}
                          onChange={(e) => updateWidgetConfig(idx, { cssClass: e.target.value })}
                          placeholder="e.g., font-bold text-center py-4"
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          CSS Style (Inline)
                        </label>
                        <input
                          type="text"
                          value={cfg.cssStyle || ''}
                          onChange={(e) => updateWidgetConfig(idx, { cssStyle: e.target.value })}
                          placeholder="e.g., letter-spacing: 0.05em; text-align: center;"
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                  )}

                  {widget.type === 'banner' && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                          Select Banner Image from Gallery
                        </label>
                        <MediaImagePicker
                          value={cfg.mediaId || ''}
                          onChange={(mediaId) =>
                            updateWidgetConfig(idx, {
                              mediaId,
                              imageUrl: mediaId ? `/api/media/${mediaId}/file` : '',
                            })
                          }
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                            Alt Text (Optional)
                          </label>
                          <input
                            type="text"
                            value={cfg.altText || ''}
                            onChange={(e) => updateWidgetConfig(idx, { altText: e.target.value })}
                            placeholder="Banner description"
                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                            Click-Through Link URL (Optional)
                          </label>
                          <input
                            type="text"
                            value={cfg.linkUrl || ''}
                            onChange={(e) => updateWidgetConfig(idx, { linkUrl: e.target.value })}
                            placeholder="e.g., #categories or https://..."
                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {widget.type === 'slider' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          Slider Images ({(cfg.slides || []).length})
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingSlideFor(addingSlideFor === widget.id ? null : widget.id);
                            setNewSlideMediaId('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Slide Image</span>
                        </button>
                      </div>

                      {addingSlideFor === widget.id && (
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-sky-200 dark:border-sky-900/60 space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-sky-700 dark:text-sky-300">
                              Pick an image from gallery to add as slide
                            </p>
                            <button
                              type="button"
                              onClick={() => setAddingSlideFor(null)}
                              className="text-xs text-slate-500 hover:text-slate-700"
                            >
                              Cancel
                            </button>
                          </div>
                          <MediaImagePicker
                            value={newSlideMediaId}
                            onChange={(mediaId) => {
                              if (mediaId) handleAddSlide(idx, mediaId);
                            }}
                          />
                        </div>
                      )}

                      {(cfg.slides || []).length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No slides added yet.</p>
                      ) : (
                        <div className="space-y-3">
                          {(cfg.slides || []).map((slide, sIdx) => (
                            <div
                              key={slide.id || sIdx}
                              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col sm:flex-row gap-3 items-start sm:items-center"
                            >
                              <img
                                src={getMediaUrl(slide.imageUrl || slide.mediaId)}
                                alt={slide.caption || `Slide ${sIdx + 1}`}
                                className="w-full sm:w-28 h-20 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <input
                                  type="text"
                                  value={slide.caption || ''}
                                  onChange={(e) => handleUpdateSlide(idx, sIdx, { caption: e.target.value })}
                                  placeholder="Slide caption text..."
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                                />
                                <input
                                  type="text"
                                  value={slide.linkUrl || ''}
                                  onChange={(e) => handleUpdateSlide(idx, sIdx, { linkUrl: e.target.value })}
                                  placeholder="Optional link URL..."
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                                />
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleMoveSlide(idx, sIdx, -1)}
                                  disabled={sIdx === 0}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                                  title="Move Slide Up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveSlide(idx, sIdx, 1)}
                                  disabled={sIdx === (cfg.slides || []).length - 1}
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                                  title="Move Slide Down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSlide(idx, sIdx)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  title="Remove Slide"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {(widget.type === 'horizontal_list' || widget.type === 'vertical_list') && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                            Section Title (Optional)
                          </label>
                          <input
                            type="text"
                            value={cfg.title || ''}
                            onChange={(e) => updateWidgetConfig(idx, { title: e.target.value })}
                            placeholder="e.g., Featured Deals"
                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                            List Type
                          </label>
                          <select
                            value={cfg.entityType || 'product'}
                            onChange={(e) =>
                              updateWidgetConfig(idx, { entityType: e.target.value, itemIds: [] })
                            }
                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                          >
                            <option value="product">Products</option>
                            <option value="category">Categories</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                            Max Items Limit
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={cfg.limit ?? 8}
                            onChange={(e) =>
                              updateWidgetConfig(idx, { limit: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })
                            }
                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>
                      </div>

                      <EntityItemSelector
                        entityType={cfg.entityType || 'product'}
                        selectedIds={cfg.itemIds || []}
                        selectedItemsMap={itemsCache}
                        onToggleItem={(item) => handleToggleListItem(idx, item)}
                        onMoveItem={(itemIdx, dir) => handleMoveListItem(idx, itemIdx, dir)}
                      />
                    </div>
                  )}

                  {widget.type === 'sellers' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                            Section Title *
                          </label>
                          <input
                            type="text"
                            value={cfg.title || ''}
                            onChange={(e) => updateWidgetConfig(idx, { title: e.target.value })}
                            placeholder="e.g., Featured Local Sellers"
                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                            Max Sellers Limit
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={cfg.limit ?? 8}
                            onChange={(e) =>
                              updateWidgetConfig(idx, {
                                limit: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                              })
                            }
                            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>
                      </div>

                      <SellerSelector
                        scope={scope}
                        stateName={stateName}
                        districtName={districtName}
                        selectedIds={cfg.itemIds || []}
                        selectedItemsMap={itemsCache}
                        onToggleItem={(seller) => handleToggleListItem(idx, seller)}
                        onMoveItem={(itemIdx, dir) => handleMoveListItem(idx, itemIdx, dir)}
                      />
                    </div>
                  )}

                  {widget.type === 'hyperlink' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Link Text *
                        </label>
                        <input
                          type="text"
                          value={cfg.text || ''}
                          onChange={(e) => updateWidgetConfig(idx, { text: e.target.value })}
                          placeholder="e.g., View All Offers"
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Target URL *
                        </label>
                        <input
                          type="text"
                          value={cfg.url || ''}
                          onChange={(e) => updateWidgetConfig(idx, { url: e.target.value })}
                          placeholder="e.g., #categories or https://..."
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          CSS Class
                        </label>
                        <input
                          type="text"
                          value={cfg.cssClass || ''}
                          onChange={(e) => updateWidgetConfig(idx, { cssClass: e.target.value })}
                          placeholder="e.g., inline-block px-4 py-2 bg-sky-600 text-white rounded-xl"
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          CSS Style (Inline)
                        </label>
                        <input
                          type="text"
                          value={cfg.cssStyle || ''}
                          onChange={(e) => updateWidgetConfig(idx, { cssStyle: e.target.value })}
                          placeholder="e.g., font-weight: 700; text-decoration: underline;"
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div className="md:col-span-2 flex items-center gap-2">
                        <input
                          id={`newtab_${widget.id}`}
                          type="checkbox"
                          checked={Boolean(cfg.openInNewTab)}
                          onChange={(e) => updateWidgetConfig(idx, { openInNewTab: e.target.checked })}
                          className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                        />
                        <label
                          htmlFor={`newtab_${widget.id}`}
                          className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Open link in new tab
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
