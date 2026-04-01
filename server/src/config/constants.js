// ============================================================================
// Application Constants & Default Configuration
// All monetary values in PAISE (1 ₹ = 100 paise). ₹150 = 15000.
// These are defaults; runtime values come from AdminConfig in the database.
// ============================================================================

module.exports = {
  // ─── Reward Defaults (in paise) ───────────────────────────────────────
  REWARDS: {
    BASE_REFERRER_REWARD: 15000,       // ₹150 for referrer on successful referral
    BASE_REFEREE_REWARD: 10000,        // ₹100 welcome bonus for referee
    PURCHASE_REWARD_PERCENT: 5,        // 5% of order value as purchase reward
  },

  // ─── Gamification Tiers ───────────────────────────────────────────────
  TIERS: {
    BRONZE: { min: 0, max: 4, multiplier: 1.0 },
    SILVER: { min: 5, max: 14, multiplier: 1.25 },
    GOLD:   { min: 15, max: Infinity, multiplier: 1.5 },
  },

  // ─── Milestone Bonuses (in paise) ─────────────────────────────────────
  MILESTONES: [
    { referralCount: 5,  bonus: 20000, label: '5th Referral Bonus' },
    { referralCount: 10, bonus: 50000, label: '10th Referral Bonus' },
    { referralCount: 25, bonus: 100000, label: '25th Referral Bonus' },
  ],

  // ─── Hot Streak ───────────────────────────────────────────────────────
  HOT_STREAK: {
    REQUIRED_REFERRALS: 3,    // 3 referrals
    WINDOW_DAYS: 7,           // within 7 days
    BONUS: 30000,             // ₹300 bonus
  },

  // ─── Fraud Detection Weights ──────────────────────────────────────────
  FRAUD_WEIGHTS: {
    DEVICE_MATCH: 50,
    PHONE_MATCH: 40,
    EMAIL_MATCH: 30,
    PAYMENT_MATCH: 25,
    ADDRESS_MATCH: 35,
  },

  // ─── Fraud Score Thresholds ───────────────────────────────────────────
  FRAUD_THRESHOLDS: {
    AUTO_APPROVE_MAX: 50,     // 0-50: auto approve
    MANUAL_REVIEW_MAX: 80,    // 51-80: hold for review
    // 81+: auto reject
  },

  // ─── Order Validation ─────────────────────────────────────────────────
  RETURN_WINDOW_DAYS: 15,

  // ─── Referral Code ────────────────────────────────────────────────────
  REFERRAL_CODE_LENGTH: 8,

  // ─── Webhook Events ───────────────────────────────────────────────────
  WEBHOOK_EVENTS: {
    REFERRAL_CLICKED: 'referral_clicked',
    REFERRAL_SIGNED_UP: 'referral_signed_up',
    ORDER_PLACED: 'order_placed',
    ORDER_VALIDATED: 'order_validated',
    REWARD_CREDITED: 'reward_credited',
    FRAUD_FLAGGED: 'fraud_flagged',
    TIER_UPGRADED: 'tier_upgraded',
  },

  // ─── Webhook Retry ────────────────────────────────────────────────────
  WEBHOOK_RETRY: {
    MAX_ATTEMPTS: 3,
    DELAYS_MS: [60000, 300000, 1800000], // 1m, 5m, 30m
  },

  // ─── System Ledger Account Names ──────────────────────────────────────
  SYSTEM_ACCOUNTS: {
    COMPANY_EXPENSE: 'company_marketing_expense',
    PENDING_POOL: 'pending_reward_pool',
  },
};
