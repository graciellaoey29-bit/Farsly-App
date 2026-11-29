import { useState, useEffect, useCallback, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AuthContext } from '../../context/AuthContext';
import { ShopContext } from '../../context/ShopContext';
import Navbar from '../../components/Navbar';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import { Reveal, StaggerGrid, StaggerItem } from '../../components/Motion';
import {
  apiGetMembership,
  apiGetMembershipPlans,
  apiEnrollMembership,
  apiUpgradeMembership,
  apiRenewMembership,
  apiRedeemVoucher,
} from '../../utils/api';
import './MembershipPage.css';

const customerLinks = [
  { label: 'Home', href: '/' },
  { label: 'Menu', href: '/menu' },
  { label: 'Membership', href: '/membership' },
];

export default function MembershipPage() {
  const { user, logout } = useContext(AuthContext);
  const { favorites, cartCount } = useContext(ShopContext);
  const navigate = useNavigate();

  const [enrolled, setEnrolled] = useState(false);
  const [membership, setMembership] = useState(null);
  const [tiers, setTiers] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [redemptions, setRedemptions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const isCustomer = user?.role === 'customer';
  const isRestaurant = user?.role === 'restaurant';

  const applyPayload = (data) => {
    setEnrolled(Boolean(data.enrolled));
    setMembership(data.membership || null);
    setTiers(data.tiers || []);
    setVouchers(data.vouchers || []);
    setRedemptions(data.redemptions || []);
  };

  const fetchMembershipData = useCallback(async () => {
    if (isCustomer) {
      return apiGetMembership();
    }
    const plans = await apiGetMembershipPlans();
    return {
      enrolled: false,
      membership: null,
      tiers: plans.tiers || [],
      vouchers: plans.vouchers || [],
      redemptions: [],
    };
  }, [isCustomer]);

  const reloadMembership = () => {
    setError(null);
    setLoading(true);
    fetchMembershipData()
      .then((data) => {
        applyPayload(data);
      })
      .catch((err) => {
        setError(err.message || 'Unable to load Farsly Club membership.');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    let isMounted = true;
    fetchMembershipData()
      .then((data) => {
        if (isMounted) {
          applyPayload(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message || 'Unable to load Farsly Club membership.');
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
  }, [fetchMembershipData]);

  const showToast = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  };

  const handleEnroll = async (tier = 'Seedling') => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      setActionLoading(`enroll-${tier}`);
      const data = await apiEnrollMembership(tier);
      applyPayload(data);
      showToast(
        'success',
        `Welcome to Farsly Club! You are now a ${data.membership?.tier || tier} member with ${data.membership?.points || 50} bonus points.`
      );
    } catch (err) {
      showToast('error', err.message || 'Could not complete enrollment.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpgrade = async (tier) => {
    if (!membership || membership.tier === tier) return;
    try {
      setActionLoading(`tier-${tier}`);
      const data = await apiUpgradeMembership(tier);
      applyPayload(data);
      showToast('success', `Updated your Farsly Club tier to ${tier}.`);
    } catch (err) {
      showToast('error', err.message || 'Could not update tier.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRenew = async () => {
    try {
      setActionLoading('renew');
      const data = await apiRenewMembership();
      applyPayload(data);
      showToast('success', 'Membership renewed for another full year!');
    } catch (err) {
      showToast('error', err.message || 'Could not renew membership.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRedeem = async (voucher) => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!enrolled || !membership) {
      showToast('error', 'Please join Farsly Club before redeeming rewards.');
      return;
    }
    try {
      setActionLoading(`redeem-${voucher.code}`);
      const data = await apiRedeemVoucher(voucher.code);
      applyPayload(data);
      showToast('success', `Reward redeemed! Voucher code "${voucher.code}" added to your history.`);
    } catch (err) {
      showToast('error', err.message || 'Could not redeem reward.');
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const parsed = new Date(dateStr.replace(' ', 'T') + (dateStr.includes('Z') ? '' : 'Z'));
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const isExpired = membership?.status === 'expired';
  const claimedCodes = new Set(redemptions.map((r) => r.voucherCode));

  return (
    <div className="membership-page page">
      <Navbar
        brand="FARSLY"
        links={customerLinks}
        activePath="/membership"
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

      <main className="membership-main container">
        <PageHeader
          title="Farsly Club Membership"
          description="Earn points on every organic bowl and unlock curated seasonal rewards."
        />

        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`membership-toast membership-toast--${feedback.type}`}
            role="status"
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              className="membership-toast-close"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss notification"
            >
              &times;
            </button>
          </motion.div>
        )}

        {loading ? (
          <div>
            <div className="farsly-skeleton membership-skeleton-hero" />
            <div className="farsly-skeleton-grid">
              {[1, 2, 3].map((n) => (
                <div key={n} className="farsly-skeleton farsly-skeleton-card" />
              ))}
            </div>
          </div>
        ) : error ? (
          <EmptyState
            title="Unable to load Farsly Club"
            message={error}
            actionLabel="Retry"
            onAction={reloadMembership}
          />
        ) : (
          <>
            {/* ══════════════════════════════════════
                1. HERO MEMBERSHIP STATUS OR SIGNUP CTA
               ══════════════════════════════════════ */}
            <Reveal>
              {enrolled && membership ? (
                <section className="membership-hero-card">
                  <div className="membership-hero-top">
                    <div className="membership-brand-row">
                      <span>FARSLY CLUB</span>
                    </div>
                    <span
                      className={`membership-tier-pill ${
                        isExpired ? 'membership-tier-pill--expired' : ''
                      }`}
                    >
                      {isExpired ? 'EXPIRED' : `${membership.tier} TIER`}
                    </span>
                  </div>

                  <div className="membership-hero-grid">
                    <div>
                      <h2 className="membership-hero-name">{user?.name || 'Valued Member'}</h2>
                      <p className="membership-hero-meta">
                        Member ID: {membership.memberCode} &bull;{' '}
                        {isExpired ? 'Expired on ' : 'Renews '}
                        {formatDate(membership.expiresAt)}
                      </p>

                      <div className="membership-progress-block">
                        <div className="membership-progress-labels">
                          <span>
                            {membership.nextTier
                              ? `${membership.pointsToNextTier} pts to ${membership.nextTier} Tier`
                              : 'Top Tier Unlocked'}
                          </span>
                          <span className="membership-progress-percent">
                            {membership.progressPercent}%
                          </span>
                        </div>
                        <div className="membership-progress-track">
                          <motion.div
                            className="membership-progress-fill"
                            initial={{ width: 0 }}
                            animate={{ width: `${membership.progressPercent}%` }}
                            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="membership-points-panel">
                      <div>
                        <span className="membership-points-label">Available Points</span>
                        <span className="membership-points-value">{membership.points} pts</span>
                      </div>
                      <span className="membership-rate-badge">Earn 1 pt / $1</span>
                    </div>
                  </div>

                  {isExpired && (
                    <div className="membership-expired-banner">
                      <span>
                        Your annual Farsly Club membership has expired. Renew now to unlock rewards.
                      </span>
                      <Button
                        variant="primary"
                        onClick={handleRenew}
                        disabled={actionLoading === 'renew'}
                      >
                        {actionLoading === 'renew' ? 'Renewing...' : 'Renew Membership'}
                      </Button>
                    </div>
                  )}
                </section>
              ) : (
                <section className="membership-hero-card">
                  <div className="membership-hero-top">
                    <div className="membership-brand-row">
                      <span>FARSLY CLUB</span>
                    </div>
                    <span className="membership-tier-pill">FREE TO JOIN</span>
                  </div>

                  <h2 className="membership-hero-name">Nourishment That Rewards You</h2>
                  <p className="membership-nonmember-desc">
                    Join Farsly Club to earn 1 point per $1 spent on every organic order, unlock up
                    to 15% member discounts, and redeem complimentary bowls and drinks.
                  </p>

                  <div className="membership-hero-actions">
                    {isRestaurant ? (
                      <span className="membership-rate-badge">
                        Loyalty enrollment is reserved for customer accounts
                      </span>
                    ) : user ? (
                      <Button
                        variant="primary"
                        onClick={() => handleEnroll('Seedling')}
                        disabled={actionLoading === 'enroll-Seedling'}
                      >
                        {actionLoading === 'enroll-Seedling'
                          ? 'Joining...'
                          : 'Join Farsly Club (+50 Bonus Pts)'}
                      </Button>
                    ) : (
                      <>
                        <Button variant="primary" onClick={() => navigate('/login')}>
                          Sign In to Join
                        </Button>
                        <Button variant="secondary" onClick={() => navigate('/signup')}>
                          Create Account
                        </Button>
                      </>
                    )}
                  </div>
                </section>
              )}
            </Reveal>

            {/* ══════════════════════════════════════
                2. MEMBERSHIP TIERS BREAKDOWN
               ══════════════════════════════════════ */}
            <section className="membership-section">
              <Reveal className="membership-section-header">
                <h2>Membership Tiers</h2>
                <p>Unlock richer organic benefits as you dine with Farsly.</p>
              </Reveal>

              <StaggerGrid className="membership-tiers-grid">
                {tiers.map((tier) => {
                  const isCurrent = enrolled && membership?.tier === tier.id;
                  return (
                    <StaggerItem
                      key={tier.id}
                      className={`membership-tier-card ${isCurrent ? 'active' : ''}`}
                    >
                      <div>
                        <div className="membership-tier-head">
                          <span className="membership-tier-emoji" aria-hidden="true">
                            {tier.emoji}
                          </span>
                          <div>
                            <h3 className="membership-tier-name">
                              {tier.name} {isCurrent ? '(Current)' : ''}
                            </h3>
                            <span className="membership-tier-range">{tier.rangeLabel}</span>
                          </div>
                        </div>

                        <ul className="membership-tier-perks">
                          {tier.perks.map((perk, idx) => (
                            <li key={idx}>
                              <span className="membership-tier-check">&bull;</span>
                              <span>{perk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {enrolled && !isCurrent && (
                        <Button
                          variant="outline"
                          onClick={() => handleUpgrade(tier.id)}
                          disabled={actionLoading === `tier-${tier.id}`}
                        >
                          {actionLoading === `tier-${tier.id}`
                            ? 'Updating...'
                            : `Switch to ${tier.name}`}
                        </Button>
                      )}
                    </StaggerItem>
                  );
                })}
              </StaggerGrid>
            </section>

            {/* ══════════════════════════════════════
                3. AVAILABLE VOUCHERS & REWARDS
               ══════════════════════════════════════ */}
            <section className="membership-section">
              <Reveal className="membership-section-header">
                <h2>Available Vouchers &amp; Rewards</h2>
                <p>Redeem points for handcrafted drinks and signature bowls.</p>
              </Reveal>

              <StaggerGrid className="membership-vouchers-grid">
                {vouchers.map((voucher) => {
                  const pointsBalance = membership?.points || 0;
                  const canAfford = enrolled && !isExpired && pointsBalance >= voucher.pointsRequired;
                  const alreadyClaimedFree = voucher.isFree && claimedCodes.has(voucher.code);

                  return (
                    <StaggerItem key={voucher.code} className="membership-voucher-card">
                      <div>
                        <span className="membership-voucher-code">{voucher.code}</span>
                        <h3 className="membership-voucher-title">{voucher.title}</h3>
                        <p className="membership-voucher-desc">{voucher.description}</p>
                      </div>

                      {voucher.isFree ? (
                        <Button
                          variant={alreadyClaimedFree ? 'secondary' : 'primary'}
                          onClick={() => handleRedeem(voucher)}
                          disabled={
                            alreadyClaimedFree ||
                            !enrolled ||
                            isExpired ||
                            actionLoading === `redeem-${voucher.code}`
                          }
                        >
                          {actionLoading === `redeem-${voucher.code}`
                            ? 'Claiming...'
                            : alreadyClaimedFree
                            ? 'Claimed'
                            : 'Claim Free'}
                        </Button>
                      ) : (
                        <Button
                          variant={canAfford ? 'primary' : 'secondary'}
                          onClick={() => handleRedeem(voucher)}
                          disabled={!canAfford || actionLoading === `redeem-${voucher.code}`}
                        >
                          {actionLoading === `redeem-${voucher.code}`
                            ? 'Redeeming...'
                            : `Redeem (${voucher.pointsRequired} pts)`}
                        </Button>
                      )}
                    </StaggerItem>
                  );
                })}
              </StaggerGrid>
            </section>

            {/* ══════════════════════════════════════
                4. REDEMPTION HISTORY (ACTIVE MEMBERS)
               ══════════════════════════════════════ */}
            {enrolled && (
              <section className="membership-section">
                <Reveal className="membership-section-header">
                  <h2>Redemption History</h2>
                  <p>Your claimed vouchers and points activity.</p>
                </Reveal>

                {redemptions.length === 0 ? (
                  <EmptyState
                    title="No rewards redeemed yet"
                    message="Claim your welcome reward or earn points on your next order to unlock vouchers."
                    actionLabel="Explore Menu"
                    onAction={() => navigate('/menu')}
                  />
                ) : (
                  <div className="membership-history-list">
                    {redemptions.map((entry) => (
                      <div key={entry.id} className="membership-history-row">
                        <div>
                          <div className="membership-history-title">{entry.voucherTitle}</div>
                          <div className="membership-history-meta">
                            Code: {entry.voucherCode} &bull; {formatDate(entry.redeemedAt)}
                          </div>
                        </div>
                        <span className="membership-history-points">
                          {entry.pointsSpent > 0 ? `-${entry.pointsSpent} pts` : 'Free'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
