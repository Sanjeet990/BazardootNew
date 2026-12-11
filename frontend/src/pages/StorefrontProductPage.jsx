import { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Package,
  Zap,
  Tag,
  CheckCircle2,
  Truck,
  ShieldCheck,
  Store,
  ShoppingCart,
  ShoppingBag,
  RefreshCw,
  ChevronRight,
  Minus,
  Plus,
  RotateCcw,
  Star,
  MessageSquare,
  Send,
  CornerDownRight,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { useAuth } from '../atoms/authAtom';
import { useCart, getCartGroupKey } from '../atoms/cartAtom';
import { setPageMeta } from '../utils/seo';
import ProductCardActions from '../components/ProductCardActions';

export default function StorefrontProductPage({ productId, onBack, onSelectCategory, onSelectSeller, onSelectProduct, onGoToCart, onCheckoutGroup }) {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedImage, setSelectedImage] = useState('');
  const [quantity, setQuantity] = useState(1);

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewSummary, setReviewSummary] = useState({ total: 0, average: 0, counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
  const [newRating, setNewRating] = useState(5);
  const [newTitle, setNewTitle] = useState('');
  const [newComment, setNewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Recommendations state
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [youMayAlsoView, setYouMayAlsoView] = useState([]);

  const loadReviews = (prodId) => {
    if (!prodId) return;
    apiClient
      .get(`/api/reviews/product/${prodId}`)
      .then((res) => {
        setReviews(res.data?.data || []);
        if (res.data?.summary) setReviewSummary(res.data.summary);
      })
      .catch(() => {});
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .get(`/api/products/storefront/${encodeURIComponent(productId)}`)
      .then((res) => {
        if (!active) return;
        const p = res.data?.data || null;
        setProduct(p);
        setSelectedVariantIdx(0);
        setQuantity(p?.minOrderQuantity || 1);
        const firstVariant = p?.hasVariants && p?.variants?.[0] ? p.variants[0] : null;
        const firstVariantImg = firstVariant?.images?.[0] || firstVariant?.image || '';
        setSelectedImage(firstVariantImg || p?.coverImage || p?.images?.[0] || '');
        if (p) {
          loadReviews(p._id);
          apiClient
            .get(`/api/products/storefront/${encodeURIComponent(p._id)}/recommendations`)
            .then((recRes) => {
              if (!active) return;
              setRelatedProducts(recRes.data?.data?.relatedProducts || []);
              setYouMayAlsoView(recRes.data?.data?.youMayAlsoView || []);
            })
            .catch(() => {});
          setPageMeta({
            title: `Bazardoot - ${p.metaTitle || p.name}`,
            description: p.metaDescription || p.shortDescription || p.description || p.name,
            keywords: p.metaKeywords || (p.tags || []).join(', '),
          });
        }
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  const hasVariants = Boolean(
    product?.hasVariants && Array.isArray(product.variants) && product.variants.length > 0
  );
  const activeVariant = hasVariants ? product.variants[selectedVariantIdx] || product.variants[0] : null;

  // When switching variant, switch main image to that variant's default image if it has one
  useEffect(() => {
    if (!product) return;
    const vImg = activeVariant?.images?.[0] || activeVariant?.image || '';
    if (vImg) {
      setSelectedImage(vImg);
    } else if (product.coverImage) {
      setSelectedImage(product.coverImage);
    } else if (product.images?.[0]) {
      setSelectedImage(product.images[0]);
    } else {
      setSelectedImage('');
    }
  }, [selectedVariantIdx, product, activeVariant]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const list = [];
    // If active variant has its own images, show them first
    if (activeVariant) {
      const vImgs = Array.isArray(activeVariant.images) && activeVariant.images.length > 0
        ? activeVariant.images
        : activeVariant.image
        ? [activeVariant.image]
        : [];
      for (const img of vImgs) {
        if (img && !list.includes(img)) list.push(img);
      }
    }
    if (product.coverImage && !list.includes(product.coverImage)) {
      list.push(product.coverImage);
    }
    if (Array.isArray(product.images)) {
      for (const img of product.images) {
        if (img && !list.includes(img)) list.push(img);
      }
    }
    if (hasVariants) {
      for (const v of product.variants) {
        const vImgs = Array.isArray(v.images) && v.images.length > 0 ? v.images : v.image ? [v.image] : [];
        for (const img of vImgs) {
          if (img && !list.includes(img)) list.push(img);
        }
      }
    }
    return list;
  }, [product, activeVariant, hasVariants]);

  const getImageUrl = (img) => {
    if (!img) return '';
    if (img.startsWith('http://') || img.startsWith('https://') || img.startsWith('/')) {
      return img;
    }
    return `/api/media/${img}/file`;
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.warning('Please sign in to submit a rating and comment.');
      return;
    }
    if (!newComment.trim()) {
      toast.warning('Please enter a comment.');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await apiClient.post(`/api/reviews/product/${product._id}`, {
        rating: newRating,
        title: newTitle.trim(),
        comment: newComment.trim(),
      });
      toast.success(res.data?.message || 'Review submitted for approval.');
      setNewTitle('');
      setNewComment('');
      setNewRating(5);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 flex items-center justify-center text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-sky-500" />
        <span className="text-sm font-semibold">Loading product...</span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Package className="w-12 h-12 mx-auto text-slate-400" />
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Product Not Found</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          This product may have been removed or is currently unavailable.
        </p>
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

  const baseMrp = activeVariant ? activeVariant.mrp : product.mrp;
  const baseSellingPrice = activeVariant ? activeVariant.sellingPrice : product.sellingPrice;
  const displayPrice = activeVariant
    ? (activeVariant.effectivePrice ?? activeVariant.offerPrice ?? activeVariant.sellingPrice)
    : (product.effectivePrice ?? product.offerPrice ?? product.sellingPrice);
  const displayStock = activeVariant ? activeVariant.stockQuantity : product.stockQuantity;
  const tracksInventory = activeVariant ? (activeVariant.trackInventory !== false) : (product.trackInventory !== false);
  const outOfStock = tracksInventory && Number(displayStock) <= 0;
  const displaySku = activeVariant?.sku || product.sku;
  const offerApplied = displayPrice < baseSellingPrice;
  const referenceMrp = baseMrp > displayPrice ? baseMrp : (baseSellingPrice > displayPrice ? baseSellingPrice : baseMrp);
  const discountPct =
    referenceMrp > 0 && displayPrice < referenceMrp
      ? Math.round(((referenceMrp - displayPrice) / referenceMrp) * 100)
      : 0;
  const minQty = product.minOrderQuantity || 1;
  const maxQty = product.maxOrderQuantity > 0 ? Math.min(product.maxOrderQuantity, displayStock || 99) : displayStock || 99;

  const handleAddToCart = (buyNow = false) => {
    if (!product) return;
    if (outOfStock) {
      toast.error('This product is out of stock.');
      return;
    }
    const item = {
      productId: product._id,
      name: product.name,
      slug: product.slug,
      image: activeVariant?.images?.[0] || activeVariant?.image || product.coverImage || '',
      sellerId: product.sellerId?._id || product.sellerId,
      sellerName: product.sellerId?.sellerStoreAddress?.businessName || product.sellerName || 'Seller',
      isQuickProduct: Boolean(product.isQuickProduct),
      variantId: activeVariant ? String(activeVariant._id) : null,
      variantName: activeVariant ? activeVariant.name : '',
      mrp: referenceMrp || baseMrp,
      sellingPrice: displayPrice,
      gstRate: product.gstRate || 0,
      isGstInclusive: Boolean(product.isGstInclusive),
      isFreeShipping: Boolean(product.isFreeShipping),
      sellerShippingContribution: Number(product.sellerShippingContribution ?? product.shippingCharge ?? 0),
      weight: product.weight || 500,
      weightUnit: product.weightUnit || 'g',
      quantity,
      maxStock: displayStock || 99,
    };
    addToCart(item);
    if (buyNow) {
      onCheckoutGroup?.(getCartGroupKey(item));
    } else {
      toast.success('Added to cart!');
      onGoToCart?.();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6 space-y-6">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center space-x-1.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center space-x-1 font-bold text-slate-700 dark:text-slate-200 hover:text-sky-600"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          {product.categoryId?.name && (
            <>
              <button
                type="button"
                onClick={() => onSelectCategory?.(product.categoryId._id)}
                className="hover:text-sky-600 truncate"
              >
                {product.categoryId.name}
              </button>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </>
          )}
          <span className="text-slate-800 dark:text-slate-200 font-semibold truncate">{product.name}</span>
        </div>
      </div>

      {/* Main 3-Column Amazon-Style Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Image Gallery */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="w-full aspect-square rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-center overflow-hidden border border-slate-100 dark:border-slate-800 relative">
            {selectedImage ? (
              <img
                src={getImageUrl(selectedImage)}
                alt={product.name}
                className="w-full h-full object-contain"
              />
            ) : (
              <Package className="w-20 h-20 text-slate-300 dark:text-slate-600" />
            )}
            {discountPct > 0 && (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-extrabold shadow-sm">
                {discountPct}% OFF
              </span>
            )}
            {product.isQuickProduct && (
              <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-sky-600 text-white text-xs font-extrabold inline-flex items-center space-x-1 shadow-sm">
                <Zap className="w-3.5 h-3.5" />
                <span>Quick Delivery</span>
              </span>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {galleryImages.map((img, i) => (
                <button
                  key={img + i}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                    selectedImage === img
                      ? 'border-sky-600 ring-2 ring-sky-500/30'
                      : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img src={getImageUrl(img)} alt={`${product.name} ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Center: Product Info, Variants, Highlights, Specs */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {product.brand && (
                <span className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
                  {product.brand}
                </span>
              )}
              {product.offerId?.name && (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                  <Tag className="w-3 h-3" />
                  <span>{product.offerId.name}</span>
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">
              {product.name}
            </h1>

            {/* Rating Badge */}
            <div className="flex items-center space-x-2 text-xs">
              <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold">
                <span>{reviewSummary.average || '0.0'}</span>
                <Star className="w-3 h-3 fill-current" />
              </div>
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                {reviewSummary.total} {reviewSummary.total === 1 ? 'rating & review' : 'ratings & reviews'}
              </span>
              {displaySku && <span className="text-slate-400 font-mono">• SKU: {displaySku}</span>}
            </div>

            {/* Price Block */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
              <div className="flex items-baseline space-x-2.5">
                {discountPct > 0 && (
                  <span className="text-lg font-bold text-rose-600 dark:text-rose-400">-{discountPct}%</span>
                )}
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  ₹{displayPrice}
                </span>
              </div>
              {(referenceMrp > displayPrice || offerApplied) && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  M.R.P.: <span className="line-through">₹{referenceMrp}</span>
                  {offerApplied && baseMrp > baseSellingPrice && baseSellingPrice !== referenceMrp && (
                    <span className="ml-2">Price: <span className="line-through">₹{baseSellingPrice}</span></span>
                  )}
                  {offerApplied && <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-semibold">Offer applied</span>}
                </p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {product.isGstInclusive ? 'Inclusive of all taxes' : `Plus ${product.gstRate || 0}% GST`}
                {product.unitId?.unitName
                  ? ` • Pack: ${product.unitValue || 1} ${product.unitId.symbol || product.unitId.unitName}`
                  : ''}
              </p>
            </div>

            {/* Variants Selector */}
            {hasVariants && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Choose Variant: <span className="text-slate-900 dark:text-white">{activeVariant?.name}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v, idx) => {
                    const active = idx === selectedVariantIdx;
                    const vThumb = v.images?.[0] || v.image || '';
                    return (
                      <button
                        key={v._id || idx}
                        type="button"
                        onClick={() => setSelectedVariantIdx(idx)}
                        className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-600 ring-1 ring-sky-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                        }`}
                      >
                        {vThumb && (
                          <img
                            src={getImageUrl(vThumb)}
                            alt={v.name}
                            className="w-7 h-7 rounded-md object-cover shrink-0"
                          />
                        )}
                        <div>
                          <div>{v.name}</div>
                          <div className="text-[10px] font-semibold opacity-75">₹{v.effectivePrice ?? v.offerPrice ?? v.sellingPrice}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Highlights */}
            {product.highlights?.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  About this item
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {product.highlights.map((h, i) => (
                    <li key={i} className="flex items-start space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Description & Specifications */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            {(product.description || product.shortDescription) && (
              <div className="space-y-1.5">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Product Description</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {product.description || product.shortDescription}
                </p>
              </div>
            )}

            {product.specifications?.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Specifications</h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
                  {product.specifications.map((s, i) => (
                    <div key={i} className="grid grid-cols-2 bg-white dark:bg-slate-900 odd:bg-slate-50 dark:odd:bg-slate-800/40">
                      <div className="px-3 py-2 font-semibold text-slate-500 dark:text-slate-400">{s.key}</div>
                      <div className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">{s.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Buy Box */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 lg:sticky lg:top-20 shadow-sm">
          <div>
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">₹{displayPrice}</span>
            <p className="text-xs mt-1 font-semibold text-emerald-600 dark:text-emerald-400">
              {displayStock > 0 ? `In Stock (${displayStock} available)` : 'Currently Out of Stock'}
            </p>
          </div>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 border-y border-slate-100 dark:border-slate-800 py-3">
            <div className="flex items-start space-x-2">
              <Truck className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-200">
                  {product.isFreeShipping || !product.shippingCharge
                    ? 'FREE Delivery'
                    : `Shipping Charge: ₹${product.shippingCharge}`}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-2">
              <Store className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-200">
                  Sold by{' '}
                  <button
                    type="button"
                    onClick={() => onSelectSeller?.(product.sellerId?._id || product.sellerId)}
                    className="text-sky-600 dark:text-sky-400 hover:underline font-extrabold text-left"
                  >
                    {product.sellerId?.sellerStoreAddress?.businessName || product.sellerName}
                  </button>
                </p>
                <p className="text-[11px] text-slate-400">
                  {[product.sellerDistrict, product.sellerState].filter(Boolean).join(', ')}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-2">
              <RotateCcw className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-200">
                  {product.isReturnable ? `${product.returnWindowDays}-Day Returnable` : 'Non-Returnable'}
                </p>
                {product.warrantyPeriod && (
                  <p className="text-[11px] text-slate-400">{product.warrantyPeriod}</p>
                )}
              </div>
            </div>
          </div>

          {/* Quantity */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Quantity</span>
            <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(minQty, q - 1))}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-4 text-xs font-extrabold text-slate-900 dark:text-white">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => handleAddToCart(false)}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{outOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => handleAddToCart(true)}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold shadow-sm transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{outOfStock ? 'Out of Stock' : 'Buy Now'}</span>
            </button>
          </div>

          <div className="flex items-center space-x-2 text-[11px] text-slate-400 pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Secure transaction • Origin: {product.countryOfOrigin || 'India'}</span>
          </div>
        </div>
      </div>

      {/* Ratings & Comments Section */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <MessageSquare className="w-5 h-5 text-sky-500" />
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Customer Ratings & Comments
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Summary + Write Review */}
          <div className="lg:col-span-5 space-y-5">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center space-x-3">
                <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {reviewSummary.average || '0.0'}
                </span>
                <div>
                  <div className="flex items-center text-amber-500">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-4 h-4 ${s <= Math.round(reviewSummary.average) ? 'fill-current' : 'opacity-25'}`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Based on {reviewSummary.total} approved review(s)
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const cnt = reviewSummary.counts?.[star] || 0;
                  const pct = reviewSummary.total > 0 ? Math.round((cnt / reviewSummary.total) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center space-x-2 text-xs">
                      <span className="w-8 font-bold text-slate-600 dark:text-slate-300">{star} ★</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right text-slate-400">{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Submit Review Form */}
            <form
              onSubmit={handleSubmitReview}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Write a Review</h3>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Your Rating
                </label>
                <div className="flex items-center space-x-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setNewRating(s)}
                      className={`p-1 rounded-lg transition-colors ${
                        s <= newRating ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    >
                      <Star className="w-5 h-5 fill-current" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Review title (optional)"
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <textarea
                  rows={3}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Share your experience with this product..."
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              <button
                type="submit"
                disabled={submittingReview}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingReview ? 'Submitting...' : 'Submit Review'}</span>
              </button>
            </form>
          </div>

          {/* Right: Approved Reviews List */}
          <div className="lg:col-span-7 space-y-3">
            {reviews.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                No approved reviews yet. Be the first to review this product!
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev._id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex items-center space-x-0.5 px-2 py-0.5 rounded text-white text-[11px] font-bold ${rev.rating <= 2 ? "bg-red-600" : rev.rating <= 3 ? "bg-orange-500" : rev.rating < 4 ? "bg-yellow-500" : "bg-emerald-600"}`}>
                        <span>{rev.rating}</span>
                        <Star className="w-2.5 h-2.5 fill-current" />
                      </span>
                      {rev.title && (
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          {rev.title}
                        </h4>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{rev.comment}</p>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    By {rev.userId?.name || rev.userName}
                  </p>

                  {Array.isArray(rev.replies) && rev.replies.length > 0 && (
                    <div className="mt-2.5 ml-3 sm:ml-5 pl-3 border-l-2 border-sky-200 dark:border-sky-800 space-y-2">
                      {rev.replies.map((reply) => (
                        <div
                          key={reply._id}
                          className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-[10px] font-extrabold">
                              <CornerDownRight className="w-2.5 h-2.5" />
                              <span>{reply.roleLabel || 'Support'}</span>
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(reply.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {reply.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Related Products Section */}
      {relatedProducts.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Related Products
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                More items in {product.categoryId?.name || 'this category'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {relatedProducts.map((item) => {
              const thumb = getImageUrl(item.coverImage);
              const itemPrice = item.effectivePrice ?? item.offerPrice ?? item.sellingPrice;
              const itemMrp = item.mrp;
              const pct = itemMrp > itemPrice ? Math.round(((itemMrp - itemPrice) / itemMrp) * 100) : 0;
              return (
                <div
                  key={item._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onSelectProduct?.(item);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProduct?.(item);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="cursor-pointer text-left rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 md:p-3 flex flex-col justify-between hover:border-sky-400 dark:hover:border-sky-700 transition-colors"
                >
                  <div className="w-full h-28 md:h-36 rounded-lg bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center relative mb-2.5 overflow-hidden">
                    {thumb ? (
                      <img src={thumb} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-8 h-8 text-slate-400" />
                    )}
                    {pct > 0 && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">
                        {pct}% OFF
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
                    <div className="pt-1 flex items-baseline space-x-1.5">
                      <span className="text-sm md:text-base font-extrabold text-slate-900 dark:text-white">
                        ₹{item.sellingPrice}
                      </span>
                      {item.mrp > item.sellingPrice && (
                        <span className="text-[11px] line-through text-slate-400">₹{item.mrp}</span>
                      )}
                    </div>
                    <ProductCardActions
                      product={item}
                      onView={(p) => {
                        onSelectProduct?.(p);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* You May Also View Section */}
      {youMayAlsoView.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                You May Also View
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Popular picks across Bazardoot
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {youMayAlsoView.map((item) => {
              const thumb = getImageUrl(item.coverImage);
              const itemPrice = item.effectivePrice ?? item.offerPrice ?? item.sellingPrice;
              const itemMrp = item.mrp;
              const pct = itemMrp > itemPrice ? Math.round(((itemMrp - itemPrice) / itemMrp) * 100) : 0;
              return (
                <div
                  key={item._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onSelectProduct?.(item);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProduct?.(item);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="cursor-pointer text-left rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 md:p-3 flex flex-col justify-between hover:border-sky-400 dark:hover:border-sky-700 transition-colors"
                >
                  <div className="w-full h-28 md:h-36 rounded-lg bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center relative mb-2.5 overflow-hidden">
                    {thumb ? (
                      <img src={thumb} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-8 h-8 text-slate-400" />
                    )}
                    {pct > 0 && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">
                        {pct}% OFF
                      </span>
                    )}
                    {item.isQuickProduct && (
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-600 text-white inline-flex items-center space-x-0.5">
                        <Zap className="w-2.5 h-2.5" />
                        <span>Quick</span>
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
                    <div className="pt-1 flex items-baseline space-x-1.5">
                      <span className="text-sm md:text-base font-extrabold text-slate-900 dark:text-white">
                        ₹{item.sellingPrice}
                      </span>
                      {item.mrp > item.sellingPrice && (
                        <span className="text-[11px] line-through text-slate-400">₹{item.mrp}</span>
                      )}
                    </div>
                    <ProductCardActions
                      product={item}
                      onView={(p) => {
                        onSelectProduct?.(p);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
