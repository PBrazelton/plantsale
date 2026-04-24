import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const STORAGE_KEY = 'unity-plant-cart';

const CartContext = createContext(null);

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(loadCart);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  const addToCart = useCallback((plant, delta) => {
    setCart((prev) => {
      const key = plant.name || plant.n;
      const current = prev[key]?.quantity || 0;
      const next = current + delta;
      if (next <= 0) {
        const { [key]: _, ...rest } = prev;
        return rest;
      }
      return {
        ...prev,
        [key]: {
          plantId: plant.id || plant.plantId,
          salePlantId: plant.sale_plant_id || prev[key]?.salePlantId || null,
          name: key,
          commonName: plant.commonName || plant.common_name || key.split('(')[0].trim(),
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
