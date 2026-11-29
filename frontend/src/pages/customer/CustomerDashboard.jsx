import { useContext, useEffect, useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShopContext } from '../../context/ShopContext';
import { AuthContext } from '../../context/AuthContext';
import Navbar from '../../components/Navbar';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import CardMenu from '../../components/CardMenu';
import EmptyState from '../../components/EmptyState';
import { Reveal, StaggerGrid, StaggerItem } from '../../components/Motion';
import { useOrders } from '../../context/OrdersContext';
import { apiGetMenu } from '../../utils/api';
import { formatCurrency } from '../../utils/formatters';
import menuData from '../../data/menuData';
import './CustomerDashboard.css';

const customerLinks = [
  { label: 'Menu', href: '/menu' },
  { label: 'Favorites', href: '/favorites' },
  { label: 'Membership', href: '/membership' },
];

function parseOrderTimestamp(ts) {
  if (!ts) return 0;
  const normalized = String(ts).includes('T')
    ? ts
    : `${String(ts).replace(' ', 'T')}Z`;
  const time = new Date(normalized).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function formatRecentOrderDate(ts) {
  const time = parseOrderTimestamp(ts);
  if (!time) return 'Ordered recently';
  return new Date(time).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const CustomerDashboard = () => {
  const { favorites, toggleFavorite, isFavorite, addToCart, cartCount } = useContext(ShopContext);
  const { user, logout } = useContext(AuthContext);
  const {
    orders: contextOrders,
    loading: ordersLoading,
    error: ordersError,
    refreshOrders,
  } = useOrders();
  const navigate = useNavigate();

  const [liveMenu, setLiveMenu] = useState(menuData);

  useEffect(() => {
    let isMounted = true;
    apiGetMenu()
      .then((items) => {
        if (isMounted && Array.isArray(items) && items.length > 0) {
          setLiveMenu(items);
        }
      })
      .catch(() => {
        // Keep static menu fallback for image/description lookup
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const currentUser = user || { id: 1, name: 'Guest', role: 'customer' };

  const sortedCustomerOrders = useMemo(() => {
    return contextOrders
      .filter((o) => !o.customerId || o.customerId === currentUser.id)
      .sort((a, b) => parseOrderTimestamp(b.createdAt) - parseOrderTimestamp(a.createdAt));
  }, [contextOrders, currentUser.id]);

  const activeOrder = useMemo(() => {
    return sortedCustomerOrders.find((o) => {
      const st = String(o.status || '').toLowerCase();
      return st === 'pending' || st === 'processing' || st === 'preparing' || st === 'ready';
    });
  }, [sortedCustomerOrders]);

  const recentOrders = useMemo(() => {
    return sortedCustomerOrders.filter((o) => {
      const st = String(o.status || '').toLowerCase();
      return st === 'completed' || st === 'cancelled';
    });
  }, [sortedCustomerOrders]);

  // Favorites logic
  const dashboardFavorites = favorites;

  const statusLabel = (status) => {
    const labels = {
      pending: 'Pending',
      processing: 'Crafting in Kitchen',
      preparing: 'Crafting in Kitchen',
      ready: 'Ready for Pickup',
      completed: 'Completed',
      cancelled: 'Cancelled',
    };
    return labels[String(status || '').toLowerCase()] || status;
  };

  const handleReorder = (order) => {
    const firstItem = order?.items?.[0];
    if (!firstItem) {
      navigate('/menu');
      return;
    }
    const itemId = firstItem.id || firstItem.menuItemId;
    const found = liveMenu.find((m) => m.id === itemId);
    if (found) {
      addToCart(found, firstItem.quantity || 1);
      navigate('/cart');
      return;
    }
    // Construct compatible cart item from order snapshot if no longer in catalog
    addToCart(
      {
        id: itemId,
        name: firstItem.name,
        price: formatCurrency(Number(firstItem.price || 0)),
        category: 'Reorder',
        image: null,
      },
      firstItem.quantity || 1
    );
    navigate('/cart');
  };

  return (
    <div className="dashboard-page page">
      <Navbar
        brand="FARSLY"
        links={customerLinks}
        activePath="/customer"
        favoriteCount={favorites.length}
        cartCount={cartCount}
        showFavorites={true}
        showCart={true}
        showAuth={true}
        user={currentUser}
        onLogin={() => navigate('/login')}
        onSignup={() => navigate('/signup')}
        onLogout={() => { logout(); navigate('/'); }}
        onFavoriteClick={() => navigate('/favorites')}
        onCartClick={() => navigate('/cart')}
      />

      <main className="dashboard-main container">

        {/* ══════════════════════════════════
            1. WELCOME
            ══════════════════════════════════ */}
        <header className="dashboard-welcome">
          <span className="dashboard-eyebrow">Good to see you, {(currentUser.name || 'Guest').split(' ')[0]}</span>
          <h1 className="dashboard-greeting">
            Ready for something<br />
            fresh?
          </h1>
          <p className="dashboard-subtitle">
            Your personal Farsly space — track orders, revisit favorites, 
            and reorder the bowls you love.
          </p>
        </header>

        {/* ══════════════════════════════════
            2. QUICK ACTIONS
            ══════════════════════════════════ */}
        <section className="dashboard-section dashboard-quick-actions">
          <StaggerGrid className="quick-actions-grid">

            <StaggerItem>
              <Link to="/menu" className="quick-action-link">
                <div className="quick-action-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18M3 12h18M3 18h18" />
                  </svg>
                </div>
                <span className="quick-action-title">Browse Menu</span>
                <span className="quick-action-desc">Discover bowls, salads &amp; drinks</span>
              </Link>
            </StaggerItem>

            <StaggerItem>
              <Link to="/membership" className="quick-action-link">
                <div className="quick-action-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="8" r="7" />
                    <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
                  </svg>
                </div>
                <span className="quick-action-title">Farsly Club</span>
                <span className="quick-action-desc">Points, tiers &amp; member rewards</span>
              </Link>
            </StaggerItem>

            <StaggerItem>
              <Link to="/favorites" className="quick-action-link">
                <div className="quick-action-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </div>
                <span className="quick-action-title">Favorites</span>
                <span className="quick-action-desc">Your saved bowls &amp; meals</span>
              </Link>
            </StaggerItem>

            {recentOrders.length > 0 && (
              <StaggerItem>
                <button
                  className="quick-action-link"
                  onClick={() => handleReorder(recentOrders[0])}
                >
                  <div className="quick-action-icon">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="23 4 23 10 17 10" />
                      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                    </svg>
                  </div>
                  <span className="quick-action-title">Order Again</span>
                  <span className="quick-action-desc">Reorder your last meal</span>
                </button>
              </StaggerItem>
            )}

          </StaggerGrid>
        </section>

        {/* ══════════════════════════════════
            3. LATEST ORDER
            ══════════════════════════════════ */}
        <Reveal>
          <section className="dashboard-section dashboard-active-order-section">
            <h2 className="dashboard-section-title">Your Latest Order</h2>

            {ordersLoading && sortedCustomerOrders.length === 0 ? (
              <div className="farsly-skeleton" style={{ height: '200px', borderRadius: '24px' }} />
            ) : ordersError && sortedCustomerOrders.length === 0 ? (
              <EmptyState
                title="Unable to load orders"
                description={ordersError}
                action={
                  <Button variant="outline" onClick={refreshOrders}>
                    Retry
                  </Button>
                }
              />
            ) : activeOrder ? (
              <article className="dashboard-active-order">
                <div className="dashboard-order-top">
                  <div className="dashboard-order-meta">
                    <span className="dashboard-order-id">Order #{activeOrder.id}</span>
                    <StatusBadge status={activeOrder.status}>
                      {statusLabel(activeOrder.status)}
                    </StatusBadge>
                  </div>
                </div>

                <div className="dashboard-order-items">
                  {(activeOrder.items || []).map((item, idx) => (
                    <div key={item.id || item.menuItemId || idx} className="dashboard-order-item">
                      <span className="dashboard-order-item-name">{item.name}</span>
                      <span className="dashboard-order-item-qty">&times; {item.quantity}</span>
                    </div>
                  ))}
                </div>
                
                <hr className="dashboard-divider" />

                <div className="dashboard-order-bottom">
                  <div className="dashboard-order-summary">
                    <span className="dashboard-order-total">
                      {formatCurrency(Number(activeOrder.totalPrice || 0))}
                    </span>
                    <span className="dashboard-order-eta">
                      {activeOrder.orderType || 'Takeaway'} &bull; {formatRecentOrderDate(activeOrder.createdAt)}
                    </span>
                  </div>
                  <div className="dashboard-order-action">
                    <Button variant="primary" onClick={() => navigate(`/customer/track/${activeOrder.id}`)}>
                      Track Order
                    </Button>
                  </div>
                </div>
              </article>
            ) : (
              <EmptyState
                title="No active orders"
                description="Your next bowl is waiting to be made."
                action={
                  <Button variant="outline" onClick={() => navigate('/menu')}>
                    Explore Menu
                  </Button>
                }
              />
            )}
          </section>
        </Reveal>

        {/* ══════════════════════════════════
            4. FAVORITES
            ══════════════════════════════════ */}
        <section className="dashboard-section dashboard-favorites-section">
          <h2 className="dashboard-section-title">Favorites</h2>

          {dashboardFavorites.length === 0 ? (
            <EmptyState
              title="No favorites yet"
              description="Save your favorite Farsly bowls and they'll appear here."
              action={
                <Button variant="outline" onClick={() => navigate('/menu')}>
                  Browse Menu
                </Button>
              }
            />
          ) : (
            <div className="dashboard-favorites-grid">
              {dashboardFavorites.map((item) => (
                <CardMenu
                  key={item.id}
                  id={item.id}
                  image={item.image}
                  category={item.category}
                  name={item.name}
                  description={item.description}
                  rating={item.rating}
                  reviewCount={item.reviewCount}
                  ingredients={item.ingredients}
                  price={item.price}
                  calories={item.calories}
                  protein={item.protein}
                  badge={item.badge}
                  isFavorite={isFavorite(item.id)}
                  onFavorite={() => toggleFavorite(item)}
                  onAddToCart={() => addToCart(item)}
                />
              ))}
            </div>
          )}
        </section>

        {/* ══════════════════════════════════
            5. RECENTLY ORDERED
            ══════════════════════════════════ */}
        <section className="dashboard-section dashboard-recent-orders-section">
          <h2 className="dashboard-section-title">Recently Ordered</h2>

          {ordersLoading && sortedCustomerOrders.length === 0 ? (
            <div className="farsly-skeleton" style={{ height: '100px', borderRadius: '16px' }} />
          ) : recentOrders.length === 0 ? (
            <EmptyState
              title="No past orders"
              description="Once an order is completed, it will show up here for easy reordering."
              action={
                <Button variant="outline" onClick={() => navigate('/menu')}>
                  Explore Menu
                </Button>
              }
            />
          ) : (
            <div className="dashboard-recent-orders-list">
              {recentOrders.map((order) => (
                <article key={order.id} className="recent-order-compact">
                  <div className="recent-order-info">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <h3 className="recent-order-name">
                        {(order.items || []).map((i) => `${i.quantity > 1 ? `${i.quantity}× ` : ''}${i.name}`).join(', ') || `Order #${order.id}`}
                      </h3>
                      <StatusBadge status={order.status}>{statusLabel(order.status)}</StatusBadge>
                    </div>
                    <div className="recent-order-meta">
                      <span className="recent-order-price">
                        {formatCurrency(Number(order.totalPrice || 0))}
                      </span>
                      <span className="recent-order-date">
                        {formatRecentOrderDate(order.createdAt)}
                      </span>
                    </div>
                  </div>
                  <div className="recent-order-action" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <Button
                      variant="secondary"
                      onClick={() => navigate(`/customer/track/${order.id}`)}
                    >
                      Details
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleReorder(order)}
                    >
                      Order Again
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

      </main>
    </div>
  );
};

export default CustomerDashboard;
