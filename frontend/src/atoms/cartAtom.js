import { atom, useAtomState } from '@zedux/react';

const STORAGE_KEY = 'bd_cart';

function getInitialCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const cartAtom = atom('cart', {
  items: getInitialCart(),
});

function persistCart(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCartGroupKey(item) {
  return `${item.sellerId}__${item.isQuickProduct ? 'quick' : 'regular'}`;
}

export function useCart() {
  const [state, setState] = useAtomState(cartAtom);
  const items = state.items || [];

  const setItems = (nextItems) => {
    persistCart(nextItems);
    setState({ items: nextItems });
  };

  const addToCart = (newItem) => {
    const keyMatch = (it) =>
      String(it.productId) === String(newItem.productId) &&
      String(it.variantId || '') === String(newItem.variantId || '');

    const existing = items.find(keyMatch);
    let next;
    if (existing) {
      next = items.map((it) =>
        keyMatch(it)
          ? {
              ...it,
              quantity: Math.min(
                Number(newItem.maxStock || 999),
                (Number(it.quantity) || 1) + (Number(newItem.quantity) || 1)
              ),
            }
          : it
      );
    } else {
      next = [...items, { ...newItem, quantity: Math.max(1, Number(newItem.quantity) || 1) }];
    }
    setItems(next);
  };

  const updateQuantity = (productId, variantId, quantity) => {
    const q = Math.max(1, parseInt(quantity, 10) || 1);
    const next = items.map((it) =>
      String(it.productId) === String(productId) && String(it.variantId || '') === String(variantId || '')
        ? { ...it, quantity: Math.min(Number(it.maxStock || 999), q) }
        : it
    );
    setItems(next);
  };

  const removeFromCart = (productId, variantId) => {
    const next = items.filter(
      (it) =>
        !(
          String(it.productId) === String(productId) &&
          String(it.variantId || '') === String(variantId || '')
        )
    );
    setItems(next);
  };

  const clearGroup = (groupKey) => {
    const next = items.filter((it) => getCartGroupKey(it) !== groupKey);
    setItems(next);
  };

  const clearCart = () => setItems([]);

  // Group items by (sellerId, isQuickProduct)
  const groupedMap = new Map();
  for (const item of items) {
    const gk = getCartGroupKey(item);
    if (!groupedMap.has(gk)) {
      groupedMap.set(gk, {
        groupKey: gk,
        sellerId: item.sellerId,
        sellerName: item.sellerName || 'Seller',
        isQuickProduct: Boolean(item.isQuickProduct),
        items: [],
      });
    }
    groupedMap.get(gk).items.push(item);
  }
  const groups = Array.from(groupedMap.values());
  const totalCount = items.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);

  return {
    items,
    groups,
    totalCount,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearGroup,
    clearCart,
  };
}
