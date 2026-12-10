import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  MapPin,
  Package,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Zap,
  Tag,
  X,
} from 'lucide-react';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import ProductCardActions from '../components/ProductCardActions';

export default function SearchPage({ query = '', deliveryLocation = null, onSelectProduct }) {
  const [searchInput, setSearchInput] = useState(query || '');
  const [search, setSearch] = useState(query || '');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [quickOnly, setQuickOnly] = useState(false);
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState('distance');

  useEffect(() => {
    setSearchInput(query || '');
    setSearch(query || '');
    setPage(1);
  }, [query]);

  useEffect(() => {
    setPageMeta({
      title: search ? `Bazardoot - Search: ${search}` : 'Bazardoot - Search Products',
      description: search ? `Search results for ${search} on Bazardoot.` : 'Search products on Bazardoot.',
      keywords: `bazardoot, search, products, ${search || 'shopping'}`,
    });
  }, [search]);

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
      const params = {
        page,
        limit: 15,
        search,
        categoryId,
        brand,
        isQuickProduct: quickOnly ? 'true' : '',
        inStock: inStock ? 'true' : '',
        sort,
      };
      if (minPrice !== '') params.minPrice = minPrice;
      if (maxPrice !== '') params.maxPrice = maxPrice;
      if (deliveryLocation?.latitude != null && deliveryLocation?.longitude != null) {
        params.lat = deliveryLocation.latitude;
        params.lng = deliveryLocation.longitude;
      }
      const res = await apiClient.get('/api/products/storefront', { params });
      setProducts(res.data?.data || []);
      if (res.data?.pagination) setPagination(res.data.pagination);
      if (Array.isArray(res.data?.filters?.brands)) setBrands(res.data.filters.brands);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryId, brand, minPrice, maxPrice, quickOnly, inStock, sort, deliveryLocation?.latitude, deliveryLocation?.longitude]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const getImageUrl = (coverImage) => {
    if (!coverImage) return '';
    if (coverImage.startsWith('http://') || coverImage.startsWith('https://') || coverImage.startsWith('/')) return coverImage;
    return `/api/media/${coverImage}/file`;
  };

  const activeFilterCount = [categoryId, brand, minPrice, maxPrice, quickOnly ? '1' : '', inStock ? '1' : ''].filter(Boolean).length;

  const clearFilters = () => {
    setCategoryId('');
    setBrand('');
    setMinPrice('');
    setMaxPrice('');
    setQuickOnly(false);
    setInStock(false);
    setPage(1);
  };

  const locationLabel = useMemo(() => {
    if (!deliveryLocation) return '';
    return [deliveryLocation.label || deliveryLocation.city, deliveryLocation.pincode].filter(Boolean).join(' ');
  }, [deliveryLocation]);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6 space-y-4">
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Search Results</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {search ? <>Showing results for <span className="font-semibold text-slate-800 dark:text-slate-200">"{search}"</span></> : 'Browse all products'}
              {locationLabel ? <span> • Near <span className="font-semibold text-sky-600 dark:text-sky-400">{locationLabel}</span></span> : null}
            </p>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-sky-500" />
            <span>{locationLabel ? 'Sorted by nearest sellers first' : 'Set location to see nearest products first'}</span>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="relative"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products, brands, categories..."
            className="w-full bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-200 pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-500"
          />
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Filters */}
        <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <SlidersHorizontal className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Filters</h2>
              {activeFilterCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">{activeFilterCount}</span>
              )}
            </div>
            {activeFilterCount > 0 && (
              <button type="button" onClick={clearFilters} className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline">Clear</button>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Category</label>
            <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }} className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500">
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Brand</label>
            <select value={brand} onChange={(e) => { setBrand(e.target.value); setPage(1); }} className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500">
              <option value="">All Brands</option>
              {brands.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Price Range</label>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="0" value={minPrice} onChange={(e) => { setMinPrice(e.target.value); setPage(1); }} placeholder="Min" className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500" />
              <input type="number" min="0" value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }} placeholder="Max" className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500" />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={quickOnly} onChange={(e) => { setQuickOnly(e.target.checked); setPage(1); }} className="rounded border-slate-300 text-sky-600 focus:ring-sky-500" />
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Quick Delivery only</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={inStock} onChange={(e) => { setInStock(e.target.checked); setPage(1); }} className="rounded border-slate-300 text-sky-600 focus:ring-sky-500" />
              <Package className="w-3.5 h-3.5 text-emerald-500" />
              <span>In stock only</span>
            </label>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-3">Sort By</label>
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500">
              <option value="distance">Nearest First</option>
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </aside>

        {/* Results */}
        <section className="lg:col-span-9 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{loading ? 'Searching...' : `${pagination.total} product${pagination.total === 1 ? '' : 's'} found`}</span>
            {search && (
              <button type="button" onClick={() => { setSearchInput(''); setSearch(''); setPage(1); }} className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold hover:underline">
                <X className="w-3.5 h-3.5" /><span>Clear search</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-sky-500" />
              Loading products...
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
              <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
              No products found. Try a different search or filters.
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 md:gap-4">
              {products.map((item) => {
                const thumb = getImageUrl(item.coverImage);
                const itemPrice = item.effectivePrice ?? item.offerPrice ?? item.sellingPrice;
                const discountPct = item.mrp > itemPrice ? Math.round(((item.mrp - itemPrice) / item.mrp) * 100) : 0;
                const offerApplied = Boolean(item.offerApplied || itemPrice < (item.sellingPrice ?? itemPrice));
                const offer = item.offerId && typeof item.offerId === 'object' ? item.offerId : null;
                const offerName = offerApplied ? (offer?.name || '') : '';
                const dist = typeof item.distanceKm === 'number' ? item.distanceKm : null;
                return (
                  <div
                    key={item._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectProduct?.(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectProduct?.(item);
                      }
                    }}
                    className="cursor-pointer text-left rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 md:p-3 flex flex-col justify-between hover:border-sky-400 dark:hover:border-sky-700 transition-colors"
                  >
                    <div className="w-full h-28 md:h-36 rounded-lg bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center relative mb-2.5 overflow-hidden">
                      {thumb ? <img src={thumb} alt={item.name} className="w-full h-full object-cover" /> : <Package className="w-9 h-9 text-slate-400" />}
                      {discountPct > 0 && <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">{discountPct}% OFF</span>}

                      {item.isQuickProduct && <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-600 text-white inline-flex items-center gap-0.5"><Zap className="w-2.5 h-2.5" /><span>Quick</span></span>}
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">{item.categoryId?.name || item.brand || 'Product'}</p>
                      <h3 className="text-[13px] md:text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">{item.name}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.sellerId?.sellerStoreAddress?.businessName || item.sellerName || ''}</p>
                      <div className="pt-1 flex items-baseline space-x-1.5">
                        <span className="text-sm md:text-base font-extrabold text-slate-900 dark:text-white">₹{itemPrice}</span>
                        {item.mrp > itemPrice && <span className="text-[11px] line-through text-slate-400">₹{item.mrp}</span>}
                      </div>
                      {offerName && <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate">{offerName}</p>}
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        {dist != null ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"><MapPin className="w-3 h-3" />{dist < 1 ? `${Math.round(dist * 1000)} m` : `${dist.toFixed(1)} km`} away</span>
                        ) : <span className="text-[10px] text-slate-400">{item.sellerId?.sellerStoreAddress?.city || ''}</span>}
                        {item.offerId?.name ? <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400 truncate"><Tag className="w-3 h-3" /><span className="truncate">{item.offerId.name}</span></span> : null}
                      </div>
                      <ProductCardActions product={item} onView={onSelectProduct} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!loading && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} products)</span>
              <div className="flex items-center space-x-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
                <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
