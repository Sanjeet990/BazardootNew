import { Eye, ShoppingCart, Plus, Check } from 'lucide-react';
import { toast } from 'react-toastify';
import { useCart } from '../atoms/cartAtom';

export default function ProductCardActions({ product, onView }) {
  const { items, addToCart } = useCart();

  const hasVariants =
    Boolean(product?.hasVariants) && Array.isArray(product?.variants) && product.variants.length > 0;
  const activeVariant = hasVariants
    ? product.variants.find((v) => Number(v.stockQuantity ?? 0) > 0) || product.variants[0]
    : null;

  const trackInv = product?.trackInventory !== false;
  const hasStockField = activeVariant
    ? activeVariant.stockQuantity !== undefined && activeVariant.stockQuantity !== null
    : product?.stockQuantity !== undefined && product?.stockQuantity !== null;
  const displayStock = activeVariant
    ? Number(activeVariant.stockQuantity ?? 0)
    : Number(product?.stockQuantity ?? 0);
  const outOfStock = trackInv && hasStockField && displayStock <= 0;

  const baseMrp = Number(activeVariant ? activeVariant.mrp : product?.mrp || 0);
  const basePrice = Number(activeVariant ? activeVariant.sellingPrice : product?.sellingPrice || 0);
  const displayPrice = Number(
    activeVariant
      ? activeVariant.effectivePrice ?? activeVariant.offerPrice ?? activeVariant.sellingPrice
      : product?.effectivePrice ?? product?.offerPrice ?? product?.sellingPrice ?? 0
  );
  const referenceMrp = baseMrp > displayPrice ? baseMrp : basePrice;

  const cartItem = items.find(
    (it) =>
      String(it.productId) === String(product?._id) &&
      String(it.variantId || '') === String(activeVariant ? activeVariant._id : '')
  );
  const inCartQty = Number(cartItem?.quantity || 0);

  const handleAddToCart = (e) => {
    e.stopPropagation();
    if (outOfStock) {
      toast.warning('This product is currently out of stock.');
      return;
    }
    addToCart({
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
      quantity: 1,
      maxStock: hasStockField ? displayStock : 99,
    });
    toast.success(`${product.name} added to cart!`, { toastId: `cart-add-${product._id}` });
  };

  const handleView = (e) => {
    e.stopPropagation();
    onView?.(product);
  };

  return (
    <div className="flex items-center gap-1.5 pt-2.5 mt-auto">
      <button
        type="button"
        onClick={handleView}
        title="View Product"
        aria-label="View Product"
        className="w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-sky-950/60 hover:text-sky-600 dark:hover:text-sky-400 hover:border-sky-300 dark:hover:border-sky-700 transition-all active:scale-95"
      >
        <Eye className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        disabled={outOfStock}
        onClick={handleAddToCart}
        className={`flex-1 h-8 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-[11px] font-bold transition-all active:scale-[0.98] ${
          outOfStock
            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed'
            : inCartQty > 0
            ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-600/20'
            : 'bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white shadow-sm shadow-sky-600/20'
        }`}
      >
        {outOfStock ? (
          <span>Out of Stock</span>
        ) : inCartQty > 0 ? (
          <>
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">In Cart ({inCartQty})</span>
            <Plus className="w-3 h-3 shrink-0 opacity-90" />
          </>
        ) : (
          <>
            <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Add to Cart</span>
          </>
        )}
      </button>
    </div>
  );
}
