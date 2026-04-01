// ============================================================================
// Referral Service
// Manages referral code generation, click/signup tracking, and stats.
// ============================================================================

const prisma = require('../config/database');
const { generateReferralCode } = require('../utils/codeGenerator');
const FraudService = require('./fraud.service');
const GamificationService = require('./gamification.service');
const WalletService = require('./wallet.service');
const WebhookService = require('./webhook.service');
const { REWARDS, HOT_STREAK, WEBHOOK_EVENTS } = require('../config/constants');

const ReferralService = {
  async createReferralCode(userId) {
    let attempts = 0;
    while (attempts < 5) {
      try {
        const code = generateReferralCode();
        return await prisma.referralCode.create({ data: { code, userId } });
      } catch (err) {
        if (err.code === 'P2002') { attempts++; continue; }
        throw err;
      }
    }
    throw new Error('Failed to generate unique referral code');
  },

  async getUserCode(userId) {
    return prisma.referralCode.findUnique({ where: { userId } });
  },

  async validateCode(code) {
    const rc = await prisma.referralCode.findUnique({
      where: { code },
      include: { user: { select: { id: true, name: true, tier: true } } },
    });
    if (!rc || !rc.isActive) return { valid: false, message: 'Invalid or inactive referral code' };
    return { valid: true, referralCode: rc };
  },

  async trackClick(code, metadata = {}) {
    const rc = await prisma.referralCode.findUnique({ where: { code } });
    if (!rc) throw Object.assign(new Error('Invalid referral code'), { statusCode: 404 });

    const event = await prisma.referralEvent.create({
      data: {
        referralCodeId: rc.id, eventType: 'clicked',
        metadata, ipAddress: metadata.ipAddress || null, userAgent: metadata.userAgent || null,
      },
    });

    WebhookService.dispatch(WEBHOOK_EVENTS.REFERRAL_CLICKED, {
      referralCode: code, referrerId: rc.userId, metadata,
    }).catch(() => {});

    return event;
  },

  async processSignup(code, refereeId, userInfo = {}) {
    const rc = await prisma.referralCode.findUnique({ where: { code } });
    if (!rc) throw Object.assign(new Error('Invalid referral code'), { statusCode: 404 });
    if (rc.userId === refereeId) throw Object.assign(new Error('Cannot refer yourself'), { statusCode: 400 });

    const existing = await prisma.referral.findUnique({ where: { refereeId } });
    if (existing) throw Object.assign(new Error('User already has a referral'), { statusCode: 409 });

    const referral = await prisma.referral.create({
      data: { referralCodeId: rc.id, referrerId: rc.userId, refereeId, status: 'SIGNED_UP' },
    });

    await prisma.referralEvent.create({
      data: { referralCodeId: rc.id, referralId: referral.id, eventType: 'signed_up', metadata: { refereeId } },
    });

    const fraudResult = await FraudService.runFraudCheck(referral.id, rc.userId, refereeId);

    if (fraudResult.decision === 'APPROVED') {
      await prisma.rewardTransition.create({
        data: { referralId: referral.id, toStatus: 'CREDITED', amount: REWARDS.BASE_REFEREE_REWARD, rewardType: 'referee_bonus', reason: 'Welcome bonus for signing up via referral' },
      });
      await WalletService.creditWallet(refereeId, REWARDS.BASE_REFEREE_REWARD, 'referee_bonus', referral.id,
        `Welcome bonus: ₹${REWARDS.BASE_REFEREE_REWARD / 100} for joining via ${code}`, { ...userInfo, referralCode: code });
    }

    WebhookService.dispatch(WEBHOOK_EVENTS.REFERRAL_SIGNED_UP, {
      referralId: referral.id, referralCode: code, referrerId: rc.userId, refereeId,
      fraudScore: fraudResult.totalScore, fraudDecision: fraudResult.decision,
    }).catch(() => {});

    return { referral, fraudResult };
  },

  async processOrder(orderId, userId) {
    const referral = await prisma.referral.findUnique({
      where: { refereeId: userId },
      include: {
        referralCode: true,
        referrer: { select: { id: true, email: true, phone: true, totalReferrals: true, tier: true } },
        referee: { select: { email: true, phone: true } },
      },
    });
    if (!referral || referral.fraudDecision !== 'APPROVED') return null;

    await prisma.referral.update({ where: { id: referral.id }, data: { status: 'ORDERED' } });
    await prisma.referralEvent.create({
      data: { referralCodeId: referral.referralCodeId, referralId: referral.id, eventType: 'ordered', metadata: { orderId } },
    });

    const multiplier = await GamificationService.getTierMultiplier(referral.referrerId);
    const referrerReward = Math.round(REWARDS.BASE_REFERRER_REWARD * multiplier);

    await prisma.rewardTransition.create({
      data: { referralId: referral.id, toStatus: 'PENDING', amount: referrerReward, rewardType: 'referrer_bonus',
        reason: `Referral bonus (${multiplier}x ${referral.referrer.tier} tier)` },
    });

    const updatedReferrer = await prisma.user.update({
      where: { id: referral.referrerId }, data: { totalReferrals: { increment: 1 } },
    });

    const tierResult = await GamificationService.updateUserTier(referral.referrerId);
    if (tierResult?.upgraded) {
      WebhookService.dispatch(WEBHOOK_EVENTS.TIER_UPGRADED, {
        userId: referral.referrerId, oldTier: tierResult.oldTier, newTier: tierResult.newTier,
      }).catch(() => {});
    }

    const milestone = GamificationService.checkMilestone(updatedReferrer.totalReferrals);
    if (milestone) {
      await prisma.rewardTransition.create({
        data: { referralId: referral.id, toStatus: 'PENDING', amount: milestone.bonus, rewardType: 'milestone', reason: milestone.label },
      });
    }

    const hasHotStreak = await GamificationService.checkHotStreak(referral.referrerId);
    if (hasHotStreak) {
      await prisma.rewardTransition.create({
        data: { referralId: referral.id, toStatus: 'PENDING', amount: HOT_STREAK.BONUS, rewardType: 'hot_streak',
          reason: `Hot Streak: ${HOT_STREAK.REQUIRED_REFERRALS} referrals in ${HOT_STREAK.WINDOW_DAYS} days` },
      });
    }

    WebhookService.dispatch(WEBHOOK_EVENTS.ORDER_PLACED, {
      referralId: referral.id, orderId, referrerId: referral.referrerId, refereeId: userId, pendingReward: referrerReward,
    }).catch(() => {});

    return { referral, referrerReward, multiplier, tierUpgrade: tierResult, milestone, hotStreak: hasHotStreak };
  },

  async confirmRewards(referralId) {
    const pendingRewards = await prisma.rewardTransition.findMany({ where: { referralId, toStatus: 'PENDING' } });
    const referral = await prisma.referral.findUnique({
      where: { id: referralId },
      include: { referrer: { select: { id: true, email: true, phone: true } }, referralCode: { select: { code: true } } },
    });
    if (!referral) return [];

    const credited = [];
    for (const reward of pendingRewards) {
      await prisma.rewardTransition.create({
        data: { referralId, fromStatus: 'PENDING', toStatus: 'CONFIRMED', amount: reward.amount, rewardType: reward.rewardType, reason: 'Order validated' },
      });
      await prisma.rewardTransition.create({
        data: { referralId, fromStatus: 'CONFIRMED', toStatus: 'CREDITED', amount: reward.amount, rewardType: reward.rewardType, reason: 'Funds credited' },
      });
      await WalletService.creditWallet(referral.referrer.id, reward.amount, reward.rewardType, referralId,
        `${reward.reason || reward.rewardType}: ₹${reward.amount / 100}`,
        { email: referral.referrer.email, phone: referral.referrer.phone, referralCode: referral.referralCode.code });
      credited.push(reward);
    }

    await prisma.referral.update({ where: { id: referralId }, data: { status: 'COMPLETED' } });
    WebhookService.dispatch(WEBHOOK_EVENTS.REWARD_CREDITED, {
      referralId, referrerId: referral.referrer.id,
      rewards: credited.map(r => ({ type: r.rewardType, amount: r.amount })),
    }).catch(() => {});

    return credited;
  },

  async getStats(userId) {
    const [totalReferrals, successfulReferrals, pendingReferrals, totalEarnings, recentReferrals] = await Promise.all([
      prisma.referral.count({ where: { referrerId: userId } }),
      prisma.referral.count({ where: { referrerId: userId, status: { in: ['ORDERED', 'DELIVERED', 'COMPLETED'] } } }),
      prisma.referral.count({ where: { referrerId: userId, status: 'SIGNED_UP' } }),
      prisma.rewardTransition.aggregate({ where: { referral: { referrerId: userId }, toStatus: 'CREDITED' }, _sum: { amount: true } }),
      prisma.referral.findMany({
        where: { referrerId: userId },
        include: {
          referee: { select: { name: true, email: true } },
          events: { orderBy: { createdAt: 'desc' } },
          rewardTransitions: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' }, take: 20,
      }),
    ]);

    const referralCode = await prisma.referralCode.findUnique({ where: { userId } });
    const clickCount = referralCode
      ? await prisma.referralEvent.count({ where: { referralCodeId: referralCode.id, eventType: 'clicked' } })
      : 0;

    return {
      totalReferrals, successfulReferrals, pendingReferrals,
      totalEarnings: totalEarnings._sum.amount || 0, clickCount,
      conversionRate: clickCount > 0 ? Math.round((successfulReferrals / clickCount) * 100) : 0,
      recentReferrals: recentReferrals.map(r => ({
        id: r.id, refereeName: r.referee.name, refereeEmail: r.referee.email,
        status: r.status, fraudDecision: r.fraudDecision,
        events: r.events.map(e => ({ type: e.eventType, date: e.createdAt })),
        rewards: r.rewardTransitions.map(rt => ({ type: rt.rewardType, amount: rt.amount, status: rt.toStatus, date: rt.createdAt })),
        createdAt: r.createdAt,
      })),
    };
  },

  async getTimeline(userId) {
    const rc = await prisma.referralCode.findUnique({ where: { userId } });
    if (!rc) return [];
    const events = await prisma.referralEvent.findMany({
      where: { referralCodeId: rc.id },
      include: { referral: { include: { referee: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' }, take: 50,
    });
    return events.map(e => ({
      id: e.id, type: e.eventType, refereeName: e.referral?.referee?.name || 'Anonymous',
      date: e.createdAt, metadata: e.metadata,
    }));
  },
};

module.exports = ReferralService;
