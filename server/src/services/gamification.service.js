// ============================================================================
// Gamification Engine Service
// Manages tier progression (Bronze → Silver → Gold), milestone bonuses,
// and Hot Streak detection (3 referrals in 7 days).
// ============================================================================

const prisma = require('../config/database');
const { TIERS, MILESTONES, HOT_STREAK } = require('../config/constants');

const GamificationService = {
  /**
   * Calculate the appropriate tier for a given referral count.
   * @param {number} totalReferrals
   * @returns {{ tier: string, multiplier: number, nextTier: string|null, referralsToNext: number }}
   */
  calculateTier(totalReferrals) {
    if (totalReferrals >= TIERS.GOLD.min) {
      return {
        tier: 'GOLD',
        multiplier: TIERS.GOLD.multiplier,
        nextTier: null,
        referralsToNext: 0,
        progress: 100,
      };
    }
    if (totalReferrals >= TIERS.SILVER.min) {
      return {
        tier: 'SILVER',
        multiplier: TIERS.SILVER.multiplier,
        nextTier: 'GOLD',
        referralsToNext: TIERS.GOLD.min - totalReferrals,
        progress: Math.round(((totalReferrals - TIERS.SILVER.min) / (TIERS.GOLD.min - TIERS.SILVER.min)) * 100),
      };
    }
    return {
      tier: 'BRONZE',
      multiplier: TIERS.BRONZE.multiplier,
      nextTier: 'SILVER',
      referralsToNext: TIERS.SILVER.min - totalReferrals,
      progress: Math.round((totalReferrals / TIERS.SILVER.min) * 100),
    };
  },

  /**
   * Update user's tier based on current referral count.
   * Returns tier change info if upgraded.
   */
  async updateUserTier(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { totalReferrals: true, tier: true },
    });

    if (!user) return null;

    const { tier: newTier } = this.calculateTier(user.totalReferrals);
    const oldTier = user.tier;

    if (newTier !== oldTier) {
      await prisma.user.update({
        where: { id: userId },
        data: { tier: newTier },
      });

      return { upgraded: true, oldTier, newTier, totalReferrals: user.totalReferrals };
    }

    return { upgraded: false, tier: oldTier, totalReferrals: user.totalReferrals };
  },

  /**
   * Check if the user has reached any milestone bonuses.
   * @returns {object|null} The milestone bonus to award, or null.
   */
  checkMilestone(totalReferrals) {
    const milestone = MILESTONES.find(m => m.referralCount === totalReferrals);
    return milestone || null;
  },

  /**
   * Check for "Hot Streak" — 3 successful referrals within 7 days.
   * @param {string} userId - The referrer's user ID
   * @returns {boolean} Whether the hot streak bonus should be awarded
   */
  async checkHotStreak(userId) {
    const windowStart = new Date();
    windowStart.setDate(windowStart.getDate() - HOT_STREAK.WINDOW_DAYS);

    const recentReferrals = await prisma.referral.count({
      where: {
        referrerId: userId,
        status: { in: ['SIGNED_UP', 'ORDERED', 'DELIVERED', 'COMPLETED'] },
        createdAt: { gte: windowStart },
      },
    });

    // Check if exactly at threshold (to avoid awarding multiple times)
    if (recentReferrals === HOT_STREAK.REQUIRED_REFERRALS) {
      // Verify we haven't already given a hot streak bonus in this window
      const existingBonus = await prisma.rewardTransition.findFirst({
        where: {
          rewardType: 'hot_streak',
          createdAt: { gte: windowStart },
          referral: { referrerId: userId },
        },
      });

      return !existingBonus;
    }

    return false;
  },

  /**
   * Get the tier reward multiplier for a user.
   */
  async getTierMultiplier(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { tier: true, totalReferrals: true },
    });

    if (!user) return 1.0;
    return TIERS[user.tier]?.multiplier || 1.0;
  },

  /**
   * Get full gamification status for a user (dashboard display).
   */
  async getStatus(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { tier: true, totalReferrals: true },
    });

    if (!user) return null;

    const tierInfo = this.calculateTier(user.totalReferrals);
    const nextMilestone = MILESTONES.find(m => m.referralCount > user.totalReferrals);

    // Check active hot streak
    const windowStart = new Date();
    windowStart.setDate(windowStart.getDate() - HOT_STREAK.WINDOW_DAYS);

    const recentReferrals = await prisma.referral.count({
      where: {
        referrerId: userId,
        status: { in: ['SIGNED_UP', 'ORDERED', 'DELIVERED', 'COMPLETED'] },
        createdAt: { gte: windowStart },
      },
    });

    return {
      ...tierInfo,
      totalReferrals: user.totalReferrals,
      hotStreak: {
        active: recentReferrals >= HOT_STREAK.REQUIRED_REFERRALS,
        current: recentReferrals,
        required: HOT_STREAK.REQUIRED_REFERRALS,
        windowDays: HOT_STREAK.WINDOW_DAYS,
      },
      nextMilestone: nextMilestone ? {
        referralCount: nextMilestone.referralCount,
        bonus: nextMilestone.bonus,
        label: nextMilestone.label,
        referralsAway: nextMilestone.referralCount - user.totalReferrals,
      } : null,
      milestones: MILESTONES.map(m => ({
        ...m,
        achieved: user.totalReferrals >= m.referralCount,
      })),
    };
  },
};

module.exports = GamificationService;
