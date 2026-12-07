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

export default function AboutUsPage({ onBackToHome }) {
  const [loading, setLoading] = useState(true);
  const [aboutData, setAboutData] = useState({
    title: 'About Bazardoot Ecommerce',
    content:
      '<h2>Welcome to Bazardoot</h2><p>Bazardoot is an advanced, multi-tier ecommerce ecosystem designed to empower local merchants, state/district operational nodes, and everyday shoppers across India. Our goal is to connect community-level commerce with nationwide digital scale.</p>',
    updatedAt: null,
  });

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - About Us',
      description: 'Learn about Bazardoot, our multi-tier operations, community merchant network, and mission.',
      keywords: 'bazardoot, about us, ecommerce, merchants, franchise, delivery, company mission'
    });

    async function loadAboutUs() {
      try {
        const res = await apiClient.get('/api/site-settings');
        const about = res.data?.data?.aboutUs;
        if (about) {
          setAboutData({
            title: about.title || 'About Bazardoot Ecommerce',
            content: about.content || '',
            updatedAt: about.updatedAt,
          });
        }
      } catch (err) {
        console.error('Failed to load About Us:', err);
      } finally {
        setLoading(false);
      }
    }

    loadAboutUs();
  }, []);

  return (
    <div className="space-y-10 pb-16">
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
      <div className="rounded-3xl p-6 sm:p-10 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-sky-300 backdrop-blur-sm border border-white/10">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Empowering Commerce Across India</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            {aboutData.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Bridging hyper-local merchants, regional franchise networks, and nationwide shoppers into a unified, high-speed ecommerce marketplace.
          </p>
        </div>
      </div>

      {/* Rich Text Published Narrative */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-3 text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
            <span className="text-xs">Loading page content...</span>
          </div>
        ) : (
          <div className="prose prose-slate dark:prose-invert max-w-none text-xs sm:text-sm leading-relaxed">
            <div
              dangerouslySetInnerHTML={{
                __html: aboutData.content || '<p>No content has been published yet.</p>',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
