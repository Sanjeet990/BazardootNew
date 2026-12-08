import { useState, useEffect, useCallback } from 'react';
import {
  Package,
  Search,
  Zap,
  Tag,
  CheckCircle2,
  X,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Truck,
  ShieldCheck,
  Store,
} from 'lucide-react';
import apiClient from '../utils/apiClient';
import { useDeliveryLocation } from '../atoms/locationAtom';

export default function StorefrontCatalog({
  compact = false,
  initialCategoryId = '',
  sellerId = '',
  title = '',
  searchQuery = '',
  onSeeAll,
  onSelectProduct,
}) {
  const { location: deliveryLocation } = useDeliveryLocation();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState(initialCategoryId);
  const [search, setSearch] = useState(searchQuery);
  const [quickOnly, setQuickOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  // Selected product for storefront detail view
  const [activeProduct, setActiveProduct] = useState(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);

  useEffect(() => {
    setSearch(searchQuery);
    setPage(1);
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    apiClient
      .get('/api/products/storefront/categories')
      .then((res) => {
        if (active) setCategories(res.data?.data || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/products/storefront', {
        params: {
          page: compact ? 1 : page,
          limit: compact ? 8 : 15,
          search,
          categoryId: selectedCategoryId,
          sellerId,
          isQuickProduct: quickOnly ? 'true' : '',
          lat: deliveryLocation?.latitude ?? '',
          lng: deliveryLocation?.longitude ?? '',
        },
      });
      setProducts(res.data?.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [compact, page, search, selectedCategoryId, sellerId, quickOnly, deliveryLocation?.latitude, deliveryLocation?.longitude]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const openProductDetail = (product) => {
    if (onSelectProduct) {
      onSelectProduct(product);
    }
  };

  const getImageUrl = (coverImage) => {
    if (!coverImage) return '';
    if (coverImage.startsWith('http://') || coverImage.startsWith('https://') || coverImage.startsWith('/')) {
      return coverImage;
    }
    return `/api/media/${coverImage}/file`;
  };

  const renderProductDetailModal = () => {
    if (!activeProduct) return null;
    const hasVariants = activeProduct.hasVariants && Array.isArray(activeProduct.variants) && activeProduct.variants.length > 0;
    const activeVariant = hasVariants ? activeProduct.variants[selectedVariantIdx] || activeProduct.variants[0] : null;
    const baseMrp = activeVariant ? activeVariant.mrp : activeProduct.mrp;
    const baseSellingPrice = activeVariant ? activeVariant.sellingPrice : activeProduct.sellingPrice;
    const displayPrice = activeVariant ? (activeVariant.effectivePrice ?? activeVariant.offerPrice ?? activeVariant.sellingPrice) : (activeProduct.effectivePrice ?? activeProduct.offerPrice ?? activeProduct.sellingPrice);
    const displayMrp = baseMrp > displayPrice ? baseMrp : baseSellingPrice;
    const displayStock = activeVariant ? activeVariant.stockQuantity : activeProduct.stockQuantity;
    const displaySku = activeVariant?.sku || activeProduct.sku;
    const discountPct = displayMrp > 0 && displayPrice < displayMrp
      ? Math.round(((displayMrp - displayPrice) / displayMrp) * 100)
      : 0;
    const thumb = getImageUrl(activeVariant?.image || activeProduct.coverImage);

    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-sm"
        onClick={() => setActiveProduct(null)}
      >
        <div
          className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <button
              type="button"
              onClick={() => setActiveProduct(null)}
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-sky-600"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Products</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveProduct(null)}
              className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-5">
              {thumb ? (
                <img
                  src={thumb}
                  alt={activeProduct.name}
                  className="w-full aspect-square rounded-2xl object-cover border border-slate-200 dark:border-slate-800"
                />
              ) : (
                <div className="w-full aspect-square rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                  <Package className="w-16 h-16 opacity-50" />
                </div>
              )}
            </div>

            <div className="md:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeProduct.categoryId?.name && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {activeProduct.categoryId.name}
                  </span>
                )}
                {activeProduct.isQuickProduct && (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[11px] font-bold">
                    <Zap className="w-3 h-3" />
                    <span>Quick Delivery</span>
                  </span>
                )}
                {activeProduct.offerId?.name && (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                    <Tag className="w-3 h-3" />
                    <span>{activeProduct.offerId.name}</span>
                  </span>
                )}
              </div>

              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {activeProduct.name}
                </h2>
                {activeProduct.brand && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Brand: <strong className="text-slate-700 dark:text-slate-200">{activeProduct.brand}</strong>
                    {displaySku ? ` • SKU: ${displaySku}` : ''}
                  </p>
                )}
              </div>

              {/* Price */}
              <div className="flex items-baseline space-x-2.5">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  ₹{displayPrice}
                </span>
                {displayMrp > displayPrice && (
                  <>
                    <span className="text-sm line-through text-slate-400">₹{displayMrp}</span>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {discountPct}% OFF
                    </span>
                  </>
                )}
                <span className="text-[11px] text-slate-400">
                  ({activeProduct.isGstInclusive ? 'Incl.' : 'Excl.'} {activeProduct.gstRate || 0}% GST)
                </span>
              </div>

              {/* Variants Selector */}
              {hasVariants && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Select Variant
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.variants.map((v, idx) => {
                      const active = idx === selectedVariantIdx;
                      return (
                        <button
                          key={v._id || idx}
                          type="button"
                          onClick={() => setSelectedVariantIdx(idx)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left ${
                            active
                              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                          }`}
                        >
                          <div>{v.name}</div>
                          <div className={`text-[10px] ${active ? 'text-sky-100' : 'text-slate-400'}`}>
                            ₹{v.effectivePrice ?? v.offerPrice ?? v.sellingPrice} • {v.stockQuantity > 0 ? `${v.stockQuantity} in stock` : 'Out of stock'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeProduct.description || activeProduct.shortDescription}
              </p>

              {/* Seller & Shipping Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center space-x-2">
                  <Store className="w-4 h-4 text-sky-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {activeProduct.sellerId?.sellerStoreAddress?.businessName || activeProduct.sellerName}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {activeProduct.sellerDistrict}, {activeProduct.sellerState}
                    </p>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center space-x-2">
                  <Truck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      {activeProduct.isFreeShipping || !activeProduct.shippingCharge
                        ? 'Free Shipping'
                        : `Shipping: ₹${activeProduct.shippingCharge}`}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {displayStock > 0 ? `${displayStock} available` : 'Out of stock'}
                      {activeProduct.isCodAvailable ? ' • COD Available' : ''}
                    </p>
                  </div>
                </div>
              </div>

              {activeProduct.highlights?.length > 0 && (
                <div className="pt-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Highlights
                  </p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {activeProduct.highlights.map((h, i) => (
                      <li key={i} className="flex items-center space-x-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeProduct.specifications?.length > 0 && (
                <div className="pt-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Specifications
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {activeProduct.specifications.map((s, i) => (
                      <div key={i} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40">
                        <span className="text-slate-400">{s.key}: </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{s.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center space-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-sky-500" />
                <span>
                  {activeProduct.isReturnable
                    ? `${activeProduct.returnWindowDays}-day return policy`
                    : 'Non-returnable'}
                  {activeProduct.warrantyPeriod ? ` • ${activeProduct.warrantyPeriod}` : ''}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="bg-white dark:bg-slate-900 md:rounded-2xl md:border md:border-slate-200 md:dark:border-slate-800 px-3 py-3.5 md:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] md:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            {title || (compact ? 'Explore Products' : 'All Products')}
          </h3>
          <p className="text-[11px] md:text-xs text-slate-500 dark:text-slate-400">
            Approved products from verified local & regional sellers
          </p>
        </div>

        {compact && onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="text-[12px] font-semibold text-sky-600 dark:text-sky-400 inline-flex items-center self-start sm:self-auto"
          >
            <span>See all</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filters (full mode) */}
      {!compact && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search products, brands, tags..."
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-sm text-slate-800 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setQuickOnly((q) => !q);
                setPage(1);
              }}
              className={`inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                quickOnly
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Quick Products</span>
            </button>
          </div>

          {categories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId('');
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors ${
                  !selectedCategoryId
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                All Categories
              </button>
              {categories.map((c) => (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(c._id);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors ${
                    selectedCategoryId === c._id
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Products Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-500" />
          Loading products...
        </div>
      ) : products.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">
          <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
          No products found.
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-4">
          {products.map((item) => {
            const thumb = getImageUrl(item.coverImage);
            const hasVariants = item.hasVariants && item.variants?.length > 0;
            const itemPrice = item.effectivePrice ?? item.offerPrice ?? item.sellingPrice;
            const discountPct =
              item.mrp > itemPrice
                ? Math.round(((item.mrp - itemPrice) / item.mrp) * 100)
                : 0;
            const offerApplied = Boolean(item.offerApplied || itemPrice < (item.sellingPrice ?? itemPrice));
            const offer = item.offerId && typeof item.offerId === 'object' ? item.offerId : null;
            const offerName = offerApplied ? (offer?.name || '') : '';

            return (
              <button
                key={item._id}
                type="button"
                onClick={() => openProductDetail(item)}
                className="text-left rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 md:p-3 flex flex-col justify-between hover:border-sky-400 dark:hover:border-sky-700 transition-colors"
              >
                <div className="w-full h-28 md:h-36 rounded-lg bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center relative mb-2.5 overflow-hidden">
                  {thumb ? (
                    <img src={thumb} alt={item.name} className="w-full h-full object-cover" />
                  ) : (
                    <Package className="w-9 h-9 text-slate-400" />
                  )}
                  {discountPct > 0 && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">
                      {discountPct}% OFF
                    </span>
                  )}

                  {item.isQuickProduct && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-600 text-white inline-flex items-center space-x-0.5">
                      <Zap className="w-2.5 h-2.5" />
                      <span>Quick</span>
                    </span>
                  )}
                  {hasVariants && (
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-violet-600/90 text-white">
                      {item.variants.length} variants
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                    {item.categoryId?.name || item.brand || 'Product'}
                  </p>
                  <h4 className="text-[13px] md:text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                    {item.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.sellerId?.sellerStoreAddress?.businessName || item.sellerName}
                  </p>
                  <div className="pt-1 flex items-baseline space-x-1.5">
                    <span className="text-sm md:text-base font-extrabold text-slate-900 dark:text-white">
                      ₹{itemPrice}
                    </span>
                    {item.mrp > itemPrice && (
                      <span className="text-[11px] line-through text-slate-400">₹{item.mrp}</span>
                    )}
                  </div>
                  {offerName && (
                    <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate">{offerName}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Pagination (full mode) */}
      {!compact && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} products)
          </span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
