/**
 * Server-approved promo & voucher catalog for Farsly orders and Farrel AI.
 * Never trust client-supplied discount amounts; always calculate server-side.
 */

export const FARSLY_PROMOS = {
  FARREL10: {
    code: 'FARREL10',
    title: "10% Off Farrel's Pick",
    description: 'Enjoy 10% off your handcrafted Farsly meal.',
    discountType: 'percent',
    discountValue: 10,
    minSubtotal: 0,
  },
  SURPRISE15: {
    code: 'SURPRISE15',
    title: '15% Off Surprise Meal',
    description: 'Special 15% reward unlocked via Surprise Me.',
    discountType: 'percent',
    discountValue: 15,
    minSubtotal: 0,
  },
  WELCOME10: {
    code: 'WELCOME10',
    title: '10% Welcome Savings',
    description: '10% off your Farsly Club order.',
    discountType: 'percent',
    discountValue: 10,
    minSubtotal: 0,
  },
  FRESH3: {
    code: 'FRESH3',
    title: '$3.00 Off Fresh Bowls',
    description: '$3.00 off orders of $20.00 or more.',
    discountType: 'fixed',
    discountValue: 3.0,
    minSubtotal: 20,
  },
};

/**
 * Validate a promo code and compute server-side discount amount.
 */
export function evaluatePromoCode(rawCode, subtotal) {
  if (!rawCode || typeof rawCode !== 'string') {
    return { valid: false, error: 'Promo code is required.' };
  }

  const normalized = rawCode.trim().toUpperCase();
  const promo = FARSLY_PROMOS[normalized];
  if (!promo) {
    return { valid: false, error: `Promo code "${normalized}" is not valid.` };
  }

  if (subtotal < promo.minSubtotal) {
    return {
      valid: false,
      error: `Promo "${promo.code}" requires a minimum subtotal of $${promo.minSubtotal.toFixed(2)}.`,
    };
  }

  let discountAmount = 0;
  if (promo.discountType === 'percent') {
    discountAmount = Number(((subtotal * promo.discountValue) / 100).toFixed(2));
  } else if (promo.discountType === 'fixed') {
    discountAmount = Number(Math.min(subtotal, promo.discountValue).toFixed(2));
  }

  return {
    valid: true,
    promo,
    discountAmount,
  };
}
