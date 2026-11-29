/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { AuthContext } from './AuthContext';
import { apiGetOrders, apiUpdateOrderStatus } from '../utils/api';

const OrdersContext = createContext(null);

function parseOrderTimestamp(ts) {
  if (!ts) return 0;
  const normalized = String(ts).includes('T')
    ? ts
    : `${String(ts).replace(' ', 'T')}Z`;
  const time = new Date(normalized).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export const OrdersProvider = ({ children }) => {
  const auth = useContext(AuthContext);
  const userId = auth?.user?.id || null;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(() => {
    try {
      return Boolean(localStorage.getItem('farsly_token'));
    } catch {
      return false;
    }
  });
  const [error, setError] = useState(null);

  const refreshOrders = useCallback(async () => {
    const token = localStorage.getItem('farsly_token');
    if (!token) {
      setOrders([]);
      setError(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const data = await apiGetOrders();
      setOrders(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const token = localStorage.getItem('farsly_token');

    if (!token || !userId) {
      Promise.resolve().then(() => {
        if (isMounted) {
          setOrders([]);
          setError(null);
          setLoading(false);
        }
      });
      return () => {
        isMounted = false;
      };
    }

    apiGetOrders()
      .then((data) => {
        if (isMounted) {
          setOrders(Array.isArray(data) ? data : []);
          setError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message || 'Failed to fetch orders');
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [userId]);

  /**
   * Add a new order at the front of the list.
   */
  const addOrder = (newOrder) => {
    setOrders((prevOrders) => {
      const filtered = prevOrders.filter((o) => o.id !== newOrder.id);
      return [newOrder, ...filtered];
    });
  };

  /**
   * Update an order locally (e.g., from live polling on OrderTracking).
   */
  const syncOrder = useCallback((updatedOrder) => {
    if (!updatedOrder?.id) return;
    setOrders((prevOrders) => {
      const exists = prevOrders.some((o) => o.id === updatedOrder.id);
      if (!exists) return [updatedOrder, ...prevOrders];
      return prevOrders.map((o) => (o.id === updatedOrder.id ? updatedOrder : o));
    });
  }, []);

  /**
   * Update order status on backend and immutably update state.
   */
  const updateOrderStatus = async (orderId, newStatus) => {
    setOrders((prevOrders) =>
      prevOrders.map((order) =>
        order.id === orderId ? { ...order, status: newStatus } : order
      )
    );

    try {
      const updated = await apiUpdateOrderStatus(orderId, newStatus);
      setOrders((prevOrders) =>
        prevOrders.map((order) =>
          order.id === orderId ? updated : order
        )
      );
      return updated;
    } catch (err) {
      refreshOrders();
      throw err;
    }
  };

  /**
   * Sort orders from newest to oldest based on timestamp, capped at 5 items.
   */
  const recentOrders = useMemo(() => {
    return [...orders]
      .sort((a, b) => parseOrderTimestamp(b.createdAt) - parseOrderTimestamp(a.createdAt))
      .slice(0, 5);
  }, [orders]);

  /**
   * Aggregated order metrics for stat cards.
   */
  const stats = useMemo(() => {
    return {
      total: orders.length,
      pending: orders.filter((o) => o.status === 'pending').length,
      processing: orders.filter((o) => o.status === 'processing').length,
      completed: orders.filter((o) => o.status === 'completed').length,
    };
  }, [orders]);

  const value = {
    orders,
    recentOrders,
    stats,
    loading,
    error,
    refreshOrders,
    addOrder,
    syncOrder,
    updateOrderStatus,
    loadDemoOrders: refreshOrders,
    clearOrders: () => setOrders([]),
  };

  return (
    <OrdersContext.Provider value={value}>
      {children}
    </OrdersContext.Provider>
  );
};

export const useOrders = () => {
  const context = useContext(OrdersContext);
  if (!context) {
    throw new Error('useOrders must be used within an OrdersProvider');
  }
  return context;
};

export default OrdersContext;
