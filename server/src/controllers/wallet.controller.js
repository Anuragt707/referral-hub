// ============================================================================
// Wallet Controller — Balance, statement, rewards, redemption
// ============================================================================

const WalletService = require('../services/wallet.service');

const WalletController = {
  async getBalance(req, res, next) {
    try {
      const balance = await WalletService.getBalance(req.user.id);
      res.json({ balance, balanceFormatted: `₹${(balance / 100).toFixed(2)}` });
    } catch (err) { next(err); }
  },

  async getStatement(req, res, next) {
    try {
      const { page = 1, limit = 20, type } = req.query;
      const statement = await WalletService.getStatement(req.user.id, {
        page: parseInt(page), limit: parseInt(limit), type: type || undefined,
      });
      res.json(statement);
    } catch (err) { next(err); }
  },

  async getRewards(req, res, next) {
    try {
      const rewards = await WalletService.getRewards(req.user.id);
      res.json({ rewards });
    } catch (err) { next(err); }
  },

  async redeem(req, res, next) {
    try {
      const { amount, reference } = req.validatedBody;
      const result = await WalletService.debitWallet(
        req.user.id, amount, reference || `redeem_${Date.now()}`,
        `Wallet redemption: ₹${(amount / 100).toFixed(2)}`,
        { email: req.user.email, phone: req.user.phone }
      );
      res.json({ message: 'Redemption successful', wallet: result.wallet });
    } catch (err) { next(err); }
  },
};

module.exports = WalletController;
