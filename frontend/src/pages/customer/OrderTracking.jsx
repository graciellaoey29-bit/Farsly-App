import { useState, useEffect, useCallback, useContext, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShopContext } from '../../context/ShopContext';
import { AuthContext } from '../../context/AuthContext';
import { useOrders } from '../../context/OrdersContext';
import Navbar from '../../components/Navbar';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import { Reveal } from '../../components/Motion';
import { apiGetOrder, apiGetOrders } from '../../utils/api';
import { formatCurrency } from '../../utils/formatters';
import './OrderTracking.css';

const customerLinks = [
  { label: 'Home', href: '/' },
  { label: 'Menu', href: '/menu' },
  { label: 'Membership', href: '/membership' },
];

const POLL_INTERVAL_MS = 5000;

function formatOrderDateTime(isoString) {
  if (!isoString) return 'Just now';
  const normalized = String(isoString).includes('T')
    ? isoString
    : `${String(isoString).replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getStatusMetadata(status, orderType) {
  const normalized = (status || 'pending').toLowerCase();
  const isDelivery = String(orderType || '').toLowerCase() === 'delivery';

  switch (normalized) {
    case 'pending':
      return {
        stepIndex: 0,
        badgeLabel: 'Pending',
        headline: 'Order Received',
        description: 'We have received your order and queued it for our kitchen team.',
        progressPercent: 18,
      };
    case 'processing':
    case 'preparing':
      return {
        stepIndex: 1,
        badgeLabel: 'Crafting in Kitchen',
        headline: 'Crafting Your Fresh Meal',
        description: isDelivery
          ? 'Our chefs are preparing your organic ingredients before handing off to delivery.'
          : 'Our chefs are freshly assembling your meal right now.',
        progressPercent: 58,
      };
    case 'completed':
    case 'ready':
      return {
        stepIndex: 2,
        badgeLabel: isDelivery ? 'Delivered' : 'Completed',
        headline: isDelivery ? 'Order Delivered' : 'Ready & Completed',
        description: isDelivery
          ? 'Your Farsly order has been delivered. Enjoy every fresh bite!'
          : 'Your order is ready and completed. Thank you for dining with Farsly!',
        progressPercent: 100,
      };
    case 'cancelled':
      return {
        stepIndex: -1,
        badgeLabel: 'Cancelled',
        headline: 'Order Cancelled',
        description: 'This order has been cancelled and will not be prepared.',
        progressPercent: 0,
      };
    default:
      return {
        stepIndex: 0,
        badgeLabel: status || 'Pending',
        headline: 'Order In Progress',
        description: 'Checking live status with the kitchen.',
        progressPercent: 18,
      };
  }
}

export default function OrderTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { favorites, cartCount } = useContext(ShopContext);
  const { user, logout } = useContext(AuthContext);
  const { syncOrder } = useOrders();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastCheckedAt, setLastCheckedAt] = useState(null);

  const loadOrder = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      } else {
        setRefreshing(true);
      }

      try {
        let fetched = null;
        if (id) {
          fetched = await apiGetOrder(id);
        } else {
          const all = await apiGetOrders();
          const list = Array.isArray(all) ? all : [];
          fetched =
            list.find((o) => o.status === 'pending' || o.status === 'processing') ||
            list[0] ||
            null;
          if (!fetched) {
            setOrder(null);
            setError(null);
            return null;
          }
        }

        setOrder(fetched);
        syncOrder(fetched);
        setError(null);
        setLastCheckedAt(new Date());
        return fetched;
      } catch (err) {
        if (!silent) {
          setError({
            message: err.message || 'Unable to load order tracking details.',
            status: err.status || 500,
          });
        }
        return null;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id, syncOrder]
  );

  // Initial load on mount or route param change
  useEffect(() => {
    window.scrollTo(0, 0);
    let isMounted = true;

    Promise.resolve().then(() => {
      if (isMounted) {
        loadOrder({ silent: false });
      }
    });

    return () => {
      isMounted = false;
    };
  }, [loadOrder]);

  // Automatic polling while order is active (pending or processing)
  const isActiveStatus =
    order?.status === 'pending' ||
    order?.status === 'processing' ||
    order?.status === 'preparing';

  useEffect(() => {
    if (!order?.id || !isActiveStatus) {
      return undefined;
    }

    const timer = setInterval(() => {
      loadOrder({ silent: true });
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [order?.id, isActiveStatus, loadOrder]);

  const itemsSubtotal = useMemo(() => {
    if (!order?.items?.length) return 0;
    return Number(
      order.items
        .reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0)
        .toFixed(2)
    );
  }, [order]);

  const deliveryFee = useMemo(() => {
    if (!order) return 0;
    const diff = Number(order.totalPrice || 0) - itemsSubtotal;
    return diff > 0.01 ? Number(diff.toFixed(2)) : 0;
  }, [order, itemsSubtotal]);

  const statusMeta = getStatusMetadata(order?.status, order?.orderType);
  const isDelivery = String(order?.orderType || '').toLowerCase() === 'delivery';

  const steps = [
    {
      key: 'pending',
      label: 'Order Received',
      sub: 'Sent to our kitchen',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      ),
    },
    {
      key: 'processing',
      label: 'Crafting in Kitchen',
      sub: 'Prepared fresh to order',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2a7 7 0 0 0-7 7c0 2.4 1.2 4.5 3 5.7V18a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-3.3c1.8-1.2 3-3.3 3-5.7a7 7 0 0 0-7-7z" />
          <line x1="9" y1="22" x2="15" y2="22" />
        </svg>
      ),
    },
    {
      key: 'completed',
      label: isDelivery ? 'Delivered' : 'Completed',
      sub: isDelivery ? 'Enjoy your meal' : 'Ready for pickup',
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M8 12l2.5 2.5L16 9" />
        </svg>
      ),
    },
  ];

  return (
    <div className="track-page page">
      <Navbar
        brand="FARSLY"
        links={customerLinks}
        activePath="/customer"
        favoriteCount={favorites.length}
        cartCount={cartCount}
        showFavorites={true}
        showCart={true}
        showAuth={true}
        user={user}
        onLogin={() => navigate('/login')}
        onSignup={() => navigate('/signup')}
        onLogout={() => { logout(); navigate('/'); }}
        onFavoriteClick={() => navigate('/favorites')}
        onCartClick={() => navigate('/cart')}
      />

      <main className="track-main container">
        <div className="track-topbar">
          <button
            type="button"
            className="track-back-btn"
            onClick={() => navigate('/customer')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Back to Dashboard
          </button>

          {order && isActiveStatus && (
            <div className="track-live-pill">
              <motion.span
                className="track-live-dot"
                animate={{ scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              />
              <span>Live updates active</span>
            </div>
          )}
        </div>

        {loading ? (
          <div>
            <div className="farsly-skeleton track-skeleton-card" />
            <div className="farsly-skeleton track-skeleton-card" />
          </div>
        ) : error ? (
          <EmptyState
            title={
              error.status === 404
                ? 'Order not found'
                : error.status === 403 || error.status === 401
                ? 'Unable to access order'
                : 'Could not load order'
            }
            description={error.message}
            action={
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <Button variant="primary" onClick={() => loadOrder({ silent: false })}>
                  Try Again
                </Button>
                <Button variant="outline" onClick={() => navigate('/customer')}>
                  Back to Dashboard
                </Button>
              </div>
            }
          />
        ) : !order ? (
          <EmptyState
            title="No orders to track yet"
            description="Once you place an order, you can follow its live kitchen preparation right here."
            action={
              <Button variant="primary" onClick={() => navigate('/menu')}>
                Explore Menu
              </Button>
            }
          />
        ) : (
          <>
            {/* ══════════════════════════════════════
                1. STATUS STEPPER & LIVE PROGRESS
               ══════════════════════════════════════ */}
            <Reveal>
              <section className="track-card">
                <div className="track-order-header">
                  <div>
                    <span className="track-eyebrow">Order Tracking</span>
                    <h1 className="track-order-id">Order #{order.id}</h1>
                    <div className="track-order-meta">
                      <span>Placed {formatOrderDateTime(order.createdAt)}</span>
                      <span className="track-type-pill">{order.orderType || 'Takeaway'}</span>
                    </div>
                  </div>

                  <div className="track-header-actions">
                    <StatusBadge status={order.status}>{statusMeta.badgeLabel}</StatusBadge>
                    <Button
                      variant="outline"
                      onClick={() => loadOrder({ silent: true })}
                      disabled={refreshing}
                    >
                      {refreshing ? 'Refreshing...' : 'Refresh Status'}
                    </Button>
                  </div>
                </div>

                {/* Status Headline Banner */}
                <motion.div
                  key={order.status}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className={`track-status-banner ${
                    order.status === 'cancelled' ? 'track-status-banner--cancelled' : ''
                  }`}
                >
                  <motion.div
                    className="track-status-icon"
                    animate={
                      isActiveStatus
                        ? { scale: [1, 1.05, 1] }
                        : { scale: 1 }
                    }
                    transition={
                      isActiveStatus
                        ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                        : undefined
                    }
                  >
                    {order.status === 'cancelled' ? (
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="15" y1="9" x2="9" y2="15" />
                        <line x1="9" y1="9" x2="15" y2="15" />
                      </svg>
                    ) : order.status === 'completed' ? (
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    )}
                  </motion.div>

                  <div>
                    <h2 className="track-status-title">{statusMeta.headline}</h2>
                    <p className="track-status-desc">{statusMeta.description}</p>
                  </div>
                </motion.div>

                {/* Stepper (hidden if cancelled) */}
                {order.status !== 'cancelled' ? (
                  <div className="track-stepper-wrapper">
                    <div className="track-stepper" aria-label="Order progress">
                      <div className="track-rail" aria-hidden="true">
                        <motion.div
                          className="track-rail-fill"
                          initial={{ width: 0 }}
                          animate={{ width: `${statusMeta.progressPercent}%` }}
                          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </div>

                      {steps.map((step, idx) => {
                        const isDone = statusMeta.stepIndex > idx || order.status === 'completed';
                        const isCurrent = statusMeta.stepIndex === idx && order.status !== 'completed';
                        return (
                          <div
                            key={step.key}
                            className={`track-step ${isDone ? 'done' : ''} ${
                              isCurrent ? 'current' : ''
                            }`}
                          >
                            <div className="track-step-circle">{step.icon}</div>
                            <span className="track-step-label">{step.label}</span>
                            <span className="track-step-sub">{step.sub}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div style={{ marginTop: '8px' }}>
                    <Button variant="primary" onClick={() => navigate('/menu')}>
                      Order Again
                    </Button>
                  </div>
                )}

                <div className="track-poll-footer">
                  <span>
                    {isActiveStatus
                      ? 'Automatically checks every 5 seconds for kitchen updates'
                      : 'Final status reached'}
                  </span>
                  {lastCheckedAt && (
                    <span>
                      Last synced{' '}
                      {lastCheckedAt.toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  )}
                </div>
              </section>
            </Reveal>

            {/* ══════════════════════════════════════
                2. ORDER DETAILS & ITEMIZED RECEIPT
               ══════════════════════════════════════ */}
            <Reveal delay={0.08}>
              <section className="track-card">
                <h2 className="track-section-title">Order Summary</h2>

                {order.notes && (
                  <div className="track-notes-box">
                    <span className="track-notes-label">Special Instructions</span>
                    <span>{order.notes}</span>
                  </div>
                )}

                <div className="track-items-list">
                  {(order.items || []).map((item, idx) => {
                    const qty = Number(item.quantity || 1);
                    const unitPrice = Number(item.price || 0);
                    return (
                      <div key={item.id || item.menuItemId || idx} className="track-item-row">
                        <div className="track-item-left">
                          <span className="track-item-qty">{qty}&times;</span>
                          <div>
                            <span className="track-item-name">{item.name}</span>
                            <span className="track-item-unit">
                              {formatCurrency(unitPrice)} each
                            </span>
                          </div>
                        </div>
                        <span className="track-item-total">
                          {formatCurrency(unitPrice * qty)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="track-totals">
                  <div className="track-total-row">
                    <span>Items Subtotal</span>
                    <span>{formatCurrency(itemsSubtotal)}</span>
                  </div>
                  {(isDelivery || deliveryFee > 0) && (
                    <div className="track-total-row">
                      <span>Delivery Fee</span>
                      <span>{deliveryFee > 0 ? formatCurrency(deliveryFee) : 'Free'}</span>
                    </div>
                  )}
                  <div className="track-total-row track-total-row--grand">
                    <span>Total</span>
                    <span>{formatCurrency(Number(order.totalPrice || 0))}</span>
                  </div>
                </div>
              </section>
            </Reveal>
          </>
        )}
      </main>
    </div>
  );
}
