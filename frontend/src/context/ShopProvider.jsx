import { useState, useEffect } from 'react';
import signatureBowls from '../data/signatureBowls';
import { ShopContext } from './ShopContext';

export const ShopProvider = ({ children }) => {
  const [favorites, setFavorites] = useState(() => {
    try {
      const stored = localStorage.getItem('farsly_favorites');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [cart, setCart] = useState(() => {
    try {
      const stored = localStorage.getItem('farsly_cart');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [appliedPromo, setAppliedPromo] = useState(() => {
    try {
      const stored = localStorage.getItem('farsly_promo');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem('farsly_favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem('farsly_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (appliedPromo) {
      localStorage.setItem('farsly_promo', JSON.stringify(appliedPromo));
    } else {
      localStorage.removeItem('farsly_promo');
    }
  }, [appliedPromo]);

  // --- Favorites Logic ---
  const isFavorite = (id) => favorites.some((fav) => fav.id === id);

  const toggleFavorite = (item) => {
    setFavorites((prev) => {
      if (prev.some((fav) => fav.id === item.id)) {
        return prev.filter((fav) => fav.id !== item.id);
      }
      return [...prev, item];
    });
  };

  // --- Cart Logic ---
  const addToCart = (item, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((cartItem) => cartItem.id === item.id);
      if (existing) {
        return prev.map((cartItem) =>
          cartItem.id === item.id
            ? { ...cartItem, quantity: cartItem.quantity + quantity }
            : cartItem
        );
      }
      return [...prev, { ...item, quantity }];
    });
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((cartItem) => cartItem.id !== id));
  };

  const increaseQuantity = (id) => {
    setCart((prev) =>
      prev.map((cartItem) =>
        cartItem.id === id
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      )
    );
  };

  const decreaseQuantity = (id) => {
    setCart((prev) => {
      const existing = prev.find((cartItem) => cartItem.id === id);
      if (existing && existing.quantity > 1) {
        return prev.map((cartItem) =>
          cartItem.id === id
            ? { ...cartItem, quantity: cartItem.quantity - 1 }
            : cartItem
        );
      }
      // If quantity is 1, remove item from cart
      return prev.filter((cartItem) => cartItem.id !== id);
    });
  };

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  const parsePrice = (priceStr) => {
    if (!priceStr && priceStr !== 0) return 0;
    // Ensure priceStr is a string for regex operations
    const str = String(priceStr);
    // Handle price strings like "$16.90" or "Rp 89.000"
    const cleaned = str.replace(/[^\d.,]/g, '');
    const isIndonesian = str.toLowerCase().includes('rp');
    
    if (isIndonesian) {
       return parseInt(cleaned.replace(/[.,]/g, ''), 10);
    }
    return parseFloat(cleaned);
  };

  const cartSubtotal = cart.reduce((total, item) => {
    return total + (parsePrice(item.price) * item.quantity);
  }, 0);

  const formatPrice = (value) => {
    // Assuming Farsly uses USD for this mock, but supports IDR structure
    // from sample data: "$16.90"
    if (signatureBowls.length > 0 && String(signatureBowls[0].price).includes('$')) {
      return '$' + value.toFixed(2);
    }
    return 'Rp ' + value.toLocaleString('id-ID');
  };

  const clearCart = () => {
    setCart([]);
    setAppliedPromo(null);
  };

  const applyPromo = (promoObj) => {
    setAppliedPromo(promoObj || null);
  };

  const clearPromo = () => {
    setAppliedPromo(null);
  };

  const promoDiscount = (() => {
    if (!appliedPromo || cartSubtotal <= 0) return 0;
    if (appliedPromo.minSubtotal && cartSubtotal < appliedPromo.minSubtotal) return 0;
    if (appliedPromo.discountType === 'percent') {
      return Number(((cartSubtotal * appliedPromo.discountValue) / 100).toFixed(2));
    }
    if (appliedPromo.discountType === 'fixed') {
      return Number(Math.min(cartSubtotal, appliedPromo.discountValue).toFixed(2));
    }
    return 0;
  })();

  return (
    <ShopContext.Provider
      value={{
        favorites,
        toggleFavorite,
        isFavorite,
        cart,
        addToCart,
        removeFromCart,
        increaseQuantity,
        decreaseQuantity,
        clearCart,
        cartCount,
        cartSubtotal,
        formatPrice,
        appliedPromo,
        applyPromo,
        clearPromo,
        promoDiscount,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
};
