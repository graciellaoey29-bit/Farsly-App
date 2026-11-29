import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopContext } from '../../context/ShopContext';
import { AuthContext } from '../../context/AuthContext';
import { useOrders } from '../../context/OrdersContext';
import Navbar from '../../components/Navbar';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import { apiCreateOrder, apiValidatePromo } from '../../utils/api';
import { resolveImageUrl, DEFAULT_FOOD_PLACEHOLDER } from '../../utils/imageUtils';
import './Cart.css';

const customerLinks = [
  { label: 'Home', href: '/' },
  { label: 'Menu', href: '/menu' },
];

const ORDER_TYPES = ['Takeaway', 'Dine-in', 'Delivery'];

const Checkout = () => {
  const {
    cart,
    cartSubtotal,
    formatPrice,
    clearCart,
    favorites,
    cartCount,
    appliedPromo,
    applyPromo,
    clearPromo,
    promoDiscount,
  } = useContext(ShopContext);
  const { user, logout } = useContext(AuthContext);
  const { addOrder } = useOrders();
  const navigate = useNavigate();

  const [orderType, setOrderType] = useState('Takeaway');
  const [notes, setNotes] = useState('');
  const [promoInput, setPromoInput] = useState(() => appliedPromo?.code || '');
  const [promoFeedback, setPromoFeedback] = useState(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const deliveryFee =
    orderType === 'Delivery' ? (cartSubtotal >= 30 ? 0 : 3) : 0;
  const finalTotal = Math.max(0, cartSubtotal - promoDiscount + deliveryFee);

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    try {
      setIsValidatingPromo(true);
      setPromoFeedback(null);
      const res = await apiValidatePromo(code, cartSubtotal);
      applyPromo(res.promo);
      setPromoFeedback({ type: 'success', text: `Applied ${res.promo.code}: -${formatPrice(res.discountAmount)}` });
    } catch (err) {
      setPromoFeedback({ type: 'error', text: err.message || 'Invalid promo code.' });
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();

    if (!cart || cart.length === 0) {
      setError('Your bag is empty.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      // Map cart items to backend-expected menuItemId format
      const itemsPayload = cart.map((item) => ({
        menuItemId: item.id,
        quantity: item.quantity,
      }));

      const newOrder = await apiCreateOrder({
        items: itemsPayload,
        orderType,
        notes: notes.trim(),
        promoCode: appliedPromo?.code || undefined,
      });

      // Add to orders context & clear cart only after successful creation
      if (addOrder) {
        addOrder(newOrder);
      }
      clearCart();

      // Navigate directly to live Order Tracking for the newly created order
      if (newOrder?.id) {
        navigate(`/customer/track/${newOrder.id}`, { replace: true });
      } else {
        navigate('/customer', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Failed to place order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="cart-page page">
      <Navbar
        brand="FARSLY"
        links={customerLinks}
        activePath=""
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

      <main className="page-shell container cart-container">
        <PageHeader
          title="Checkout"
          description="Confirm your order details and place your order."
        />

        {cart.length === 0 ? (
          <EmptyState
            title="Your bag is empty"
            message="Add something delicious to your bag to proceed with checkout."
            actionLabel="Explore Menu"
            onAction={() => navigate('/menu')}
          />
        ) : (
          <div className="cart-content">
            {/* Order Items Review */}
            <div className="cart-items">
              <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px', color: '#1F2937' }}>
                Review Items ({cart.length})
              </h3>
              {cart.map((item) => (
                <div key={item.id} className="cart-item">
                  <div className="cart-item-image-container">
                    <img
                      src={resolveImageUrl(item.image, DEFAULT_FOOD_PLACEHOLDER)}
                      alt={item.name}
                      className="cart-item-image"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = DEFAULT_FOOD_PLACEHOLDER;
                      }}
                    />
                  </div>
                  <div className="cart-item-details">
                    <div className="cart-item-header">
                      <h3 className="cart-item-name">{item.name}</h3>
                      <span className="cart-item-price">{item.price}</span>
                    </div>
                    <p className="cart-item-desc">Qty: {item.quantity}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Settings & Summary */}
            <div className="cart-summary">
              <h3 className="cart-summary-title">Order Details</h3>

              {error && (
                <div style={{ color: '#DC2626', backgroundColor: '#FEE2E2', padding: '10px 14px', borderRadius: '8px', fontSize: '14px', marginBottom: '16px' }}>
                  {error}
                </div>
              )}

              <form onSubmit={handlePlaceOrder}>
                {/* Order Type Selection */}
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px', color: '#4B5563' }}>
                    Order Type
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {ORDER_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setOrderType(type)}
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          borderRadius: '8px',
                          border: orderType === type ? '2px solid #2D4A3E' : '1px solid #E5E7EB',
                          backgroundColor: orderType === type ? '#F0FDF4' : '#FFFFFF',
                          color: orderType === type ? '#2D4A3E' : '#4B5563',
                          fontWeight: orderType === type ? '700' : '500',
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Notes Input */}
                <div style={{ marginBottom: '20px' }}>
                  <label htmlFor="order-notes" style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px', color: '#4B5563' }}>
                    Special Instructions (Optional)
                  </label>
                  <textarea
                    id="order-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Extra dressing on the side, allergies..."
                    rows={3}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #E5E7EB',
                      fontSize: '14px',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                    }}
                  />
                </div>

                {/* Promo Code Input */}
                <div style={{ marginBottom: '18px' }}>
                  <label htmlFor="checkout-promo" style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px', color: '#4B5563' }}>
                    Promo / Voucher Code
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      id="checkout-promo"
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="e.g. FARREL10 or SURPRISE15"
                      style={{
                        flex: 1,
                        padding: '9px 12px',
                        borderRadius: '8px',
                        border: '1px solid #E5E7EB',
                        fontSize: '13px',
                        textTransform: 'uppercase',
                      }}
                    />
                    {appliedPromo ? (
                      <Button
                        variant="outline"
                        onClick={() => {
                          clearPromo();
                          setPromoInput('');
                          setPromoFeedback(null);
                        }}
                      >
                        Remove
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        onClick={handleApplyPromo}
                        disabled={isValidatingPromo || !promoInput.trim()}
                      >
                        {isValidatingPromo ? '...' : 'Apply'}
                      </Button>
                    )}
                  </div>
                  {appliedPromo && !promoFeedback && (
                    <p style={{ fontSize: '12px', color: '#2E694D', marginTop: '6px', fontWeight: '600' }}>
                      Promo {appliedPromo.code} active (-{formatPrice(promoDiscount)})
                    </p>
                  )}
                  {promoFeedback && (
                    <p
                      style={{
                        fontSize: '12px',
                        color: promoFeedback.type === 'success' ? '#2E694D' : '#DC2626',
                        marginTop: '6px',
                        fontWeight: '600',
                      }}
                    >
                      {promoFeedback.text}
                    </p>
                  )}
                </div>

                <div className="cart-summary-divider"></div>

                <div className="cart-summary-row" style={{ marginTop: '12px' }}>
                  <span>Subtotal</span>
                  <span>{formatPrice(cartSubtotal)}</span>
                </div>

                {promoDiscount > 0 && (
                  <div className="cart-summary-row" style={{ color: '#2E694D', fontWeight: '600' }}>
                    <span>Promo ({appliedPromo?.code})</span>
                    <span>-{formatPrice(promoDiscount)}</span>
                  </div>
                )}

                {orderType === 'Delivery' && (
                  <div className="cart-summary-row">
                    <span>Delivery Fee</span>
                    <span>{deliveryFee === 0 ? 'FREE' : formatPrice(deliveryFee)}</span>
                  </div>
                )}

                <div className="cart-summary-row cart-summary-total" style={{ margin: '16px 0' }}>
                  <span>Total Due</span>
                  <span>{formatPrice(finalTotal)}</span>
                </div>

                <Button
                  variant="primary"
                  type="submit"
                  disabled={isSubmitting}
                  className="cart-checkout-btn"
                  style={{ width: '100%' }}
                >
                  {isSubmitting ? 'Placing Order...' : `Place Order (${formatPrice(finalTotal)})`}
                </Button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Checkout;
