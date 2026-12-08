import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Edit,
  Trash2,
  Link2,
  ExternalLink,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Save,
  RefreshCw,
  Columns3,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';

const INTERNAL_PAGE_OPTIONS = [
  { value: 'about', label: 'About Us (#about)' },
  { value: 'contact', label: 'Contact Us (#contact)' },
  { value: 'privacy-policy', label: 'Privacy Policy (#privacy-policy)' },
  { value: 'return-policy', label: 'Return Policy (#return-policy)' },
  { value: 'refund-policy', label: 'Refund Policy (#refund-policy)' },
  { value: 'home', label: 'Home (#home)' },
  { value: 'categories', label: 'Categories (#categories)' },
  { value: 'login', label: 'Sign In (#login)' },
];

export default function FooterManagementPage() {
  const [columns, setColumns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Separate sub-page state: null | { kind: 'column', colId: null|string } | { kind: 'link', colId: string, linkId: null|string }
  const [editorState, setEditorState] = useState(null);

  // Column form fields
  const [colTitle, setColTitle] = useState('');

  // Link form fields
  const [linkLabel, setLinkLabel] = useState('');
  const [linkType, setLinkType] = useState('internal');
  const [linkTarget, setLinkTarget] = useState('about');
  const [linkNewTab, setLinkNewTab] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState(null); // { kind: 'column'|'link', colId, linkId?, label }

  // Custom pages created via Dashboard > Site Management > Pages
  const [dynamicPages, setDynamicPages] = useState([]);

  const fetchFooter = useCallback(async () => {
    setLoading(true);
    try {
      const [footerRes, pagesRes] = await Promise.all([
        apiClient.get('/api/site-settings'),
        apiClient
          .get('/api/pages', { params: { limit: 100, status: 'published' } })
          .catch(() => null),
      ]);
      setColumns(
        Array.isArray(footerRes.data?.data?.footerColumns)
          ? footerRes.data.data.footerColumns
          : []
      );
      const pages = pagesRes?.data?.data;
      setDynamicPages(Array.isArray(pages) ? pages : []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load footer configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFooter();
  }, [fetchFooter]);

  const persistColumns = async (nextColumns, successMsg) => {
    setSaving(true);
    try {
      const res = await apiClient.put('/api/site-settings/footer', { footerColumns: nextColumns });
      const saved = res.data?.data || nextColumns;
      setColumns(saved);
      window.dispatchEvent(new CustomEvent('bd:footer-updated', { detail: saved }));
      if (successMsg) toast.success(successMsg);
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save footer layout.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Reorder columns left/right
  const moveColumn = async (index, dir) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= columns.length) return;
    const next = [...columns];
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    await persistColumns(next, 'Column order updated.');
  };

  // Reorder links up/down within a column
  const moveLink = async (colIndex, linkIndex, dir) => {
    const col = columns[colIndex];
    const targetIdx = linkIndex + dir;
    if (!col || targetIdx < 0 || targetIdx >= col.links.length) return;
    const nextLinks = [...col.links];
    [nextLinks[linkIndex], nextLinks[targetIdx]] = [nextLinks[targetIdx], nextLinks[linkIndex]];
    const nextCols = columns.map((c, i) => (i === colIndex ? { ...c, links: nextLinks } : c));
    await persistColumns(nextCols, 'Link order updated.');
  };

  const openColumnEditor = (col = null) => {
    setColTitle(col ? col.title : '');
    setEditorState({ kind: 'column', colId: col ? col.id : null });
  };

  const openLinkEditor = (colId, link = null) => {
    setLinkLabel(link ? link.label : '');
    setLinkType(link ? link.type : 'internal');
    setLinkTarget(link ? link.target : 'about');
    setLinkNewTab(link ? Boolean(link.openInNewTab) : false);
    setEditorState({ kind: 'link', colId, linkId: link ? link.id : null });
  };

  const handleSaveColumn = async (e) => {
    e.preventDefault();
    const trimmed = colTitle.trim();
    if (!trimmed) {
      toast.warning('Column title is required.');
      return;
    }

    let nextCols;
    if (editorState.colId) {
      nextCols = columns.map((c) => (c.id === editorState.colId ? { ...c, title: trimmed } : c));
    } else {
      nextCols = [
        ...columns,
        { id: `col_${Date.now()}`, title: trimmed, links: [] },
      ];
    }

    const ok = await persistColumns(
      nextCols,
      editorState.colId ? 'Footer column updated.' : 'Footer column added.'
    );
    if (ok) setEditorState(null);
  };

  const handleSaveLink = async (e) => {
    e.preventDefault();
    const trimmedLabel = linkLabel.trim();
    const trimmedTarget = linkTarget.trim();
    if (!trimmedLabel || !trimmedTarget) {
      toast.warning('Link label and target are required.');
      return;
    }

    const nextCols = columns.map((col) => {
      if (col.id !== editorState.colId) return col;
      const newLinkObj = {
        id: editorState.linkId || `lnk_${Date.now()}`,
        label: trimmedLabel,
        type: linkType,
        target: trimmedTarget,
        openInNewTab: linkType === 'external' ? linkNewTab : false,
      };
      const updatedLinks = editorState.linkId
        ? col.links.map((l) => (l.id === editorState.linkId ? newLinkObj : l))
        : [...(col.links || []), newLinkObj];
      return { ...col, links: updatedLinks };
    });

    const ok = await persistColumns(
      nextCols,
      editorState.linkId ? 'Footer link updated.' : 'Footer link added.'
    );
    if (ok) setEditorState(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    let nextCols;
    if (deleteTarget.kind === 'column') {
      nextCols = columns.filter((c) => c.id !== deleteTarget.colId);
    } else {
      nextCols = columns.map((c) =>
        c.id === deleteTarget.colId
          ? { ...c, links: c.links.filter((l) => l.id !== deleteTarget.linkId) }
          : c
      );
    }
    const ok = await persistColumns(nextCols, `${deleteTarget.label} deleted.`);
    if (ok) setDeleteTarget(null);
  };

  // Only published custom pages can be linked from the storefront footer.
  const dynamicPageOptions = useMemo(
    () =>
      dynamicPages
        .filter((page) => page.status === 'published')
        .map((page) => ({
          value: `page/${page.slug}`,
          label: page.title,
        })),
    [dynamicPages]
  );

  // Keep saved targets selectable even if the page was unpublished/renamed/deleted.
  const knownTargetValues = new Set([
    ...INTERNAL_PAGE_OPTIONS.map((opt) => opt.value),
    ...dynamicPageOptions.map((opt) => opt.value),
  ]);
  const showLegacyTarget =
    !knownTargetValues.has(linkTarget) && Boolean(linkTarget);
  const legacyIsPageTarget =
    showLegacyTarget && linkTarget.startsWith('page/');

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading footer configuration...</span>
      </div>
    );
  }

  // Separate Page View for Add/Edit Column
  if (editorState?.kind === 'column') {
    return (
      <div className="space-y-5 max-w-xl w-full">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setEditorState(null)}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Footer Management</span>
          </button>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {editorState.colId ? 'Edit Footer Column' : 'Add Footer Column'}
          </h3>
        </div>

        <form
          onSubmit={handleSaveColumn}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xs"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Column Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={colTitle}
              onChange={(e) => setColTitle(e.target.value)}
              placeholder="e.g. BazarDoot, Consumer Policy, Social Media"
              className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setEditorState(null)}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center space-x-1.5 disabled:opacity-50"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Column</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Separate Page View for Add/Edit Link
  if (editorState?.kind === 'link') {
    const parentCol = columns.find((c) => c.id === editorState.colId);
    return (
      <div className="space-y-5 max-w-xl w-full">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setEditorState(null)}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Footer Management</span>
          </button>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editorState.linkId ? 'Edit Footer Link' : 'Add Footer Link'}
            </h3>
            <p className="text-[11px] text-slate-400">Section: {parentCol?.title}</p>
          </div>
        </div>

        <form
          onSubmit={handleSaveLink}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xs"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Link Label <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="e.g. Privacy Policy, Facebook, Apply as Seller"
              className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Link Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setLinkType('internal');
                  if (linkTarget.startsWith('http')) setLinkTarget('about');
                }}
                className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  linkType === 'internal'
                    ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-500 text-sky-700 dark:text-sky-300'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                Internal App Page
              </button>
              <button
                type="button"
                onClick={() => {
                  setLinkType('external');
                  if (!linkTarget.startsWith('http')) setLinkTarget('https://');
                }}
                className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  linkType === 'external'
                    ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-500 text-sky-700 dark:text-sky-300'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                External / Custom URL
              </button>
            </div>
          </div>

          {linkType === 'internal' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Page <span className="text-rose-500">*</span>
              </label>
              <select
                value={linkTarget}
                onChange={(e) => setLinkTarget(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              >
                {showLegacyTarget && (
                  <option value={linkTarget}>
                    {linkTarget}
                    {legacyIsPageTarget ? ' (unpublished or deleted page)' : ' (custom target)'}
                  </option>
                )}
                <optgroup label="Built-in Pages">
                  {INTERNAL_PAGE_OPTIONS.map((opt) => (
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
              {dynamicPageOptions.length === 0 && (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  No published custom pages yet. Publish a page under Site
                  Management &rarr; Pages to link it here.
                </p>
              )}
              {legacyIsPageTarget && (
                <p className="mt-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                  The linked page is not published (or was deleted), so this link
                  currently shows &quot;Page Not Found&quot; to visitors. Choose a
                  published page or remove this link.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Destination URL <span className="text-rose-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  value={linkTarget}
                  onChange={(e) => setLinkTarget(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
              <label className="inline-flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={linkNewTab}
                  onChange={(e) => setLinkNewTab(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>Open link in a new browser tab</span>
              </label>
            </div>
          )}

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setEditorState(null)}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center space-x-1.5 disabled:opacity-50"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Link</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col space-y-4 min-w-0">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Columns3 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Footer Columns &amp; Links</span>
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Organize footer sections and links. Changes update the live storefront footer immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openColumnEditor(null)}
          className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Column</span>
        </button>
      </div>

      {/* Horizontal Board of Footer Columns */}
      {columns.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          <Columns3 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">No Footer Columns Yet</p>
          <p className="text-xs text-slate-400">Click &quot;Add Column&quot; to create your first footer section.</p>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-3 items-start">
          {columns.map((col, colIdx) => (
            <div
              key={col.id}
              className="w-[265px] shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col"
            >
              {/* Column Header */}
              <div className="px-3.5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center space-x-1 min-w-0">
                  <button
                    type="button"
                    disabled={colIdx === 0 || saving}
                    onClick={() => moveColumn(colIdx, -1)}
                    title="Move column left"
                    className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={colIdx === columns.length - 1 || saving}
                    onClick={() => moveColumn(colIdx, 1)}
                    title="Move column right"
                    className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <h3
                    title={col.title}
                    className="text-xs font-bold text-slate-900 dark:text-white truncate ml-1"
                  >
                    {col.title}
                  </h3>
                </div>

                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openColumnEditor(col)}
                    title="Edit column"
                    className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        kind: 'column',
                        colId: col.id,
                        label: `column "${col.title}"`,
                      })
                    }
                    title="Delete column"
                    className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Links List */}
              <div className="p-3 space-y-2 max-h-[300px] overflow-y-auto">
                {(!col.links || col.links.length === 0) ? (
                  <p className="text-[11px] text-slate-400 text-center py-4">No links added</p>
                ) : (
                  col.links.map((lnk, lnkIdx) => (
                    <div
                      key={lnk.id}
                      className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center space-x-1.5 min-w-0">
                        <div className="flex flex-col shrink-0">
                          <button
                            type="button"
                            disabled={lnkIdx === 0 || saving}
                            onClick={() => moveLink(colIdx, lnkIdx, -1)}
                            title="Move up"
                            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={lnkIdx === col.links.length - 1 || saving}
                            onClick={() => moveLink(colIdx, lnkIdx, 1)}
                            title="Move down"
                            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                        {lnk.type === 'external' ? (
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span
                          title={`${lnk.label} → ${lnk.target}`}
                          className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate"
                        >
                          {lnk.label}
                        </span>
                      </div>

                      <div className="flex items-center space-x-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openLinkEditor(col.id, lnk)}
                          title="Edit link"
                          className="p-1 rounded text-sky-600 dark:text-sky-400 hover:bg-sky-100/60 dark:hover:bg-sky-950/50"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'link',
                              colId: col.id,
                              linkId: lnk.id,
                              label: `link "${lnk.label}"`,
                            })
                          }
                          title="Delete link"
                          className="p-1 rounded text-rose-600 dark:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* + Add Link Button */}
              <div className="p-3 pt-1 mt-auto">
                <button
                  type="button"
                  onClick={() => openLinkEditor(col.id, null)}
                  className="w-full py-2 rounded-xl border border-emerald-500/50 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-bold inline-flex items-center justify-center space-x-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Link</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Confirm Deletion"
        message={`Are you sure you want to delete ${deleteTarget?.label}?`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={saving}
      />
    </div>
  );
}
