// ============================================================================
// Admin Controller — Config, fraud queue, audit logs, webhooks, orders
// ============================================================================

const prisma = require('../config/database');
const FraudService = require('../services/fraud.service');
const AuditService = require('../services/audit.service');
const WebhookService = require('../services/webhook.service');
const ReferralService = require('../services/referral.service');
const { hashAddress } = require('../utils/addressMatcher');
const { RETURN_WINDOW_DAYS } = require('../config/constants');

const AdminController = {
  // ─── Reward Configuration ──────────────────────────────────────────
  async getConfig(req, res, next) {
    try {
      const configs = await prisma.adminConfig.findMany({ orderBy: { category: 'asc' } });
      res.json({ configs });
    } catch (err) { next(err); }
  },

  async updateConfig(req, res, next) {
    try {
      const { configs } = req.validatedBody;
      const updated = [];
      for (const cfg of configs) {
        const result = await prisma.adminConfig.upsert({
          where: { key: cfg.key },
          update: { value: cfg.value, label: cfg.label || cfg.key, category: cfg.category || 'general' },
          create: { key: cfg.key, value: cfg.value, label: cfg.label || cfg.key, category: cfg.category || 'general' },
        });
        updated.push(result);
      }
      res.json({ message: 'Configuration updated', configs: updated });
    } catch (err) { next(err); }
  },

  // ─── Fraud Queue ───────────────────────────────────────────────────
  async getFraudQueue(req, res, next) {
    try {
      const { page = 1, limit = 20 } = req.query;
      const result = await FraudService.getHeldReferrals({ page: parseInt(page), limit: parseInt(limit) });
      res.json(result);
    } catch (err) { next(err); }
  },

  async approveFraudCase(req, res, next) {
    try {
      const check = await FraudService.approveHeldReferral(req.params.id, req.user.id, req.body.notes);
      res.json({ message: 'Referral approved', check });
    } catch (err) { next(err); }
  },

  async rejectFraudCase(req, res, next) {
    try {
      const check = await FraudService.rejectHeldReferral(req.params.id, req.user.id, req.body.notes);
      res.json({ message: 'Referral rejected', check });
    } catch (err) { next(err); }
  },

  // ─── Audit Logs ─────────────────────────────────────────────────────
  async getAuditLogs(req, res, next) {
    try {
      const { page = 1, limit = 20, userId, referralCode, transactionType, startDate, endDate } = req.query;
      const result = await AuditService.getLogs({
        page: parseInt(page), limit: parseInt(limit), userId, referralCode, transactionType, startDate, endDate,
      });
      res.json(result);
    } catch (err) { next(err); }
  },

  // ─── Webhooks ──────────────────────────────────────────────────────
  async registerWebhook(req, res, next) {
    try {
      const { url, events } = req.validatedBody;
      const endpoint = await WebhookService.registerEndpoint(url, events);
      res.status(201).json({ message: 'Webhook registered', endpoint });
    } catch (err) { next(err); }
  },

  async listWebhooks(req, res, next) {
    try {
      const endpoints = await WebhookService.listEndpoints();
      res.json({ endpoints });
    } catch (err) { next(err); }
  },

  // ─── Order Management (for demo/testing) ────────────────────────────
  async createOrder(req, res, next) {
    try {
      const { externalOrderId, amount, paymentMethod, shippingAddress } = req.validatedBody;
      const userId = req.body.userId || req.user.id;

      const order = await prisma.order.create({
        data: { userId, externalOrderId, amount, status: 'placed' },
      });

      // Store payment method if provided
      if (paymentMethod) {
        await prisma.paymentMethod.create({
          data: { userId, type: paymentMethod.type, identifier: paymentMethod.identifier },
        });
      }

      // Store address if provided
      if (shippingAddress) {
        await prisma.address.create({
          data: {
            userId, ...shippingAddress,
            normalizedHash: hashAddress(shippingAddress.addressLine1, shippingAddress.city, shippingAddress.state, shippingAddress.pincode),
          },
        });
      }

      // Process referral order
      const referralResult = await ReferralService.processOrder(order.id, userId);

      res.status(201).json({ message: 'Order created', order, referralResult });
    } catch (err) { next(err); }
  },

  async updateOrderStatus(req, res, next) {
    try {
      const { status } = req.validatedBody;
      const updateData = { status };

      if (status === 'delivered') {
        const now = new Date();
        updateData.deliveredAt = now;
        updateData.returnWindowEndsAt = new Date(now.getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000);
      }

      const order = await prisma.order.update({ where: { id: req.params.id }, data: updateData });

      // If delivered and return window set, check if we can auto-confirm rewards
      if (status === 'delivered') {
        const referral = await prisma.referral.findUnique({ where: { refereeId: order.userId } });
        if (referral) {
          await prisma.referral.update({ where: { id: referral.id }, data: { status: 'DELIVERED' } });
        }
      }

      res.json({ message: 'Order status updated', order });
    } catch (err) { next(err); }
  },

  async confirmOrderRewards(req, res, next) {
    try {
      const order = await prisma.order.findUnique({ where: { id: req.params.id } });
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const validation = await FraudService.validateOrder(req.params.id);
      if (!validation.valid) return res.status(400).json({ error: validation.reason });

      const referral = await prisma.referral.findUnique({ where: { refereeId: order.userId } });
      if (!referral) return res.status(404).json({ error: 'No referral found for this order' });

      const credited = await ReferralService.confirmRewards(referral.id);
      res.json({ message: 'Rewards confirmed and credited', rewards: credited });
    } catch (err) { next(err); }
  },

  // ─── Dashboard Stats ──────────────────────────────────────────────
  async getDashboardStats(req, res, next) {
    try {
      const [totalUsers, totalReferrals, totalRewardsCredited, pendingFraudReview] = await Promise.all([
        prisma.user.count(),
        prisma.referral.count(),
        prisma.rewardTransition.aggregate({ where: { toStatus: 'CREDITED' }, _sum: { amount: true } }),
        prisma.fraudCheck.count({ where: { decision: 'HELD', reviewedAt: null } }),
      ]);

      res.json({
        totalUsers, totalReferrals,
        totalRewardsCredited: totalRewardsCredited._sum.amount || 0,
        pendingFraudReview,
      });
    } catch (err) { next(err); }
  },
};

module.exports = AdminController;
