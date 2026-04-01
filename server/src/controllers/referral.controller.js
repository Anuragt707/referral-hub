// ============================================================================
// Referral Controller — Track clicks, signups, stats, timeline
// ============================================================================

const ReferralService = require('../services/referral.service');
const GamificationService = require('../services/gamification.service');

const ReferralController = {
  async trackClick(req, res, next) {
    try {
      const { referralCode, metadata } = req.validatedBody;
      const event = await ReferralService.trackClick(referralCode, {
        ...metadata, ipAddress: req.ip, userAgent: req.headers['user-agent'],
      });
      res.json({ message: 'Click tracked', event });
    } catch (err) { next(err); }
  },

  async validateCode(req, res, next) {
    try {
      const result = await ReferralService.validateCode(req.params.code);
      res.json(result);
    } catch (err) { next(err); }
  },

  async getMyCode(req, res, next) {
    try {
      const code = await ReferralService.getUserCode(req.user.id);
      if (!code) return res.status(404).json({ error: 'No referral code found' });
      res.json({ code: code.code, isActive: code.isActive });
    } catch (err) { next(err); }
  },

  async getMyStats(req, res, next) {
    try {
      const stats = await ReferralService.getStats(req.user.id);
      const gamification = await GamificationService.getStatus(req.user.id);
      res.json({ stats, gamification });
    } catch (err) { next(err); }
  },

  async getTimeline(req, res, next) {
    try {
      const timeline = await ReferralService.getTimeline(req.user.id);
      res.json({ timeline });
    } catch (err) { next(err); }
  },
};

module.exports = ReferralController;
