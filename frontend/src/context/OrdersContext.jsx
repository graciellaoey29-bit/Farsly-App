/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { apiGetOrders, apiUpdateOrderStatus } from '../utils/api';

const OrdersContext = createContext(null);

export const OrdersProvider = ({ children }) => {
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
    const token = localStorage.getItem('farsly_token');
    if (!token) return;

    let isMounted = true;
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
  }, []);

  /**
   * Add a new order at the front of the list.
   * Can be consumed by Customer ordering flow.
   */
  const addOrder = (newOrder) => {
    setOrders((prevOrders) => [newOrder, ...prevOrders]);
  };

  /**
   * Update order status on backend and immutably update state.
   * Automatically updates stats and recentOrders via useMemo.
   */
  const updateOrderStatus = async (orderId, newStatus) => {
    // Optimistic update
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
      // Revert on failure
      refreshOrders();
      throw err;
    }
  };

  /**
   * Sort orders from newest to oldest based on ISO timestamp, capped at 5 items.
   */
  const recentOrders = useMemo(() => {
    return [...orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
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
      completed: orders.filter((o) => o.status === 'completed').length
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
    updateOrderStatus,
    loadDemoOrders: refreshOrders,
    clearOrders: () => setOrders([])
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
