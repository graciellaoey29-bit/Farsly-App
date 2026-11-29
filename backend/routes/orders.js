import { Router } from 'express';
import db from '../database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { resolveTierForPoints } from './membership.js';
import { evaluatePromoCode } from '../utils/promos.js';

const router = Router();

/**
 * Helper: format a DB order row for the frontend.
 */
function formatOrder(row) {
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    orderType: row.order_type,
    items: JSON.parse(row.items || '[]'),
    totalPrice: row.total_price,
    status: row.status,
    notes: row.notes || '',
    createdAt: row.created_at,
  };
}

/* ──────────────────────────────────────────
   GET /api/orders  –  authenticated
   Restaurant: sees all orders
   Customer: sees only own orders
   ────────────────────────────────────────── */
router.get('/', authenticate, (req, res) => {
  try {
    let rows;
    if (req.user.role === 'restaurant') {
      rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
    } else {
      rows = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC')
        .all(req.user.id);
    }
    res.json(rows.map(formatOrder));
  } catch (err) {
    console.error('GET /api/orders error:', err);
    res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

/* ──────────────────────────────────────────
   GET /api/orders/:id  –  authenticated
   ────────────────────────────────────────── */
router.get('/:id', authenticate, (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!row) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    // Customers can only see their own orders
    if (req.user.role === 'customer' && row.customer_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have access to this order.' });
    }

    res.json(formatOrder(row));
  } catch (err) {
    console.error('GET /api/orders/:id error:', err);
    res.status(500).json({ error: 'Failed to fetch order.' });
  }
});

/* ──────────────────────────────────────────
   POST /api/orders/validate-promo  –  authenticated customer
   Validates a promo code against current subtotal
   ────────────────────────────────────────── */
router.post('/validate-promo', authenticate, authorize('customer'), (req, res) => {
  const { promoCode, subtotal = 0 } = req.body || {};
  const result = evaluatePromoCode(promoCode, Number(subtotal) || 0);
  if (!result.valid) {
    return res.status(400).json({ error: result.error });
  }
  return res.json(result);
});

/* ──────────────────────────────────────────
   POST /api/orders  –  customers only
   Creates a new order, server-side price verification
   ────────────────────────────────────────── */
router.post('/', authenticate, authorize('customer'), (req, res) => {
  try {
    const { items, orderType, notes, promoCode } = req.body;

    // Validate items
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Order must contain at least one item.' });
    }

    // Server-side price calculation using menu_items table
    let totalPrice = 0;
    const verifiedItems = [];

    for (const item of items) {
      if (!item.menuItemId || !item.quantity || item.quantity < 1) {
        return res.status(400).json({ error: `Invalid item: ${JSON.stringify(item)}` });
      }

      const menuItem = db.prepare('SELECT * FROM menu_items WHERE id = ? AND available = 1')
        .get(item.menuItemId);

      if (!menuItem) {
        return res.status(400).json({
          error: `Menu item "${item.menuItemId}" is not available.`
        });
      }

      const lineTotal = menuItem.price * item.quantity;
      totalPrice += lineTotal;

      verifiedItems.push({
        id: menuItem.id,
        name: menuItem.name,
        quantity: item.quantity,
        price: menuItem.price,
      });
    }

    // Fetch customer name
    const customer = db.prepare('SELECT name FROM users WHERE id = ?').get(req.user.id);
    const customerName = customer ? customer.name : 'Customer';

    const orderId = `ORD-${Date.now()}`;
    const type = orderType || 'Takeaway';

    // Free delivery promotion rules:
    // Delivery orders over $30.00 qualify for free delivery ($0.00).
    // Otherwise standard delivery fee of $3.00 applies.
    const FREE_DELIVERY_THRESHOLD = 30.0;
    const STANDARD_DELIVERY_FEE = 3.0;

    let deliveryFee = 0;
    if (type.toLowerCase() === 'delivery') {
      deliveryFee = totalPrice >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
    }

    let discountAmount = 0;
    let appliedPromoNote = '';
    if (promoCode && typeof promoCode === 'string' && promoCode.trim()) {
      const promoEval = evaluatePromoCode(promoCode, totalPrice);
      if (!promoEval.valid) {
        return res.status(400).json({ error: promoEval.error });
      }
      discountAmount = promoEval.discountAmount;
      appliedPromoNote = `[Promo ${promoEval.promo.code}: -$${discountAmount.toFixed(2)}]`;
    }

    const finalTotalPrice = Number(Math.max(0, totalPrice - discountAmount + deliveryFee).toFixed(2));
    const combinedNotes = [notes, appliedPromoNote].filter(Boolean).join(' ').trim();

    db.prepare(`
      INSERT INTO orders (id, customer_id, customer_name, order_type, items, total_price, status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, datetime('now'))
    `).run(
      orderId, req.user.id, customerName, type,
      JSON.stringify(verifiedItems), finalTotalPrice,
      combinedNotes
    );

    // Award Farsly Club loyalty points (1 pt / $1) if customer is enrolled and active
    try {
      const earnedPoints = Math.floor(finalTotalPrice);
      const membership = db.prepare('SELECT * FROM memberships WHERE user_id = ?').get(req.user.id);
      if (membership && membership.status === 'active' && earnedPoints > 0) {
        const nextLifetime = membership.lifetime_points + earnedPoints;
        const nextTier = resolveTierForPoints(nextLifetime, membership.tier);
        db.prepare(`
          UPDATE memberships
          SET points = points + ?,
              lifetime_points = ?,
              tier = ?,
              updated_at = datetime('now')
          WHERE user_id = ?
        `).run(earnedPoints, nextLifetime, nextTier, req.user.id);
      }
    } catch (memberErr) {
      console.warn('Non-fatal membership points update skipped:', memberErr.message);
    }

    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    res.status(201).json(formatOrder(row));
  } catch (err) {
    console.error('POST /api/orders error:', err);
    res.status(500).json({ error: 'Failed to create order.' });
  }
});

/* ──────────────────────────────────────────
   PATCH /api/orders/:id/status  –  restaurant only
   ────────────────────────────────────────── */
router.patch('/:id/status', authenticate, authorize('restaurant'), (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'processing', 'completed', 'cancelled'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        error: `Status must be one of: ${validStatuses.join(', ')}.`
      });
    }

    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, req.params.id);

    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    res.json(formatOrder(row));
  } catch (err) {
    console.error('PATCH /api/orders/:id/status error:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

/* ──────────────────────────────────────────
   POST /api/orders/:id/cancel  –  customer only
   Cancel a pending order belonging to the logged-in customer
   ────────────────────────────────────────── */
router.post('/:id/cancel', authenticate, authorize('customer'), (req, res) => {
  try {
    const { id } = req.params;

    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    // Verify ownership
    if (existing.customer_id !== req.user.id) {
      return res.status(403).json({ error: 'You do not have access to cancel this order.' });
    }

    // Only allow cancelling orders that are still pending
    if (existing.status !== 'pending') {
      return res.status(400).json({
        error: `Cannot cancel an order with status "${existing.status}". Only pending orders can be cancelled.`
      });
    }

    db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(id);

    const updatedRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    res.json(formatOrder(updatedRow));
  } catch (err) {
    console.error('POST /api/orders/:id/cancel error:', err);
    res.status(500).json({ error: 'Failed to cancel order.' });
  }
});

export default router;
