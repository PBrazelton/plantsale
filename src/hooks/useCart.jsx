import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useSite } from '../contexts/SiteContext';

const CartContext = createContext(null);

// Cart storage is scoped per tenant — with multiple sites on one origin
// (local dev especially), carts must not bleed across storefronts.
// (The pre-v3 key was 'unity-plant-cart'; old carts are simply orphaned.)
function storageKey(site) {
  return site?.slug ? `plant-cart-${site.slug}` : 'plant-cart';
}

function loadCart(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function CartProvider({ children }) {
  const { site } = useSite();
  const key = storageKey(site);
  const [cart, setCart] = useState(() => loadCart(key));

  // Re-load when the tenant changes (e.g. ?site= switch without reload).
  useEffect(() => {
    setCart(loadCart(key));
  }, [key]);

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(cart));
  }, [key, cart]);

  const addToCart = useCallback((plant, delta) => {
    setCart((prev) => {
      const itemKey = plant.name || plant.n;
      const current = prev[itemKey]?.quantity || 0;
      const next = current + delta;
      if (next <= 0) {
        const { [itemKey]: _, ...rest } = prev;
        return rest;
      }
      return {
        ...prev,
        [itemKey]: {
          plantId: plant.id || plant.plantId,
          salePlantId: plant.sale_plant_id || prev[itemKey]?.salePlantId || null,
          name: itemKey,
          commonName: plant.commonName || plant.common_name || itemKey.split('(')[0].trim(),
          price: plant.price || plant.p,
          quantity: next,
        },
      };
    });
  }, []);

  const clearCart = useCallback(() => setCart({}), []);

  const cartCount = useMemo(
    () => Object.values(cart).reduce((s, i) => s + i.quantity, 0),
    [cart],
  );

  const cartTotal = useMemo(
    () => Object.values(cart).reduce((s, i) => s + i.quantity * i.price, 0),
    [cart],
  );

  const cartItems = useMemo(() => Object.values(cart), [cart]);

  return (
    <CartContext.Provider
      value={{ cart, addToCart, clearCart, cartCount, cartTotal, cartItems }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
