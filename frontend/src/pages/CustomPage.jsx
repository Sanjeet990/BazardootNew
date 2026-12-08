import { useState, useEffect } from 'react';
import { ArrowLeft, Newspaper, RefreshCw, Calendar, FileQuestion, FileWarning } from 'lucide-react';
import { setPageMeta } from '../utils/seo';
import apiClient from '../utils/apiClient';

/**
 * Public storefront renderer for custom pages created in
 * Dashboard > Site Management > Pages (#page/<slug>).
 */
export default function CustomPage({ slug, onBackToHome }) {
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setPage(null);

    setPageMeta({
      title: 'Page',
      description: 'Bazardoot information page.',
      keywords: 'bazardoot, information, page',
    });

    async function loadPage() {
      try {
        const res = await apiClient.get(`/api/pages/public/${encodeURIComponent(slug)}`);
        if (!active) return;
        const data = res.data?.data;
        if (!data) {
          setNotFound(true);
          return;
        }
        setPage(data);
        setPageMeta({
          title: `Bazardoot - ${data.title}${data.isDraftPreview ? ' (Draft Preview)' : ''}`,
          description: `Read ${data.title} on Bazardoot.`,
          keywords: `bazardoot, ${data.slug}, ${data.title}`,
        });
      } catch (err) {
        if (!active) return;
        setNotFound(true);
        if (err.response?.status !== 404) {
          console.error('Failed to load page:', err);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    if (slug) loadPage();
    else {
      setNotFound(true);
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading page...</span>
      </div>
    );
  }

  if (notFound || !page) {
    return (
      <div className="space-y-6 pb-16">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Storefront</span>
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-3xl p-8 sm:p-12 shadow-sm text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center">
            <FileQuestion className="w-7 h-7" />
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
            Page Not Found
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            This page may have been unpublished, deleted, or the link is incorrect.
          </p>
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Go to Storefront</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 md:space-y-10 pb-16">
      {/* Return Button */}
      <div className="flex items-center space-x-2 text-xs">
        <button
          onClick={onBackToHome}
          type="button"
          className="inline-flex items-center space-x-1.5 text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Storefront</span>
        </button>
      </div>

      {/* Hero Header */}
      <div className="rounded-2xl md:rounded-3xl p-5 sm:p-10 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-2.5 md:space-y-3">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-[11px] md:text-xs font-semibold text-sky-300 backdrop-blur-sm border border-white/10">
            <Newspaper className="w-3.5 h-3.5" />
            <span>Bazardoot Page</span>
          </div>
          <h1 className="text-xl sm:text-4xl font-extrabold tracking-tight break-words">
            {page.title}
          </h1>
          {page.publishedAt && (
            <p className="inline-flex items-center space-x-1.5 text-[11px] sm:text-xs text-slate-300">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                Published on{' '}
                {new Date(page.publishedAt).toLocaleDateString('en-IN', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Draft Preview Banner (admins only) */}
      {page.isDraftPreview && (
        <div className="flex items-start space-x-2.5 rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <FileWarning className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="space-y-0.5">
            <p className="font-bold">Draft Preview</p>
            <p className="leading-relaxed">
              This page is not published yet. It is only visible to admins and will show
              &quot;Page Not Found&quot; to visitors. Publish it from Dashboard &rarr; Site
              Management &rarr; Pages when it is ready.
            </p>
          </div>
        </div>
      )}

      {/* Rich Text Published Content */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-3xl p-5 sm:p-10 shadow-sm">
        <div className="prose prose-slate dark:prose-invert max-w-none w-full min-w-0 text-xs sm:text-sm leading-relaxed overflow-hidden break-words [overflow-wrap:anywhere]">
          <div
            className="w-full min-w-0 break-words [overflow-wrap:anywhere] [&_*]:max-w-full [&_pre]:overflow-x-auto"
            dangerouslySetInnerHTML={{
              __html: page.content || '<p>No content has been published yet.</p>',
            }}
          />
        </div>
      </div>
    </div>
  );
}
