import { useState, useEffect } from 'react';
import { ArrowLeft, Store, MapPin, Clock, Package, RefreshCw } from 'lucide-react';
import apiClient from '../utils/apiClient';
import StorefrontCatalog from '../components/StorefrontCatalog';
import { setPageMeta } from '../utils/seo';

export default function StorefrontSellerPage({ sellerId, onBack, onSelectProduct }) {
  const [seller, setSeller] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .get(`/api/products/storefront/seller/${encodeURIComponent(sellerId)}`)
      .then((res) => {
        if (!active) return;
        const s = res.data?.data || null;
        setSeller(s);
        if (s) {
          const storeName = s.sellerStoreAddress?.businessName || s.name;
          setPageMeta({
            title: `Bazardoot - ${storeName}`,
            description: `Browse all approved products sold by ${storeName} on Bazardoot.`,
            keywords: `${storeName}, bazardoot seller, store products`,
          });
        }
      })
      .catch(() => {
        if (active) setSeller(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sellerId]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 flex items-center justify-center text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-sky-500" />
        <span className="text-sm font-semibold">Loading seller store...</span>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Store className="w-12 h-12 mx-auto text-slate-400" />
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Seller Store Not Found</h2>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Storefront</span>
        </button>
      </div>
    );
  }

  const storeName = seller.sellerStoreAddress?.businessName || seller.name;
  const locationParts = [
    seller.sellerStoreAddress?.city,
    seller.sellerStoreAddress?.district,
    seller.sellerStoreAddress?.state,
  ].filter(Boolean);
  const timing = seller.sellerStoreAddress?.storeTiming;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6 space-y-5">
      {/* Back */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-sky-600"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Storefront</span>
        </button>
      </div>

      {/* Seller Store Banner */}
      <div className="bg-gradient-to-r from-sky-600 to-indigo-600 rounded-2xl p-5 sm:p-7 text-white shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0">
              <Store className="w-7 h-7 text-white" />
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-100">
                Verified Bazardoot Seller Store
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{storeName}</h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-sky-100 pt-1">
                {locationParts.length > 0 && (
                  <span className="inline-flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{locationParts.join(', ')}</span>
                  </span>
                )}
                {timing && (timing.is24Hours || (timing.openTime && timing.closeTime)) && (
                  <span className="inline-flex items-center space-x-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {timing.is24Hours ? 'Open 24 Hours' : `${timing.openTime} – ${timing.closeTime}`}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-white/15 backdrop-blur-sm self-start sm:self-center">
            <Package className="w-4 h-4" />
            <span className="text-xs font-extrabold">{seller.productCount} Products Listed</span>
          </div>
        </div>
      </div>

      {/* Seller's Paginated Products */}
      <StorefrontCatalog
        sellerId={sellerId}
        title={`Products by ${storeName}`}
        onSelectProduct={onSelectProduct}
      />
    </div>
  );
}
