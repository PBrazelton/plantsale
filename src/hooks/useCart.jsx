import { changeQuantity, withSaleMinimums } from '../lib/cart';
import { useCurrentSale } from './useCurrentSale';
import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useSite } from '../contexts/SiteContext';

const CartContext = createContext(null);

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
  const { sale } = useCurrentSale();
  const key = `cart-v2:${site?.id}:${sale?.id}`;
  return <SaleCart key={key} storageKey={key} sale={sale}>{children}</SaleCart>;
}

function SaleCart({ children, storageKey, sale }) {
  const [saved, setCart] = useState(() => loadCart(storageKey));
  const cart = useMemo(() => withSaleMinimums(saved, sale), [saved, sale]);
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(saved));
  }, [storageKey, saved]);

  const addToCart = useCallback((plant, delta) => {
    setCart(prev => changeQuantity(prev, plant, delta));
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
