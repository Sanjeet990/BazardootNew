import { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  PlusCircle,
  Trash2,
  RefreshCw,
  Save,
  Edit,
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
  IndianRupee,
  Receipt,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import MediaImagePicker from '../components/MediaImagePicker';
import { setPageMeta } from '../utils/seo';

const ICON_OPTIONS = [
  { key: 'Package', Icon: Package },
  { key: 'ShoppingBag', Icon: ShoppingBag },
  { key: 'Apple', Icon: Apple },
  { key: 'Beef', Icon: Beef },
  { key: 'Fish', Icon: Fish },
  { key: 'Carrot', Icon: Carrot },
  { key: 'Cookie', Icon: Cookie },
  { key: 'Candy', Icon: Candy },
  { key: 'Coffee', Icon: Coffee },
  { key: 'Croissant', Icon: Croissant },
  { key: 'Pizza', Icon: Pizza },
  { key: 'Sandwich', Icon: Sandwich },
  { key: 'Cake', Icon: Cake },
  { key: 'IceCreamCone', Icon: IceCreamCone },
  { key: 'CupSoda', Icon: CupSoda },
  { key: 'Milk', Icon: Milk },
  { key: 'Wheat', Icon: Wheat },
  { key: 'Citrus', Icon: Citrus },
  { key: 'Salad', Icon: Salad },
  { key: 'Soup', Icon: Soup },
];

export default function CategoryFormPage({ categoryId, initialCategory = 'view', onBack }) {
  const isEdit = Boolean(categoryId && categoryId !== 'new');
  const [isEditing, setIsEditing] = useState(!isEdit || initialCategory === 'edit');

  useEffect(() => {
    setPageMeta({
      title: `Bazardoot - ${!isEdit ? 'Add Category' : isEditing ? 'Edit Category' : 'Category Details'}`,
      description: 'Manage catalog categories, platform commission and GST on Bazardoot.',
      keywords: 'bazardoot, category, platform commission, GST, catalog',
    });
  }, [isEdit, isEditing]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [parents, setParents] = useState([]);
  const [coverImage, setCoverImage] = useState('');
  const [icon, setIcon] = useState('Package');
  const [platformCommission, setPlatformCommission] = useState('0');
  const [gstSlab, setGstSlab] = useState('');
  const [gstSlabLabel, setGstSlabLabel] = useState('');
  const [gstOptions, setGstOptions] = useState([]);
  const [isActive, setIsActive] = useState(true);

  const [categoryOptions, setCategoryOptions] = useState([]);
  const [treeLoading, setTreeLoading] = useState(false);

  useEffect(() => {
    setIsEditing(!isEdit || initialCategory === 'edit');
  }, [isEdit, initialCategory]);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      try {
        if (isEdit) {
          const res = await apiClient.get(`/api/categories/${categoryId}`);
          if (!active) return;
          const category = res.data?.data;
          if (category) {
            setName(category.name || '');
            setDescription(category.description || '');
            setParents((Array.isArray(category.parents) ? category.parents : []).map((p) => String(p)));
            setCoverImage(category.coverImage || '');
            setIcon(category.icon || 'Package');
            setPlatformCommission(String(category.platformCommission ?? 0));
            setGstSlab(category.gstSlab?._id ? String(category.gstSlab._id) : category.gstSlab ? String(category.gstSlab) : '');
            setGstSlabLabel(category.gstSlab?.label || '');
            setIsActive(Boolean(category.isActive));
          }
        } else {
          setName('');
          setDescription('');
          setParents([]);
          setCoverImage('');
          setIcon('Package');
          setPlatformCommission('0');
          setGstSlab('');
          setGstSlabLabel('');
          setIsActive(true);
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load category.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [isEdit, categoryId]);

  // Load configured GST slabs for the category GST selector
  useEffect(() => {
    let active = true;
    async function loadGstOptions() {
      try {
        const res = await apiClient.get('/api/gst/select');
        if (!active) return;
        setGstOptions(res.data?.data || []);
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load GST slabs.');
        }
      }
    }
    loadGstOptions();
    return () => {
      active = false;
    };
  }, []);

  // Load full category list for the parent tree checkbox view
  useEffect(() => {
    let active = true;
    async function loadOptions() {
      setTreeLoading(true);
      try {
        const res = await apiClient.get('/api/categories', { params: { page: 1, limit: 100 } });
        if (!active) return;
        setCategoryOptions(res.data?.data || []);
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load categories for parent selection.');
        }
      } finally {
        if (active) setTreeLoading(false);
      }
    }
    loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const categoryById = useMemo(() => {
    const map = {};
    categoryOptions.forEach((c) => {
      map[String(c._id)] = c;
    });
    return map;
  }, [categoryOptions]);

  const childrenMap = useMemo(() => {
    const map = {};
    categoryOptions.forEach((c) => {
      const key = String(c._id);
      const isRoot = !Array.isArray(c.parents) || c.parents.length === 0;
      if (isRoot) return;
      const parentId = String(c.parents[0]);
      if (!map[parentId]) map[parentId] = [];
      map[parentId].push(c);
    });
    return map;
  }, [categoryOptions]);

  const parentMap = useMemo(() => {
    const map = {};
    categoryOptions.forEach((c) => {
      if (Array.isArray(c.parents) && c.parents.length > 0) {
        map[String(c._id)] = String(c.parents[0]);
      }
    });
    return map;
  }, [categoryOptions]);

  const getAncestorIds = (id) => {
    const out = [];
    let current = String(id);
    const seen = new Set();
    let guard = 0;
    while (parentMap[current] && !seen.has(current) && guard < 50) {
      seen.add(current);
      current = parentMap[current];
      out.push(current);
      guard += 1;
    }
    return out;
  };

  const toggleParent = (id) => {
    const strId = String(id);
    if (parents.includes(strId)) {
      setParents((prev) => prev.filter((p) => p !== strId));
      return;
    }
    const ancestors = getAncestorIds(strId);
    const next = [...parents.filter((p) => !ancestors.includes(p)), strId];
    setParents(next);
  };

  const renderTreeNodes = (nodes, depth = 0) => {
    if (!Array.isArray(nodes)) return null;
    return nodes.map((node) => {
      const nodeId = String(node._id);
      const isChecked = parents.includes(nodeId);
      const kids = childrenMap[nodeId] || [];
      return (
        <div key={nodeId}>
          <label
            className="flex items-center space-x-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
            style={{ paddingLeft: `${depth * 18}px` }}
          >
            <input
              type="checkbox"
              checked={isChecked}
              onChange={() => toggleParent(nodeId)}
              className="w-4 h-4 accent-sky-600 rounded"
            />
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              {node.name}
            </span>
          </label>
          {kids.length > 0 && renderTreeNodes(kids, depth + 1)}
        </div>
      );
    });
  };

  const roots = categoryOptions.filter((c) => (!Array.isArray(c.parents) || c.parents.length === 0));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.warning('Please fill in the Category Name.');
      return;
    }

    setSaving(true);
    try {
      const numericCommission = Number(platformCommission);
      if (!Number.isFinite(numericCommission) || numericCommission < 0) {
        toast.warning('Please enter a valid non-negative platform commission.');
        return;
      }

      const payload = {
        name: name.trim(),
        description: description.trim(),
        parents,
        coverImage,
        icon,
        platformCommission: numericCommission,
        gstSlab: gstSlab || null,
        isActive,
      };

      if (isEdit) {
        await apiClient.put(`/api/categories/${categoryId}`, payload);
        toast.success('Category updated successfully.');
      } else {
        await apiClient.post('/api/categories', payload);
        toast.success('Category created successfully.');
      }
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!isEdit) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/categories/${categoryId}`);
      toast.success(`"${name}" deleted successfully.`);
      setDeleteModalOpen(false);
      onBack();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete category.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading category details...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-5xl w-full min-w-0">
      {/* Page Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <PlusCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {!isEdit ? 'Add Category' : isEditing ? `Edit: ${name || 'Category'}` : name || 'Category Details'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEditing
                  ? 'Configure the catalog category, its parents, icon and cover image'
                  : 'Catalog category name, description, parents, icon and cover image'}
              </p>
            </div>
          </div>
        </div>

        {isEdit && (
          <div className="flex items-center space-x-2 shrink-0">
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      {/* Read-Only View Mode vs Edit/Add Form */}
      {!isEditing && isEdit ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Category Name</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{name}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Description</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">{description || '—'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Parents</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
                {Array.isArray(parents) && parents.length > 0 ? `${parents.length} parent(s)` : 'Root'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Cover Image</p>
              {coverImage ? (
                <img
                  src={`/api/media/${coverImage}/file`}
                  alt={name}
                  className="mt-1 w-16 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">—</p>
              )}
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Icon</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{icon}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Platform Commission</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                ₹{Number(platformCommission || 0).toLocaleString('en-IN')}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Fixed amount per category</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">GST</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {(gstOptions.find((o) => String(o._id) === gstSlab)?.label || gstSlabLabel) || '—'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Status</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">
                {isActive ? 'Active' : 'Inactive'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5"
        >
          {/* Basic Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Category Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Beverages, Snacks, Dairy"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Short description of this category..."
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>

          {/* Parents (Tree Checkbox View) */}
          <div className="space-y-2">
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Parent Categories
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Select one or more parent categories for this child category. Leave empty for a root category.
              </p>
            </div>
            <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2">
              {treeLoading ? (
                <div className="flex items-center justify-center py-6 text-slate-400">
                  <RefreshCw className="w-5 h-5 animate-spin text-sky-500" />
                </div>
              ) : roots.length === 0 ? (
                <p className="text-[11px] text-slate-400 text-center py-4">No categories available.</p>
              ) : (
                renderTreeNodes(roots)
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {parents.map((pid) => (
                <span
                  key={pid}
                  className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[10px] font-semibold"
                >
                  {categoryById[pid]?.name || pid}
                  <button
                    type="button"
                    onClick={() => setParents((prev) => prev.filter((p) => p !== pid))}
                    className="text-sky-500 hover:text-sky-700"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Cover Image */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Cover Image</h4>
            <MediaImagePicker value={coverImage} onChange={setCoverImage} />
          </div>

          {/* Icon Selector */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Category Icon</h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {ICON_OPTIONS.map(({ key, Icon: IconComponent }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIcon(key)}
                  className={`flex flex-col items-center justify-center space-y-1 p-2.5 rounded-xl border text-center transition-all ${
                    icon === key
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-sky-300 dark:hover:border-sky-600'
                  }`}
                >
                  <IconComponent className="w-5 h-5" />
                  <span className="text-[10px] font-semibold truncate w-full">{key}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Platform Commission & GST */}
          <div className="space-y-3">
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Monetisation & Tax
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Fixed platform commission per product in this category, plus its default GST slab.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Fixed Platform Commission */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Fixed Platform Commission (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={platformCommission}
                    onChange={(e) => setPlatformCommission(e.target.value)}
                    placeholder="e.g. 20"
                    className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              {/* GST Slab */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  GST
                </label>
                <div className="relative">
                  <Receipt className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={gstSlab}
                    onChange={(e) => setGstSlab(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  >
                    <option value="">No GST / Not configured</option>
                    {/* Preserve a currently assigned slab even if it is inactive. */}
                    {gstSlab && !gstOptions.some((o) => String(o._id) === gstSlab) && (
                      <option value={gstSlab}>{gstSlabLabel || 'Currently assigned GST slab'}</option>
                    )}
                    {gstOptions.map((o) => (
                      <option key={o._id} value={o._id}>
                        {o.label} — {o.rate}%
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  Choose a GST slab from GST configuration.
                </p>
              </div>
            </div>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Status</h4>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Active</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                onClick={() => setIsActive((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ${
                  isActive ? 'bg-sky-600 cursor-pointer' : 'bg-slate-300 dark:bg-slate-600 cursor-pointer'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200 ${
                    isActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Form Footer */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => (isEdit && isEditing ? setIsEditing(false) : onBack())}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 inline-flex items-center space-x-1.5"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{isEdit ? 'Update Category' : 'Save Category'}</span>
            </button>
          </div>
        </form>
      )}

      <ConfirmDeleteModal
        isOpen={deleteModalOpen}
        title="Delete Category"
        message={`Are you sure you want to delete "${name}"? This will permanently remove the category.`}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
