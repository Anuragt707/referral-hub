// ============================================================================
// Auth Controller — Registration, Login, JWT issuance
// ============================================================================

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/database');
const ReferralService = require('../services/referral.service');
const WalletService = require('../services/wallet.service');
const { hashAddress } = require('../utils/addressMatcher');

const AuthController = {
  async register(req, res, next) {
    try {
      const { email, phone, password, name, referralCode, deviceFingerprint } = req.validatedBody;

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: { email, phone, passwordHash, name },
        });

        // Create wallet and ledger account
        await WalletService.createWalletForUser(newUser.id, tx);

        // Create referral code for the new user
        await tx.referralCode.create({
          data: { code: require('../utils/codeGenerator').generateReferralCode(), userId: newUser.id },
        });

        // Store device fingerprint if provided
        if (deviceFingerprint) {
          await tx.deviceFingerprint.create({
            data: { userId: newUser.id, ...deviceFingerprint },
          });
        }

        return newUser;
      });

      // Process referral signup if a referral code was provided
      let referralResult = null;
      if (referralCode) {
        try {
          referralResult = await ReferralService.processSignup(referralCode, user.id, { email, phone });
        } catch (err) {
          console.error('Referral processing error:', err.message);
        }
      }

      const token = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      });

      res.status(201).json({
        message: 'Registration successful',
        user: { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role, tier: user.tier },
        token,
        referral: referralResult ? { applied: true, fraudDecision: referralResult.fraudResult.decision } : null,
      });
    } catch (err) { next(err); }
  },

  async login(req, res, next) {
    try {
      const { email, password } = req.validatedBody;
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) return res.status(401).json({ error: 'Invalid email or password' });

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

      const token = jwt.sign({ userId: user.id, role: user.role }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      });

      res.json({
        message: 'Login successful',
        user: { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role, tier: user.tier },
        token,
      });
    } catch (err) { next(err); }
  },

  async getProfile(req, res, next) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        include: { wallet: true, referralCode: true },
      });
      res.json({
        user: {
          id: user.id, email: user.email, name: user.name, phone: user.phone,
          role: user.role, tier: user.tier, totalReferrals: user.totalReferrals,
          walletBalance: user.wallet?.balance || 0,
          referralCode: user.referralCode?.code || null,
        },
      });
    } catch (err) { next(err); }
  },
};

module.exports = AuthController;
