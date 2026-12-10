import { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  ExternalLink,
  Package,
  Shapes,
  RefreshCw,
  Store,
  MapPin,
} from 'lucide-react';
import apiClient from '../utils/apiClient';
import { useDeliveryLocation } from '../atoms/locationAtom';
import DynamicHomepageBackground from './homepageBackgrounds/DynamicHomepageBackground';
import ProductCardActions from './ProductCardActions';

function parseInlineCss(cssText = '') {
  if (!cssText || typeof cssText !== 'string') return {};
  const styleObj = {};
  cssText.split(';').forEach((decl) => {
    const idx = decl.indexOf(':');
    if (idx === -1) return;
    const rawProp = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (!rawProp || !val) return;
    const camelProp = rawProp.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    styleObj[camelProp] = val;
  });
  return styleObj;
}

function getMediaUrl(val) {
  if (!val) return '';
  if (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('/')) return val;
  return `/api/media/${val}/file`;
}

function SliderWidget({ widget, onOpenLink }) {
  const slides = Array.isArray(widget.config?.slides) ? widget.config.slides : [];
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setActiveIdx(0);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;

  const current = slides[activeIdx] || slides[0];
  const imgSrc = getMediaUrl(current.imageUrl || current.mediaId);

  return (
    <section className="px-3 md:px-0">
      <div className="relative rounded-2xl md:rounded-3xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-800 shadow-sm group">
        <div
          onClick={() => current.linkUrl && onOpenLink(current.linkUrl)}
          className={`relative w-full aspect-[16/7] sm:aspect-[16/5] overflow-hidden ${
            current.linkUrl ? 'cursor-pointer' : ''
          }`}
        >
          <img
            src={imgSrc}
            alt={current.caption || 'Homepage slide'}
            className="w-full h-full object-cover transition-transform duration-500"
          />
          {current.caption && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-4 sm:p-6">
              <p className="text-white text-sm sm:text-lg font-bold drop-shadow-xs">
                {current.caption}
              </p>
            </div>
          )}
        </div>

        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length)}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 dark:bg-slate-900/85 text-slate-800 dark:text-white flex items-center justify-center shadow-md opacity-90 hover:opacity-100 transition-opacity"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIdx((prev) => (prev + 1) % slides.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 dark:bg-slate-900/85 text-slate-800 dark:text-white flex items-center justify-center shadow-md opacity-90 hover:opacity-100 transition-opacity"
              aria-label="Next slide"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="absolute bottom-3 right-4 flex items-center gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id || idx}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === activeIdx ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function ProductCard({ product, onSelect }) {
  const hasVariants = product.hasVariants && Array.isArray(product.variants) && product.variants.length > 0;
  const firstVar = hasVariants ? product.variants[0] : null;
  const baseMrp = firstVar ? firstVar.mrp : product.mrp;
  const basePrice = firstVar ? firstVar.sellingPrice : product.sellingPrice;
  const price = firstVar ? (firstVar.effectivePrice ?? firstVar.offerPrice ?? firstVar.sellingPrice) : (product.effectivePrice ?? product.offerPrice ?? product.sellingPrice);
  const mrp = baseMrp > price ? baseMrp : basePrice;
  const discountPct = mrp > 0 && price < mrp ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const offerApplied = Boolean(product.offerApplied || firstVar?.offerApplied || price < basePrice);
  const offer = product.offerId && typeof product.offerId === 'object' ? product.offerId : null;
  const offerName = offerApplied ? (offer?.name || '') : '';
  const imgSrc = getMediaUrl(firstVar?.image || product.coverImage);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect?.(product)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(product);
        }
      }}
      className="cursor-pointer text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col group"
    >
      <div className="relative aspect-square w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400">
            <Package className="w-8 h-8" />
          </div>
        )}
        {discountPct > 0 && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold shadow-xs">
            {discountPct}% OFF
          </span>
        )}

      </div>
      <div className="p-3 flex-1 flex flex-col justify-between space-y-1.5">
        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
          {product.name}
        </p>
        <div className="flex items-baseline gap-1.5">
          <span className="text-sm font-extrabold text-slate-900 dark:text-white">₹{price ?? 0}</span>
          {mrp > price && (
            <span className="text-[11px] text-slate-400 line-through">₹{mrp}</span>
          )}
        </div>
        {offerName && (
          <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate">
            {offerName}
          </p>
        )}
        <ProductCardActions product={product} onView={onSelect} />
      </div>
    </div>
  );
}

function CategoryCard({ category, onSelect }) {
  const imgSrc = getMediaUrl(category.coverImage);
  return (
    <button
      type="button"
      onClick={() => onSelect?.(category._id)}
      className="text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3 shadow-xs hover:shadow-md transition-all flex flex-col items-center gap-2 group"
    >
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={category.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <Shapes className="w-7 h-7 text-sky-500" />
        )}
      </div>
      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-2">
        {category.name}
      </span>
    </button>
  );
}

const STOREFRONT_CACHE_KEY = 'bd_cached_storefront_homepage';

function readCachedStorefrontHomepage() {
  try {
    const raw = localStorage.getItem(STOREFRONT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedStorefrontHomepage(data) {
  try {
    if (data && typeof data === 'object') {
      localStorage.setItem(STOREFRONT_CACHE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export default function HomepageRenderer({
  previewHomepageId = '',
  onExitPreview,
  onNavigate,
  onSelectProduct,
  onSelectCategory,
  fallbackContent,
}) {
  const { location } = useDeliveryLocation();
  const initialCached = !previewHomepageId ? readCachedStorefrontHomepage() : null;
  const [loading, setLoading] = useState(!initialCached);
  const [homepage, setHomepage] = useState(initialCached);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      const cached = !previewHomepageId ? readCachedStorefrontHomepage() : null;
      if (!cached) {
        setLoading(true);
      }
      setErrorMsg('');
      try {
        const res = await apiClient.get('/api/homepages/storefront', {
          params: {
            state: location?.state || '',
            district: location?.district || location?.city || location?.label || '',
            city: location?.city || '',
            pincode: location?.pincode || '',
            previewId: previewHomepageId || '',
          },
        });
        if (!active) return;
        const fresh = res.data?.data || null;
        if (fresh) {
          setHomepage(fresh);
          if (!previewHomepageId) {
            writeCachedStorefrontHomepage(fresh);
          }
        } else if (cached) {
          setHomepage(cached);
        } else {
          setHomepage(null);
        }
      } catch (err) {
        if (!active) return;
        if (cached) {
          setHomepage(cached);
          setErrorMsg('');
        } else {
          setHomepage(null);
          setErrorMsg(err.response?.data?.message || 'Failed to load storefront homepage.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [location?.state, location?.district, location?.city, location?.label, location?.pincode, previewHomepageId]);

  const handleOpenLink = (url, openInNewTab = false) => {
    if (!url) return;
    if (openInNewTab || url.startsWith('http://') || url.startsWith('https://')) {
      window.open(url, openInNewTab ? '_blank' : '_self', 'noopener,noreferrer');
      return;
    }
    const clean = url.replace(/^#/, '');
    if (onNavigate) {
      onNavigate(clean);
    } else {
      window.location.hash = `#${clean}`;
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
        <RefreshCw className="w-6 h-6 text-sky-500 animate-spin" />
        <span className="text-xs font-semibold">Loading storefront...</span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="max-w-xl mx-auto my-10 p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-center space-y-3">
        <p className="text-sm font-bold text-rose-700 dark:text-rose-300">{errorMsg}</p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
          >
            Retry
          </button>
          {previewHomepageId && onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
            >
              Exit Preview
            </button>
          )}
        </div>
      </div>
    );
  }

  // If no dynamic homepage is configured for this location (and not in preview mode)
  if (!homepage) {
    if (fallbackContent) return fallbackContent;
    return (
      <div className="mx-3 md:mx-0 my-8 p-10 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
          No active homepage configured for this location yet.
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Administrators, SPMs, or DPMs can create and publish a homepage from Dashboard → Homepage Management.
        </p>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-xs"
          >
            <span>Browse Categories</span>
          </button>
        )}
      </div>
    );
  }

  const widgets = Array.isArray(homepage.widgets) ? homepage.widgets : [];

  return (
    <div className="relative">
      {homepage.dynamicBackground && (
        <DynamicHomepageBackground backgroundKey={homepage.dynamicBackground} variant="full" />
      )}
      <div className="relative z-10 space-y-4 md:space-y-6">
      {/* Preview Banner */}
      {previewHomepageId && (
        <div className="mx-3 md:mx-0 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <Eye className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>Preview Mode:</strong> {homepage.title} ({homepage.scope?.toUpperCase()}
              {homepage.district ? ` • ${homepage.district}, ${homepage.state}` : homepage.state ? ` • ${homepage.state}` : ''})
              {' • '}Status: <strong className="capitalize">{homepage.status}</strong>
            </span>
          </div>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit Preview</span>
            </button>
          )}
        </div>
      )}

      {widgets.length === 0 ? (
        <div className="mx-3 md:mx-0 p-10 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
          This homepage does not have any widgets configured yet.
        </div>
      ) : (
        widgets.map((widget) => {
          const cfg = widget.config || {};

          if (widget.type === 'text') {
            const parsedStyle = parseInlineCss(cfg.cssStyle);
            return (
              <section key={widget.id} className="px-3 md:px-0">
                <div
                  className={`text-slate-900 dark:text-white ${cfg.cssClass || ''}`}
                  style={{
                    fontSize: cfg.fontSize || undefined,
                    color: cfg.fontColor || undefined,
                    ...parsedStyle,
                  }}
                >
                  {cfg.text}
                </div>
              </section>
            );
          }

          if (widget.type === 'banner') {
            const imgSrc = getMediaUrl(cfg.imageUrl || cfg.mediaId);
            if (!imgSrc) return null;
            return (
              <section key={widget.id} className="px-3 md:px-0">
                <div
                  onClick={() => cfg.linkUrl && handleOpenLink(cfg.linkUrl)}
                  className={`rounded-2xl md:rounded-3xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-sm ${
                    cfg.linkUrl ? 'cursor-pointer hover:opacity-95 transition-opacity' : ''
                  }`}
                >
                  <img
                    src={imgSrc}
                    alt={cfg.altText || 'Promotional banner'}
                    className="w-full max-h-[420px] object-cover"
                  />
                </div>
              </section>
            );
          }

          if (widget.type === 'slider') {
            return <SliderWidget key={widget.id} widget={widget} onOpenLink={handleOpenLink} />;
          }

          if (widget.type === 'horizontal_list') {
            const items = widget.resolvedItems || [];
            if (items.length === 0) return null;
            const isCategory = cfg.entityType === 'category';
            return (
              <section key={widget.id} className="px-3 md:px-0 space-y-3">
                {cfg.title && (
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    {cfg.title}
                  </h3>
                )}
                <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x pb-1">
                  {items.map((item) => (
                    <div
                      key={item._id}
                      className={`snap-start shrink-0 ${
                        isCategory ? 'w-32 sm:w-36' : 'w-44 sm:w-52'
                      }`}
                    >
                      {isCategory ? (
                        <CategoryCard category={item} onSelect={onSelectCategory} />
                      ) : (
                        <ProductCard product={item} onSelect={onSelectProduct} />
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (widget.type === 'vertical_list') {
            const items = widget.resolvedItems || [];
            if (items.length === 0) return null;
            const isCategory = cfg.entityType === 'category';
            return (
              <section key={widget.id} className="px-3 md:px-0 space-y-3">
                {cfg.title && (
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    {cfg.title}
                  </h3>
                )}
                <div
                  className={`grid gap-3 md:gap-4 ${
                    isCategory
                      ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6'
                      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                  }`}
                >
                  {items.map((item) =>
                    isCategory ? (
                      <CategoryCard key={item._id} category={item} onSelect={onSelectCategory} />
                    ) : (
                      <ProductCard key={item._id} product={item} onSelect={onSelectProduct} />
                    )
                  )}
                </div>
              </section>
            );
          }

          if (widget.type === 'sellers') {
            const sellers = widget.resolvedItems || [];
            if (sellers.length === 0) return null;
            return (
              <section key={widget.id} className="px-3 md:px-0 space-y-3">
                {cfg.title && (
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    {cfg.title}
                  </h3>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4">
                  {sellers.map((seller) => {
                    const locText = [seller.city, seller.district, seller.state].filter(Boolean).join(', ');
                    return (
                      <button
                        key={seller._id}
                        type="button"
                        onClick={() => handleOpenLink(`seller/${seller._id}`)}
                        className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs hover:shadow-md hover:border-sky-500/50 transition-all flex flex-col gap-2.5 group"
                      >
                        <div className="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <Store className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                            {seller.businessName || seller.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {seller.name}
                          </p>
                          {locText && (
                            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1 pt-1 truncate">
                              <MapPin className="w-3 h-3 text-indigo-500 shrink-0" />
                              <span className="truncate">{locText}</span>
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (widget.type === 'hyperlink') {
            const parsedStyle = parseInlineCss(cfg.cssStyle);
            return (
              <section key={widget.id} className="px-3 md:px-0">
                <a
                  href={cfg.url || '#'}
                  target={cfg.openInNewTab ? '_blank' : undefined}
                  rel={cfg.openInNewTab ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (!cfg.openInNewTab && cfg.url && !cfg.url.startsWith('http')) {
                      e.preventDefault();
                      handleOpenLink(cfg.url);
                    }
                  }}
                  className={
                    cfg.cssClass ||
                    'inline-flex items-center gap-1.5 text-sm font-bold text-sky-600 dark:text-sky-400 hover:underline'
                  }
                  style={parsedStyle}
                >
                  <span>{cfg.text || cfg.url}</span>
                  {cfg.openInNewTab && <ExternalLink className="w-3.5 h-3.5" />}
                </a>
              </section>
            );
          }

          return null;
        })
      )}

      </div>
    </div>
  );
}
