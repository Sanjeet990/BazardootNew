import { useState, useEffect } from 'react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { FileText, Save, RefreshCw, HelpCircle, Eye } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import AiAssistModal, { AiAssistButton } from './AiAssistModal';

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

const PAGE_CONFIG = {
  aboutUs: {
    label: 'About Us',
    defaultTitle: 'About Bazardoot Ecommerce',
    endpoint: '/api/site-settings/about',
    description:
      'Draft, format, and publish your company narrative, mission, and operational reach using the rich text editor.',
    placeholder: 'Draft your story, vision, core values and multi-tier operations here...',
  },
  privacyPolicy: {
    label: 'Privacy Policy',
    defaultTitle: 'Privacy Policy',
    endpoint: '/api/site-settings/privacy-policy',
    description:
      'Draft, format, and publish how Bazardoot collects, processes, stores, and safeguards user data.',
    placeholder: 'Draft your Privacy Policy terms, data collection disclosures, and user rights here...',
  },
  returnPolicy: {
    label: 'Return Policy',
    defaultTitle: 'Return Policy',
    endpoint: '/api/site-settings/return-policy',
    description:
      'Draft, format, and publish eligibility criteria, return windows, and pickup conditions for orders.',
    placeholder: 'Draft your Return Policy rules, eligible categories, and return timelines here...',
  },
  refundPolicy: {
    label: 'Refund Policy',
    defaultTitle: 'Refund Policy',
    endpoint: '/api/site-settings/refund-policy',
    description:
      'Draft, format, and publish refund processing timelines, cancellation rules, and payment reversal terms.',
    placeholder: 'Draft your Refund Policy timelines, payment modes, and cancellation terms here...',
  },
};

export default function AboutUsEditor({ pageKey = 'aboutUs' }) {
  const config = PAGE_CONFIG[pageKey] || PAGE_CONFIG.aboutUs;
  const [title, setTitle] = useState(config.defaultTitle);
  const [content, setContent] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  // Fetch current page content whenever pageKey changes
  useEffect(() => {
    let active = true;
    async function fetchPageContent() {
      setLoading(true);
      setPreviewMode(false);
      try {
        const res = await apiClient.get('/api/site-settings');
        const pageData = res.data?.data?.[pageKey];
        if (!active) return;
        if (pageData) {
          setTitle(pageData.title || config.defaultTitle);
          setContent(pageData.content || '');
          setLastUpdated(pageData.updatedAt);
        } else {
          setTitle(config.defaultTitle);
          setContent('');
          setLastUpdated(null);
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || `Failed to load ${config.label} content.`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchPageContent();
    return () => {
      active = false;
    };
  }, [pageKey, config.defaultTitle, config.label]);

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await apiClient.put(config.endpoint, {
        title,
        content,
      });
      setLastUpdated(new Date());
      toast.success(`${config.label} content drafted and saved successfully!`);
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to save ${config.label}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleAiApply = (result) => {
    if (!result || typeof result !== 'object') return;
    if (result.title && (!title.trim() || title === config.defaultTitle)) {
      setTitle(String(result.title).slice(0, 160));
    }
    if (result.content) {
      setContent(String(result.content));
      setPreviewMode(false);
    }
    toast.success('AI draft added to the editor. Review, refine and save when ready.');
  };

  const isPolicy = pageKey !== 'aboutUs';

  const aiFields = [
    {
      key: 'brief',
      label: isPolicy ? 'What should this policy cover?' : 'What should this page say?',
      type: 'textarea',
      rows: 4,
      defaultValue: '',
      placeholder: isPolicy
        ? 'e.g. 7-day returns for unused items, pickup by our delivery partner, non-returnable categories, refund timeline.'
        : 'e.g. Our mission, the seller and franchise network, serviceable states and customer promise.',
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
      options: ['Professional', 'Friendly', 'Formal & legal', 'Warm'],
      defaultValue: isPolicy ? 'Formal & legal' : 'Warm',
    },
    {
      key: 'length',
      label: 'Length',
      type: 'select',
      options: ['Concise (350-500 words)', 'Standard (500-700 words)', 'Detailed (700-900 words)'],
      defaultValue: isPolicy ? 'Standard (500-700 words)' : 'Concise (350-500 words)',
    },
  ];

  const aiContext = {
    pageTitle: title,
    pageType: config.label,
    currentContent: content,
    isPolicy,
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading {config.label} content from database...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl w-full min-w-0">
      {/* Information Header */}
      <div className="bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 rounded-2xl p-4 sm:p-5 flex items-start space-x-3 text-xs text-sky-900 dark:text-sky-200">
        <HelpCircle className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">{config.label} Content Editor</p>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            {config.description} Content configured here is immediately rendered on the public{' '}
            <span className="font-semibold text-sky-600 dark:text-sky-400">{config.label}</span> page.
          </p>
        </div>
      </div>

      {/* Editor Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Draft {config.label} Page
            </h2>
            {lastUpdated && (
              <span className="text-[10px] text-slate-400">
                (Last updated: {new Date(lastUpdated).toLocaleDateString()})
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <AiAssistButton compact label="AI Draft" onClick={() => setAiOpen(true)} />
            <button
              type="button"
              onClick={() => setPreviewMode(!previewMode)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-slate-500" />
              <span>{previewMode ? 'Back to Editor' : 'Live Preview'}</span>
            </button>
          </div>
        </div>

        {/* Page Title */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Page Heading Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={config.defaultTitle}
            className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 transition-colors font-bold"
          />
        </div>

        {/* Rich Text Editor / Preview */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Page Narrative (Rich Text Editor)
          </label>

          {previewMode ? (
            <div className="w-full min-w-0 p-4 sm:p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 prose prose-sm dark:prose-invert max-w-none min-h-[300px] overflow-hidden break-words [overflow-wrap:anywhere]">
              <h1 className="text-xl font-bold mb-4 break-words">{title}</h1>
              <div
                className="w-full min-w-0 break-words [overflow-wrap:anywhere] [&_*]:max-w-full [&_pre]:overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: content }}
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
                placeholder={config.placeholder}
                className="min-h-[260px] text-slate-900 dark:text-slate-100"
              />
            </div>
          )}
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-sky-600/20 transition-all disabled:opacity-50"
        >
          {saving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Saving Content...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Save {config.label}</span>
            </>
          )}
        </button>
      </div>

      <AiAssistModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        taskId={isPolicy ? 'policy_content' : 'page_content'}
        title={`AI Draft — ${config.label}`}
        description={
          isPolicy
            ? 'Draft a structured policy from a short brief. Grounded in Indian ecommerce practice, ready for your review.'
            : 'Draft this page from a short brief, or rewrite the existing content.'
        }
        fields={aiFields}
        context={aiContext}
        onApply={handleAiApply}
        applyLabel="Insert into editor"
        footerNote={
          isPolicy
            ? 'AI policy drafts are a starting point, not legal advice. Verify every clause and placeholder before publishing.'
            : 'Generated with the Text AI model configured in Dashboard → AI Configuration.'
        }
      />
    </div>
  );
}
