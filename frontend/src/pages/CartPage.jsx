import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  Zap,
  Store,
  ArrowRight,
  Package,
  ArrowLeft,
} from 'lucide-react';
import { useCart } from '../atoms/cartAtom';
import { useAuth } from '../atoms/authAtom';
import { setPageMeta } from '../utils/seo';
import { useEffect } from 'react';
import { toast } from 'react-toastify';

export default function CartPage({ onBackToStore, onCheckoutGroup, onSelectProduct, onRequireLogin }) {
  const { groups, totalCount, updateQuantity, removeFromCart, clearGroup } = useCart();
  const { user } = useAuth();

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Shopping Cart',
      description: 'Review your shopping cart items grouped by seller and checkout.',
      keywords: 'bazardoot, shopping cart, checkout',
    });
  }, []);

  const getImageUrl = (img) => {
    if (!img) return '';
    if (img.startsWith('http://') || img.startsWith('https://') || img.startsWith('/')) return img;
    return `/api/media/${img}/file`;
  };

  const handleCheckoutClick = (groupKey) => {
    if (!user) {
      toast.info('Please sign in to proceed to checkout.');
      onRequireLogin?.();
      return;
    }
    onCheckoutGroup?.(groupKey);
  };

  if (groups.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Your Bazardoot Cart is empty</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Explore approved products from local & regional sellers and add items to your cart.
        </p>
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Continue Shopping</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            Shopping Cart ({totalCount} {totalCount === 1 ? 'item' : 'items'})
          </h1>
          {groups.length > 1 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Items from different sellers (or Quick vs Regular delivery) are grouped into separate checkouts.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center space-x-1.5 text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline self-start sm:self-auto"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Continue Shopping</span>
        </button>
      </div>

      <div className="space-y-5">
        {groups.map((group) => {
          const groupSubtotal = group.items.reduce(
            (sum, it) => sum + Number(it.sellingPrice || 0) * Number(it.quantity || 1),
            0
          );

          return (
            <div
              key={group.groupKey}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
            >
              {/* Seller Group Header */}
              <div className="px-4 sm:px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2.5">
                  <Store className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {group.sellerName}
                  </span>
                  {group.isQuickProduct ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                      <Zap className="w-3 h-3" />
                      <span>Quick Delivery Order</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                      Standard Order
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => clearGroup(group.groupKey)}
                  className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  Clear Group
                </button>
              </div>

              {/* Group Items + Checkout Box */}
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-8 divide-y divide-slate-100 dark:divide-slate-800">
                  {group.items.map((item) => {
                    const thumb = getImageUrl(item.image);
                    return (
                      <div
                        key={`${item.productId}-${item.variantId || 'base'}`}
                        className="p-4 sm:p-5 flex items-start gap-4"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProduct?.({ _id: item.productId, slug: item.slug })}
                          className="w-20 h-20 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center"
                        >
                          {thumb ? (
                            <img src={thumb} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-7 h-7 text-slate-400" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectProduct?.({ _id: item.productId, slug: item.slug })}
                            className="text-sm font-bold text-slate-900 dark:text-white hover:text-sky-600 text-left line-clamp-2"
                          >
                            {item.name}
                          </button>

                          {item.variantName && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Variant: <strong className="text-slate-700 dark:text-slate-200">{item.variantName}</strong>
                            </p>
                          )}

                          <div className="flex items-baseline space-x-2">
                            <span className="text-base font-extrabold text-slate-900 dark:text-white">
                              ₹{item.sellingPrice}
                            </span>
                            {item.mrp > item.sellingPrice && (
                              <span className="text-xs line-through text-slate-400">₹{item.mrp}</span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(item.productId, item.variantId, Math.max(1, item.quantity - 1))
                                }
                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-3 text-xs font-extrabold">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(item.productId, item.variantId, item.quantity + 1)
                                }
                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(item.productId, item.variantId)}
                              className="inline-flex items-center space-x-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                            ₹{Math.round(item.sellingPrice * item.quantity * 100) / 100}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Group Checkout Summary */}
                <div className="lg:col-span-4 p-5 bg-slate-50/70 dark:bg-slate-800/30 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Group Subtotal ({group.items.reduce((s, i) => s + i.quantity, 0)} items)
                    </p>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      ₹{Math.round(groupSubtotal * 100) / 100}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Offers, coupons, and shipping will be calculated at checkout.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCheckoutClick(group.groupKey)}
                    className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-sm transition-colors flex items-center justify-center space-x-2"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
