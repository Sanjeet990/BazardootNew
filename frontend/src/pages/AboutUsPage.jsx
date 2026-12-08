import { useState, useEffect } from 'react';
import { 
  Building2, 
  ShieldCheck, 
  Users, 
  Truck, 
  Store, 
  MapPin, 
  ArrowLeft,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { setPageMeta } from '../utils/seo';
import apiClient from '../utils/apiClient';

const PUBLIC_PAGE_META = {
  aboutUs: {
    metaTitle: 'Bazardoot - About Us',
    metaDescription: 'Learn about Bazardoot, our multi-tier operations, community merchant network, and mission.',
    metaKeywords: 'bazardoot, about us, ecommerce, merchants, franchise, delivery, company mission',
    badge: 'Empowering Commerce Across India',
    subtitle:
      'Bridging hyper-local merchants, regional franchise networks, and nationwide shoppers into a unified, high-speed ecommerce marketplace.',
    defaultTitle: 'About Bazardoot Ecommerce',
    defaultContent:
      '<h2>Welcome to Bazardoot</h2><p>Bazardoot is an advanced, multi-tier ecommerce ecosystem designed to empower local merchants, state/district operational nodes, and everyday shoppers across India.</p>',
  },
  privacyPolicy: {
    metaTitle: 'Bazardoot - Privacy Policy',
    metaDescription: 'Read how Bazardoot collects, uses, stores, and protects your personal data.',
    metaKeywords: 'bazardoot, privacy policy, data protection, security, user rights',
    badge: 'Data Protection & Trust',
    subtitle:
      'Transparency on how your personal information is collected, processed, and safeguarded across Bazardoot.',
    defaultTitle: 'Privacy Policy',
    defaultContent:
      '<h2>Privacy Policy</h2><p>Your privacy is important to Bazardoot. This policy explains how we collect, use, store, and protect your personal information when you use our platform and services.</p>',
  },
  returnPolicy: {
    metaTitle: 'Bazardoot - Return Policy',
    metaDescription: 'Understand Bazardoot return eligibility, return windows, and pickup conditions.',
    metaKeywords: 'bazardoot, return policy, returns, exchange, order return',
    badge: 'Hassle-Free Returns',
    subtitle:
      'Clear guidelines on item return eligibility, return windows, and doorstep pickup conditions.',
    defaultTitle: 'Return Policy',
    defaultContent:
      '<h2>Return Policy</h2><p>We strive to ensure complete satisfaction with every order. Eligible items may be returned within the applicable return window in unused, original packaging.</p>',
  },
  refundPolicy: {
    metaTitle: 'Bazardoot - Refund Policy',
    metaDescription: 'Learn about Bazardoot refund processing timelines, cancellations, and payment reversals.',
    metaKeywords: 'bazardoot, refund policy, cancellation, payment refund, reimbursement',
    badge: 'Fast & Transparent Refunds',
    subtitle:
      'Details on order cancellations, inspection approvals, and refund timelines back to your original payment method.',
    defaultTitle: 'Refund Policy',
    defaultContent:
      '<h2>Refund Policy</h2><p>Once a returned item is inspected and approved, or an order is cancelled prior to dispatch, refunds are processed back to your original payment method within standard banking timelines.</p>',
  },
};

export default function AboutUsPage({ pageKey = 'aboutUs', onBackToHome }) {
  const meta = PUBLIC_PAGE_META[pageKey] || PUBLIC_PAGE_META.aboutUs;
  const [loading, setLoading] = useState(true);
  const [pageData, setPageData] = useState({
    title: meta.defaultTitle,
    content: meta.defaultContent,
    updatedAt: null,
  });

  useEffect(() => {
    let active = true;
    setPageMeta({
      title: meta.metaTitle,
      description: meta.metaDescription,
      keywords: meta.metaKeywords,
    });

    async function loadPage() {
      setLoading(true);
      try {
        const res = await apiClient.get('/api/site-settings');
        const data = res.data?.data?.[pageKey];
        if (!active) return;
        if (data) {
          setPageData({
            title: data.title || meta.defaultTitle,
            content: data.content || meta.defaultContent,
            updatedAt: data.updatedAt,
          });
        } else {
          setPageData({
            title: meta.defaultTitle,
            content: meta.defaultContent,
            updatedAt: null,
          });
        }
      } catch (err) {
        console.error(`Failed to load ${pageKey}:`, err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPage();
    return () => {
      active = false;
    };
  }, [pageKey, meta]);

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
            <Sparkles className="w-3.5 h-3.5" />
            <span>{meta.badge}</span>
          </div>
          <h1 className="text-xl sm:text-4xl font-extrabold tracking-tight">
            {pageData.title}
          </h1>
          <p className="text-xs sm:text-base text-slate-300 leading-relaxed">
            {meta.subtitle}
          </p>
        </div>
      </div>

      {/* Rich Text Published Narrative */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-3xl p-5 sm:p-10 shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-3 text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
            <span className="text-xs">Loading page content...</span>
          </div>
        ) : (
          <div className="prose prose-slate dark:prose-invert max-w-none w-full min-w-0 text-xs sm:text-sm leading-relaxed overflow-hidden break-words [overflow-wrap:anywhere]">
            <div
              className="w-full min-w-0 break-words [overflow-wrap:anywhere] [&_*]:max-w-full [&_pre]:overflow-x-auto"
              dangerouslySetInnerHTML={{
                __html: pageData.content || '<p>No content has been published yet.</p>',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
