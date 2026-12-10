import { useState, useEffect } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {
  ArrowLeft,
  Save,
  RefreshCw,
  Eye,
  Newspaper,
  Globe,
  FileText,
  Link2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import AiAssistModal, { AiAssistButton } from '../components/AiAssistModal';

const quillModules = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ['bold', 'italic', 'underline', 'strike'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['blockquote', 'code-block'],
    [{ color: [] }, { background: [] }],
    ['link', 'clean'],
  ],
};

const quillFormats = [
  'header',
  'bold',
  'italic',
  'underline',
  'strike',
  'list',
  'bullet',
  'blockquote',
  'code-block',
  'color',
  'background',
  'link',
];

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Separate Create / Edit page for dynamic site pages.
 * Uses the same ReactQuill WYSIWYG editor as the About Us & Policy editors.
 */
export default function PageFormPage({ pageId = null, onBack, onSaved }) {
  const isEdit = Boolean(pageId);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [content, setContent] = useState('');
  const [status, setStatus] = useState('draft');

  useEffect(() => {
    if (!isEdit) return;
    let active = true;

    async function loadPage() {
      setLoading(true);
      try {
        const res = await apiClient.get(`/api/pages/${pageId}`);
        if (!active) return;
        const page = res.data?.data;
        if (page) {
          setTitle(page.title || '');
          setSlug(page.slug || '');
          setSlugTouched(true);
          setContent(page.content || '');
          setStatus(page.status === 'published' ? 'published' : 'draft');
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load the page.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPage();
    return () => {
      active = false;
    };
  }, [isEdit, pageId]);

  const handleTitleChange = (e) => {
    const value = e.target.value;
    setTitle(value);
    if (!slugTouched) setSlug(slugify(value));
  };

  const handleSlugChange = (e) => {
    setSlugTouched(true);
    setSlug(slugify(e.target.value));
  };

  const handleSave = async (e) => {
    e?.preventDefault();

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.warning('Page title is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: trimmedTitle,
        slug: slug.trim() || slugify(trimmedTitle),
        content,
        status,
      };

      const res = isEdit
        ? await apiClient.put(`/api/pages/${pageId}`, payload)
        : await apiClient.post('/api/pages', payload);

      toast.success(
        res.data?.message || (isEdit ? 'Page updated successfully.' : 'Page created successfully.')
      );
      if (onSaved) onSaved(res.data?.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save the page.');
    } finally {
      setSaving(false);
    }
  };

  const handleAiApply = (result) => {
    if (!result || typeof result !== 'object') return;
    if (result.title && !title.trim()) setTitle(String(result.title).slice(0, 160));
    if (result.content) {
      setContent(String(result.content));
      setPreviewMode(false);
    }
    toast.success('AI draft added to the editor. Review, refine and save when ready.');
  };

  const aiFields = [
    {
      key: 'brief',
      label: 'What should this page cover?',
      type: 'textarea',
      rows: 4,
      defaultValue: '',
      placeholder: 'e.g. A buying guide for monsoon skincare with product tips, storage advice and a call to browse.',
      required: true,
    },
    {
      key: 'mode',
      label: 'Mode',
      type: 'select',
      options: ['Draft new content', 'Rewrite existing content'],
      defaultValue: content ? 'Rewrite existing content' : 'Draft new content',
    },
    {
      key: 'tone',
      label: 'Tone',
      type: 'select',
      options: ['Professional', 'Friendly', 'Premium', 'Playful', 'Formal'],
      defaultValue: 'Friendly',
    },
    {
      key: 'length',
      label: 'Length',
      type: 'select',
      options: ['Concise (350-500 words)', 'Standard (500-700 words)', 'Detailed (700-900 words)'],
      defaultValue: 'Standard (500-700 words)',
    },
  ];

  const aiContext = {
    pageTitle: title,
    pageType: 'Custom storefront page',
    currentContent: content,
    isPolicy: false,
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading page content...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 max-w-4xl w-full min-w-0">
      {/* Back + Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Pages</span>
          </button>
          <h1 className="mt-1.5 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
            <Newspaper className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>{isEdit ? 'Edit Page' : 'Create New Page'}</span>
          </h1>
        </div>

        <span
          className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 self-start sm:self-auto ${
            status === 'published'
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          <span>{status === 'published' ? 'Published' : 'Draft'}</span>
        </span>
      </div>

      {/* Info Banner */}
      <div className="bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 rounded-2xl p-4 sm:p-5 flex items-start space-x-3 text-xs text-sky-900 dark:text-sky-200">
        <FileText className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
        <div className="space-y-1 min-w-0">
          <p className="font-bold">Rich Text Page Builder</p>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            Draft and format the page with the WYSIWYG editor. Published pages are rendered live on
            the storefront at{' '}
            <span className="font-semibold text-sky-600 dark:text-sky-400 break-all">
              #page/{slug || 'your-page-slug'}
            </span>
            .
          </p>
        </div>
      </div>

      {/* Editor Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>{isEdit ? 'Page Content' : 'New Page Content'}</span>
          </h2>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <AiAssistButton compact label="AI Draft" onClick={() => setAiOpen(true)} />
            <button
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-slate-500" />
              <span>{previewMode ? 'Back to Editor' : 'Live Preview'}</span>
            </button>
          </div>
        </div>

        {/* Title + Slug */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Page Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={handleTitleChange}
              placeholder="e.g. Terms & Conditions"
              className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 transition-colors font-bold"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              URL Slug
            </label>
            <div className="relative">
              <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={slug}
                onChange={handleSlugChange}
                placeholder="terms-and-conditions"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 transition-colors font-mono"
              />
            </div>
            <p className="mt-1 text-[10px] text-slate-400 break-all">
              Storefront URL: #page/{slug || 'auto-generated-from-title'}
            </p>
          </div>
        </div>

        {/* Status */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Publication Status
          </label>
          <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setStatus('draft')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                status === 'draft'
                  ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Draft</span>
            </button>
            <button
              type="button"
              onClick={() => setStatus('published')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                status === 'published'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Published</span>
            </button>
          </div>
        </div>

        {/* WYSIWYG Editor / Preview */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Page Content (Rich Text Editor)
          </label>

          {previewMode ? (
            <div className="w-full min-w-0 p-4 sm:p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 prose prose-sm dark:prose-invert max-w-none min-h-[300px] overflow-hidden break-words [overflow-wrap:anywhere]">
              <h1 className="text-xl font-bold mb-4 break-words">{title || 'Untitled Page'}</h1>
              <div
                className="w-full min-w-0 break-words [overflow-wrap:anywhere] [&_*]:max-w-full [&_pre]:overflow-x-auto"
                dangerouslySetInnerHTML={{
                  __html: content || '<p className="text-slate-400">No content yet.</p>',
                }}
              />
            </div>
          ) : (
            <div className="quill-wrapper rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40">
              <ReactQuill
                theme="snow"
                value={content}
                onChange={setContent}
                modules={quillModules}
                formats={quillFormats}
                placeholder="Write the page content here using headings, lists, links and formatting..."
                className="min-h-[260px] text-slate-900 dark:text-slate-100"
              />
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:space-x-3">
        <button
          type="button"
          onClick={onBack}
          disabled={saving}
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center justify-center space-x-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-sky-600/20 transition-all disabled:opacity-50"
        >
          {saving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Saving Page...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{isEdit ? 'Save Changes' : 'Create Page'}</span>
            </>
          )}
        </button>
      </div>

      <AiAssistModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        taskId="page_content"
        title={isEdit ? 'AI Rewrite Page' : 'AI Draft Page'}
        description="Generate a structured page from a short brief, or rewrite the existing content in a different tone."
        fields={aiFields}
        context={aiContext}
        onApply={handleAiApply}
        applyLabel="Insert into editor"
        footerNote="Generated with the Text AI model configured in Dashboard → AI Configuration. Review facts before publishing."
      />
    </div>
  );
}
