// ============================================================================
// Fraud Detection Engine
// 5-layer fraud prevention framework with weighted scoring.
// Layers: Device Fingerprint, Phone/Email, Payment, Address, Order Validation.
// Score thresholds: 0-50 approve, 51-80 hold, 81+ reject.
// ============================================================================

const prisma = require('../config/database');
const { FRAUD_WEIGHTS, FRAUD_THRESHOLDS } = require('../config/constants');
const { compareAddresses } = require('../utils/addressMatcher');

const FraudService = {
  /**
   * Run the full 5-layer fraud check pipeline on a referral.
   * @param {string} referralId - The referral to evaluate
   * @param {string} referrerId - The referrer's user ID
   * @param {string} refereeId - The referee's user ID
   * @returns {object} { totalScore, decision, signals, fraudCheck }
   */
  async runFraudCheck(referralId, referrerId, refereeId) {
    const signals = [];

    // Run all layers
    const [deviceScore, contactScore, paymentScore, addressScore] = await Promise.all([
      this.checkDeviceFingerprint(referrerId, refereeId),
      this.checkPhoneEmail(referrerId, refereeId),
      this.checkPaymentMethods(referrerId, refereeId),
      this.checkAddressMatch(referrerId, refereeId),
    ]);

    signals.push(...deviceScore.signals);
    signals.push(...contactScore.signals);
    signals.push(...paymentScore.signals);
    signals.push(...addressScore.signals);

    // Calculate total score
    const totalScore = signals.reduce((sum, s) => sum + s.score, 0);

    // Determine decision
    let decision = 'APPROVED';
    if (totalScore > FRAUD_THRESHOLDS.MANUAL_REVIEW_MAX) {
      decision = 'REJECTED';
    } else if (totalScore > FRAUD_THRESHOLDS.AUTO_APPROVE_MAX) {
      decision = 'HELD';
    }

    // Build score breakdown
    const scoreBreakdown = {};
    for (const signal of signals) {
      scoreBreakdown[signal.signalType] = signal.score;
    }

    // Persist fraud check and signals
    const fraudCheck = await prisma.$transaction(async (tx) => {
      const check = await tx.fraudCheck.create({
        data: {
          referralId,
          totalScore,
          decision,
          scoreBreakdown,
        },
      });

      if (signals.length > 0) {
        await tx.fraudSignal.createMany({
          data: signals.map(s => ({
            fraudCheckId: check.id,
            layer: s.layer,
            signalType: s.signalType,
            score: s.score,
            details: s.details,
          })),
        });
      }

      // Update referral with fraud decision
      await tx.referral.update({
        where: { id: referralId },
        data: { fraudScore: totalScore, fraudDecision: decision },
      });

      return check;
    });

    return { totalScore, decision, signals, fraudCheck };
  },

  /**
   * Layer 1: Device Fingerprinting
   * Check if the referee's device matches the referrer's device.
   */
  async checkDeviceFingerprint(referrerId, refereeId) {
    const signals = [];

    const [referrerDevices, refereeDevices] = await Promise.all([
      prisma.deviceFingerprint.findMany({ where: { userId: referrerId } }),
      prisma.deviceFingerprint.findMany({ where: { userId: refereeId } }),
    ]);

    // Check for matching fingerprint hashes
    const referrerHashes = new Set(referrerDevices.map(d => d.fingerprintHash));
    const matchingDevices = refereeDevices.filter(d => referrerHashes.has(d.fingerprintHash));

    if (matchingDevices.length > 0) {
      signals.push({
        layer: 'device',
        signalType: 'device_match',
        score: FRAUD_WEIGHTS.DEVICE_MATCH,
        details: {
          message: 'Referee device fingerprint matches referrer device',
          matchCount: matchingDevices.length,
        },
      });
    }

    // Also check if device is used by ANY other user (possible fraud ring)
    if (refereeDevices.length > 0) {
      const otherUsers = await prisma.deviceFingerprint.findMany({
        where: {
          fingerprintHash: { in: refereeDevices.map(d => d.fingerprintHash) },
          userId: { notIn: [referrerId, refereeId] },
        },
        select: { userId: true },
        distinct: ['userId'],
      });

      if (otherUsers.length >= 3) {
        signals.push({
          layer: 'device',
          signalType: 'device_shared_multiple',
          score: 20,
          details: {
            message: `Device used by ${otherUsers.length + 1} accounts`,
            accountCount: otherUsers.length + 1,
          },
        });
      }
    }

    return { signals };
  },

  /**
   * Layer 2: Phone & Email Duplication
   * Check if the referee's phone/email matches any existing user beyond normal.
   */
  async checkPhoneEmail(referrerId, refereeId) {
    const signals = [];

    const [referrer, referee] = await Promise.all([
      prisma.user.findUnique({ where: { id: referrerId }, select: { phone: true, email: true } }),
      prisma.user.findUnique({ where: { id: refereeId }, select: { phone: true, email: true } }),
    ]);

    if (!referrer || !referee) return { signals };

    // Phone match check
    if (referrer.phone === referee.phone) {
      signals.push({
        layer: 'phone_email',
        signalType: 'phone_match',
        score: FRAUD_WEIGHTS.PHONE_MATCH,
        details: { message: 'Referee phone matches referrer phone' },
      });
    }

    // Email domain + pattern match (e.g., priya1@gmail.com, priya2@gmail.com)
    const referrerEmailBase = referrer.email.split('@')[0].replace(/\d+$/, '');
    const refereeEmailBase = referee.email.split('@')[0].replace(/\d+$/, '');
    const referrerDomain = referrer.email.split('@')[1];
    const refereeDomain = referee.email.split('@')[1];

    if (referrerEmailBase === refereeEmailBase && referrerDomain === refereeDomain) {
      signals.push({
        layer: 'phone_email',
        signalType: 'email_pattern_match',
        score: FRAUD_WEIGHTS.EMAIL_MATCH,
        details: {
          message: 'Email addresses follow similar pattern',
          referrer: referrer.email,
          referee: referee.email,
        },
      });
    }

    return { signals };
  },

  /**
   * Layer 3: Payment Method Validation
   * Check if the same UPI/card is used across referrer and referee accounts.
   */
  async checkPaymentMethods(referrerId, refereeId) {
    const signals = [];

    const [referrerPayments, refereePayments] = await Promise.all([
      prisma.paymentMethod.findMany({ where: { userId: referrerId } }),
      prisma.paymentMethod.findMany({ where: { userId: refereeId } }),
    ]);

    const referrerIdentifiers = new Set(referrerPayments.map(p => p.identifier));
    const matchingPayments = refereePayments.filter(p => referrerIdentifiers.has(p.identifier));

    if (matchingPayments.length > 0) {
      signals.push({
        layer: 'payment',
        signalType: 'payment_match',
        score: FRAUD_WEIGHTS.PAYMENT_MATCH,
        details: {
          message: 'Same payment method used across referrer and referee accounts',
          matchCount: matchingPayments.length,
          types: matchingPayments.map(p => p.type),
        },
      });
    }

    return { signals };
  },

  /**
   * Layer 4: Address Matching
   * Compare referrer and referee shipping addresses for self-referral detection.
   */
  async checkAddressMatch(referrerId, refereeId) {
    const signals = [];

    const [referrerAddresses, refereeAddresses] = await Promise.all([
      prisma.address.findMany({ where: { userId: referrerId } }),
      prisma.address.findMany({ where: { userId: refereeId } }),
    ]);

    // Check each address pair for similarity
    for (const rAddr of referrerAddresses) {
      for (const eAddr of refereeAddresses) {
        // Quick hash comparison first
        if (rAddr.normalizedHash === eAddr.normalizedHash) {
          signals.push({
            layer: 'address',
            signalType: 'address_exact_match',
            score: FRAUD_WEIGHTS.ADDRESS_MATCH,
            details: {
              message: 'Exact address match between referrer and referee',
              referrerAddress: rAddr.addressLine1,
              refereeAddress: eAddr.addressLine1,
            },
          });
          return { signals }; // One match is enough
        }

        // Fuzzy comparison
        const similarity = compareAddresses(rAddr, eAddr);
        if (similarity > 0.75) {
          signals.push({
            layer: 'address',
            signalType: 'address_fuzzy_match',
            score: Math.round(FRAUD_WEIGHTS.ADDRESS_MATCH * similarity),
            details: {
              message: `High address similarity (${(similarity * 100).toFixed(0)}%)`,
              similarity,
              referrerAddress: rAddr.addressLine1,
              refereeAddress: eAddr.addressLine1,
            },
          });
          return { signals };
        }
      }
    }

    return { signals };
  },

  /**
   * Layer 5: Order Validation
   * Ensure order is delivered and return window has closed before releasing funds.
   * This is called separately during reward confirmation.
   */
  async validateOrder(orderId) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return { valid: false, reason: 'Order not found' };

    if (order.status !== 'delivered') {
      return { valid: false, reason: `Order status is "${order.status}", not delivered` };
    }

    if (!order.returnWindowEndsAt) {
      return { valid: false, reason: 'Return window end date not set' };
    }

    if (new Date() < new Date(order.returnWindowEndsAt)) {
      return {
        valid: false,
        reason: `Return window closes on ${order.returnWindowEndsAt.toISOString()}`,
      };
    }

    return { valid: true };
  },

  /**
   * Get the fraud check details for a referral.
   */
  async getFraudCheck(referralId) {
    return prisma.fraudCheck.findUnique({
      where: { referralId },
      include: { signals: true },
    });
  },

  /**
   * Admin: Get all referrals held for manual review.
   */
  async getHeldReferrals({ page = 1, limit = 20 } = {}) {
    const where = { decision: 'HELD', reviewedAt: null };

    const [checks, total] = await Promise.all([
      prisma.fraudCheck.findMany({
        where,
        include: {
          referral: {
            include: {
              referrer: { select: { id: true, name: true, email: true, phone: true } },
              referee: { select: { id: true, name: true, email: true, phone: true } },
            },
          },
          signals: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.fraudCheck.count({ where }),
    ]);

    return { checks, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  },

  /**
   * Admin: Approve a held referral.
   */
  async approveHeldReferral(fraudCheckId, adminId, notes) {
    return prisma.$transaction(async (tx) => {
      const check = await tx.fraudCheck.update({
        where: { id: fraudCheckId },
        data: {
          decision: 'APPROVED',
          reviewedBy: adminId,
          reviewedAt: new Date(),
          reviewNotes: notes,
        },
      });

      await tx.referral.update({
        where: { id: check.referralId },
        data: { fraudDecision: 'APPROVED' },
      });

      return check;
    });
  },

  /**
   * Admin: Reject a held referral.
   */
  async rejectHeldReferral(fraudCheckId, adminId, notes) {
    return prisma.$transaction(async (tx) => {
      const check = await tx.fraudCheck.update({
        where: { id: fraudCheckId },
        data: {
          decision: 'REJECTED',
          reviewedBy: adminId,
          reviewedAt: new Date(),
          reviewNotes: notes,
        },
      });

      await tx.referral.update({
        where: { id: check.referralId },
        data: { fraudDecision: 'REJECTED' },
      });

      // Mark all pending rewards as rejected
      await tx.rewardTransition.updateMany({
        where: { referralId: check.referralId, toStatus: 'PENDING' },
        data: { toStatus: 'REJECTED' },
      });

      return check;
    });
  },
};

module.exports = FraudService;
