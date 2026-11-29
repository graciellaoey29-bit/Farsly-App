import { Router } from 'express';
import db from '../database.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

/**
 * Canonical Farsly Club tiers matching mobile & web parity.
 */
export const MEMBERSHIP_TIERS = [
  {
    id: 'Seedling',
    name: 'Seedling',
    emoji: '🌱',
    minPoints: 0,
    maxPoints: 100,
    rangeLabel: '0 - 100 points',
    discountPercent: 5,
    freeDeliveryThreshold: 30,
    perks: [
      '5% discount on all seasonal items',
      'Digital punch-card rewards',
      'Earn 1 pt per $1 spent',
    ],
  },
  {
    id: 'Garden',
    name: 'Garden',
    emoji: '🌿',
    minPoints: 101,
    maxPoints: 300,
    rangeLabel: '101 - 300 points',
    discountPercent: 10,
    freeDeliveryThreshold: 25,
    perks: [
      '10% discount on entire menu',
      'Free delivery on orders over $25',
      'Complimentary birthday bowl',
    ],
  },
  {
    id: 'Canopy',
    name: 'Canopy',
    emoji: '🌳',
    minPoints: 301,
    maxPoints: null,
    rangeLabel: '301+ points',
    discountPercent: 15,
    freeDeliveryThreshold: 0,
    perks: [
      '15% VIP member discount',
      'Free delivery on every single order',
      'First tasting access to new seasonal harvest',
    ],
  },
];

/**
 * Canonical Farsly Club vouchers & rewards catalog.
 */
export const MEMBERSHIP_VOUCHERS = [
  {
    code: 'WELCOME10',
    title: '10% Off Your Next Meal',
    description: 'Valid on any signature bowl or wrap.',
    pointsRequired: 0,
    isFree: true,
  },
  {
    code: 'FREEKOMBUCHA',
    title: 'Complimentary Artisanal Drink',
    description: 'Redeem for any organic iced tea or kombucha.',
    pointsRequired: 150,
    isFree: false,
  },
  {
    code: 'FARSLYCHEFBOWL',
    title: 'Free Signature Bowl',
    description: 'Redeem for any Poke or Warm Grain bowl.',
    pointsRequired: 300,
    isFree: false,
  },
];

/**
 * Determine tier from lifetime points (or preserve higher upgraded tier).
 */
export function resolveTierForPoints(lifetimePoints, currentTier = 'Seedling') {
  const rank = { Seedling: 1, Garden: 2, Canopy: 3 };
  let computed = 'Seedling';
  if (lifetimePoints >= 301) computed = 'Canopy';
  else if (lifetimePoints >= 101) computed = 'Garden';

  return (rank[currentTier] || 1) > rank[computed] ? currentTier : computed;
}

/**
 * Format membership DB row + compute tier progress and expiration state.
 */
function formatMembershipPayload(userId) {
  const row = db.prepare('SELECT * FROM memberships WHERE user_id = ?').get(userId);
  const redemptions = db
    .prepare(
      `SELECT id, voucher_code AS voucherCode, voucher_title AS voucherTitle,
              points_spent AS pointsSpent, redeemed_at AS redeemedAt
       FROM membership_redemptions
       WHERE user_id = ?
       ORDER BY redeemed_at DESC, id DESC`
    )
    .all(userId);

  if (!row) {
    return {
      enrolled: false,
      membership: null,
      tiers: MEMBERSHIP_TIERS,
      vouchers: MEMBERSHIP_VOUCHERS,
      redemptions: [],
    };
  }

  const nowMs = Date.now();
  const expiresMs = new Date(row.expires_at.replace(' ', 'T') + (row.expires_at.includes('Z') ? '' : 'Z')).getTime();
  const isExpired = row.status === 'expired' || (!Number.isNaN(expiresMs) && expiresMs < nowMs);
  const effectiveStatus = isExpired ? 'expired' : 'active';

  const currentTierIdx = Math.max(
    0,
    MEMBERSHIP_TIERS.findIndex((t) => t.id === row.tier)
  );
  const currentTierObj = MEMBERSHIP_TIERS[currentTierIdx];
  const nextTierObj = MEMBERSHIP_TIERS[currentTierIdx + 1] || null;

  let progressPercent = 100;
  let pointsToNextTier = 0;

  if (nextTierObj) {
    const span = nextTierObj.minPoints - currentTierObj.minPoints;
    const gained = Math.max(0, row.lifetime_points - currentTierObj.minPoints);
    progressPercent = span > 0 ? Math.min(100, Math.round((gained / span) * 100)) : 0;
    pointsToNextTier = Math.max(0, nextTierObj.minPoints - row.lifetime_points);
  }

  return {
    enrolled: true,
    membership: {
      id: row.id,
      userId: row.user_id,
      memberCode: row.member_code,
      tier: row.tier,
      tierDetails: currentTierObj,
      points: row.points,
      lifetimePoints: row.lifetime_points,
      status: effectiveStatus,
      enrolledAt: row.enrolled_at,
      expiresAt: row.expires_at,
      updatedAt: row.updated_at,
      nextTier: nextTierObj ? nextTierObj.id : null,
      pointsToNextTier,
      progressPercent,
    },
    tiers: MEMBERSHIP_TIERS,
    vouchers: MEMBERSHIP_VOUCHERS,
    redemptions,
  };
}

/* ──────────────────────────────────────────
   GET /api/membership/plans  –  public
   Returns tiers & rewards catalog for logged-out views
   ────────────────────────────────────────── */
router.get('/plans', (_req, res) => {
  res.json({
    tiers: MEMBERSHIP_TIERS,
    vouchers: MEMBERSHIP_VOUCHERS,
    earnRate: '1 pt / $1',
  });
});

/* ──────────────────────────────────────────
   GET /api/membership  –  customer only
   Returns authenticated customer's membership status, points, tiers & history
   ────────────────────────────────────────── */
router.get('/', authenticate, authorize('customer'), (req, res) => {
  try {
    res.json(formatMembershipPayload(req.user.id));
  } catch (err) {
    console.error('GET /api/membership error:', err);
    res.status(500).json({ error: 'Failed to fetch membership details.' });
  }
});

/* ──────────────────────────────────────────
   POST /api/membership/enroll  –  customer only
   Enrolls user in Farsly Club (awards past order pts + 50 welcome pts)
   ────────────────────────────────────────── */
router.post('/enroll', authenticate, authorize('customer'), (req, res) => {
  try {
    const requestedTier = req.body?.tier;
    const validTiers = ['Seedling', 'Garden', 'Canopy'];
    if (requestedTier && !validTiers.includes(requestedTier)) {
      return res.status(400).json({ error: 'Invalid membership tier selected.' });
    }

    const existing = db.prepare('SELECT * FROM memberships WHERE user_id = ?').get(req.user.id);
    if (existing) {
      const expiresMs = new Date(existing.expires_at.replace(' ', 'T') + (existing.expires_at.includes('Z') ? '' : 'Z')).getTime();
      const isExpired = existing.status === 'expired' || (!Number.isNaN(expiresMs) && expiresMs < Date.now());
      if (!isExpired) {
        return res.status(400).json({ error: 'You are already enrolled in Farsly Club.' });
      }
      // Re-activate expired membership
      db.prepare(`
        UPDATE memberships
        SET status = 'active',
            tier = COALESCE(?, tier),
            expires_at = datetime('now', '+1 year'),
            updated_at = datetime('now')
        WHERE user_id = ?
      `).run(requestedTier || null, req.user.id);

      return res.json(formatMembershipPayload(req.user.id));
    }

    // Award 1 pt / $1 from existing non-cancelled orders + 50 welcome bonus pts
    const orderTotalRow = db
      .prepare("SELECT COALESCE(SUM(total_price), 0) AS spent FROM orders WHERE customer_id = ? AND status != 'cancelled'")
      .get(req.user.id);

    const orderPoints = Math.floor(Number(orderTotalRow?.spent || 0));
    const initialPoints = orderPoints + 50;
    const resolvedTier = resolveTierForPoints(initialPoints, requestedTier || 'Seedling');
    const memberCode = `#FS-${1000 + req.user.id}`;

    db.prepare(`
      INSERT INTO memberships (user_id, member_code, tier, points, lifetime_points, status, enrolled_at, expires_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'active', datetime('now'), datetime('now', '+1 year'), datetime('now'))
    `).run(req.user.id, memberCode, resolvedTier, initialPoints, initialPoints);

    res.status(201).json(formatMembershipPayload(req.user.id));
  } catch (err) {
    console.error('POST /api/membership/enroll error:', err);
    res.status(500).json({ error: 'Failed to enroll in Farsly Club.' });
  }
});

/* ──────────────────────────────────────────
   POST /api/membership/upgrade  –  customer only
   Changes/upgrades membership tier and refreshes active status
   ────────────────────────────────────────── */
router.post('/upgrade', authenticate, authorize('customer'), (req, res) => {
  try {
    const { tier } = req.body || {};
    const validTiers = ['Seedling', 'Garden', 'Canopy'];
    if (!tier || !validTiers.includes(tier)) {
      return res.status(400).json({ error: 'Tier must be Seedling, Garden, or Canopy.' });
    }

    const existing = db.prepare('SELECT * FROM memberships WHERE user_id = ?').get(req.user.id);
    if (!existing) {
      return res.status(404).json({ error: 'Membership account not found. Please enroll first.' });
    }

    db.prepare(`
      UPDATE memberships
      SET tier = ?,
          status = 'active',
          expires_at = CASE
            WHEN expires_at < datetime('now') THEN datetime('now', '+1 year')
            ELSE expires_at
          END,
          updated_at = datetime('now')
      WHERE user_id = ?
    `).run(tier, req.user.id);

    res.json(formatMembershipPayload(req.user.id));
  } catch (err) {
    console.error('POST /api/membership/upgrade error:', err);
    res.status(500).json({ error: 'Failed to update membership tier.' });
  }
});

/* ──────────────────────────────────────────
   POST /api/membership/renew  –  customer only
   Extends membership expiration by 1 year and ensures active status
   ────────────────────────────────────────── */
router.post('/renew', authenticate, authorize('customer'), (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM memberships WHERE user_id = ?').get(req.user.id);
    if (!existing) {
      return res.status(404).json({ error: 'Membership account not found. Please enroll first.' });
    }

    db.prepare(`
      UPDATE memberships
      SET status = 'active',
          expires_at = datetime('now', '+1 year'),
          updated_at = datetime('now')
      WHERE user_id = ?
    `).run(req.user.id);

    res.json(formatMembershipPayload(req.user.id));
  } catch (err) {
    console.error('POST /api/membership/renew error:', err);
    res.status(500).json({ error: 'Failed to renew membership.' });
  }
});

/* ──────────────────────────────────────────
   POST /api/membership/redeem  –  customer only
   Redeems a voucher code using available points
   ────────────────────────────────────────── */
router.post('/redeem', authenticate, authorize('customer'), (req, res) => {
  try {
    const { voucherCode } = req.body || {};
    if (!voucherCode || typeof voucherCode !== 'string') {
      return res.status(400).json({ error: 'voucherCode is required.' });
    }

    const voucher = MEMBERSHIP_VOUCHERS.find(
      (v) => v.code.toUpperCase() === voucherCode.trim().toUpperCase()
    );
    if (!voucher) {
      return res.status(404).json({ error: 'Voucher not found.' });
    }

    const membership = db.prepare('SELECT * FROM memberships WHERE user_id = ?').get(req.user.id);
    if (!membership) {
      return res.status(400).json({ error: 'Join Farsly Club before redeeming rewards.' });
    }

    const expiresMs = new Date(
      membership.expires_at.replace(' ', 'T') + (membership.expires_at.includes('Z') ? '' : 'Z')
    ).getTime();
    if (membership.status === 'expired' || (!Number.isNaN(expiresMs) && expiresMs < Date.now())) {
      return res.status(400).json({ error: 'Your membership has expired. Renew to redeem rewards.' });
    }

    if (voucher.isFree) {
      const alreadyClaimed = db
        .prepare('SELECT id FROM membership_redemptions WHERE user_id = ? AND voucher_code = ?')
        .get(req.user.id, voucher.code);
      if (alreadyClaimed) {
        return res.status(400).json({ error: `You have already claimed "${voucher.code}".` });
      }
    }

    if (membership.points < voucher.pointsRequired) {
      return res.status(400).json({
        error: `Insufficient points. You need ${voucher.pointsRequired} pts (current balance: ${membership.points} pts).`,
      });
    }

    db.transaction(() => {
      if (voucher.pointsRequired > 0) {
        db.prepare(`
          UPDATE memberships
          SET points = points - ?, updated_at = datetime('now')
          WHERE user_id = ?
        `).run(voucher.pointsRequired, req.user.id);
      }

      db.prepare(`
        INSERT INTO membership_redemptions (user_id, voucher_code, voucher_title, points_spent, redeemed_at)
        VALUES (?, ?, ?, ?, datetime('now'))
      `).run(req.user.id, voucher.code, voucher.title, voucher.pointsRequired);
    })();

    const payload = formatMembershipPayload(req.user.id);
    res.status(201).json({
      message: `Redeemed ${voucher.title}`,
      redeemedVoucher: voucher,
      ...payload,
    });
  } catch (err) {
    console.error('POST /api/membership/redeem error:', err);
    res.status(500).json({ error: 'Failed to redeem reward.' });
  }
});

export default router;
