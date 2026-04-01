// ============================================================================
// Wallet & Double-Entry Ledger Service
// Manages all wallet operations through an immutable double-entry ledger.
// Every credit creates 2 journal postings: DEBIT company expense, CREDIT user.
// Every debit (redemption) creates: DEBIT user, CREDIT company.
// Amounts are in PAISE (integer).
// ============================================================================

const prisma = require('../config/database');
const { SYSTEM_ACCOUNTS } = require('../config/constants');
const AuditService = require('./audit.service');

const WalletService = {
  /**
   * Ensure a user has a wallet and ledger account.
   * Called during registration.
   */
  async createWalletForUser(userId, tx = null) {
    const client = tx || prisma;

    const wallet = await client.wallet.create({
      data: { userId, balance: 0 },
    });

    await client.ledgerAccount.create({
      data: {
        userId,
        accountName: `user_${userId}_wallet`,
        accountType: 'ASSET',
      },
    });

    return wallet;
  },

  /**
   * Ensure system-level ledger accounts exist (company expense, pending pool).
   */
  async ensureSystemAccounts() {
    const accounts = [
      { accountName: SYSTEM_ACCOUNTS.COMPANY_EXPENSE, accountType: 'EXPENSE' },
      { accountName: SYSTEM_ACCOUNTS.PENDING_POOL, accountType: 'LIABILITY' },
    ];

    for (const acc of accounts) {
      await prisma.ledgerAccount.upsert({
        where: { accountName: acc.accountName },
        update: {},
        create: acc,
      });
    }
  },

  /**
   * Credit a user's wallet via double-entry ledger.
   * Creates: DEBIT company_expense + CREDIT user_wallet
   * @param {string} userId
   * @param {number} amount - in paise
   * @param {string} rewardType - e.g., "referrer_bonus", "milestone_bonus"
   * @param {string} referenceId - links to referral or order
   * @param {string} memo - description
   * @param {object} userInfo - { email, phone, referralCode } for audit
   */
  async creditWallet(userId, amount, rewardType, referenceId, memo, userInfo = {}) {
    return prisma.$transaction(async (tx) => {
      // Get ledger accounts
      const userAccount = await tx.ledgerAccount.findUnique({
        where: { accountName: `user_${userId}_wallet` },
      });
      const companyAccount = await tx.ledgerAccount.findUnique({
        where: { accountName: SYSTEM_ACCOUNTS.COMPANY_EXPENSE },
      });

      if (!userAccount || !companyAccount) {
        throw new Error('Ledger accounts not found. Ensure system is initialized.');
      }

      // Create idempotency key to prevent double-processing
      const idempotencyKey = `credit_${referenceId}_${rewardType}_${userId}`;

      // Check for existing entry
      const existing = await tx.journalEntry.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        console.log(`Duplicate credit avoided: ${idempotencyKey}`);
        return null;
      }

      // Create journal entry with double-entry postings
      const journalEntry = await tx.journalEntry.create({
        data: {
          referenceId,
          referenceType: rewardType,
          memo,
          idempotencyKey,
          postings: {
            create: [
              {
                ledgerAccountId: companyAccount.id,
                type: 'DEBIT',
                amount,
              },
              {
                ledgerAccountId: userAccount.id,
                type: 'CREDIT',
                amount,
              },
            ],
          },
        },
        include: { postings: true },
      });

      // Update wallet balance (denormalized for fast reads)
      const wallet = await tx.wallet.update({
        where: { userId },
        data: { balance: { increment: amount } },
      });

      // Audit log
      await AuditService.log({
        userId,
        email: userInfo.email || '',
        phone: userInfo.phone || '',
        referralCode: userInfo.referralCode || null,
        transactionType: 'CREDIT',
        amount,
        rewardType,
        description: memo,
        ipAddress: userInfo.ipAddress || null,
      }, tx);

      return { journalEntry, wallet };
    }, {
      isolationLevel: 'Serializable', // strongest isolation for financial ops
    });
  },

  /**
   * Debit a user's wallet (redemption).
   * Creates: DEBIT user_wallet + CREDIT company_expense
   */
  async debitWallet(userId, amount, reference, memo, userInfo = {}) {
    return prisma.$transaction(async (tx) => {
      // Lock and check balance
      const wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet || wallet.balance < amount) {
        throw Object.assign(new Error('Insufficient wallet balance'), { statusCode: 400 });
      }

      const userAccount = await tx.ledgerAccount.findUnique({
        where: { accountName: `user_${userId}_wallet` },
      });
      const companyAccount = await tx.ledgerAccount.findUnique({
        where: { accountName: SYSTEM_ACCOUNTS.COMPANY_EXPENSE },
      });

      const idempotencyKey = `debit_${reference}_${userId}_${Date.now()}`;

      const journalEntry = await tx.journalEntry.create({
        data: {
          referenceId: reference,
          referenceType: 'redemption',
          memo,
          idempotencyKey,
          postings: {
            create: [
              {
                ledgerAccountId: userAccount.id,
                type: 'DEBIT',
                amount,
              },
              {
                ledgerAccountId: companyAccount.id,
                type: 'CREDIT',
                amount,
              },
            ],
          },
        },
        include: { postings: true },
      });

      const updatedWallet = await tx.wallet.update({
        where: { userId },
        data: { balance: { decrement: amount } },
      });

      // Audit log
      await AuditService.log({
        userId,
        email: userInfo.email || '',
        phone: userInfo.phone || '',
        transactionType: 'DEBIT',
        amount,
        rewardType: 'redemption',
        description: memo,
        ipAddress: userInfo.ipAddress || null,
      }, tx);

      return { journalEntry, wallet: updatedWallet };
    }, {
      isolationLevel: 'Serializable',
    });
  },

  /**
   * Get wallet balance for a user.
   */
  async getBalance(userId) {
    const wallet = await prisma.wallet.findUnique({ where: { userId } });
    return wallet ? wallet.balance : 0;
  },

  /**
   * Get full wallet statement (all credits and debits).
   * Returns entries from the journal with user-facing details.
   */
  async getStatement(userId, { page = 1, limit = 20, type } = {}) {
    const userAccount = await prisma.ledgerAccount.findUnique({
      where: { accountName: `user_${userId}_wallet` },
    });

    if (!userAccount) return { entries: [], pagination: { page, limit, total: 0, totalPages: 0 } };

    const where = { ledgerAccountId: userAccount.id };
    if (type) where.type = type;

    const [postings, total] = await Promise.all([
      prisma.journalPosting.findMany({
        where,
        include: {
          journalEntry: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.journalPosting.count({ where }),
    ]);

    // Calculate running balance
    let runningBalance = 0;
    const allPostings = await prisma.journalPosting.findMany({
      where: { ledgerAccountId: userAccount.id },
      orderBy: { createdAt: 'asc' },
    });
    
    const balanceMap = {};
    for (const p of allPostings) {
      runningBalance += p.type === 'CREDIT' ? p.amount : -p.amount;
      balanceMap[p.id] = runningBalance;
    }

    const entries = postings.map(p => ({
      id: p.id,
      date: p.createdAt,
      type: p.type,
      amount: p.amount,
      description: p.journalEntry.memo,
      referenceType: p.journalEntry.referenceType,
      referenceId: p.journalEntry.referenceId,
      runningBalance: balanceMap[p.id] || 0,
    }));

    return {
      entries,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  /**
   * Get all rewards for a user with their current status.
   */
  async getRewards(userId) {
    const referrals = await prisma.referral.findMany({
      where: { referrerId: userId },
      include: {
        referee: { select: { name: true, email: true } },
        rewardTransitions: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return referrals.map(r => ({
      referralId: r.id,
      refereeName: r.referee.name,
      refereeEmail: r.referee.email,
      status: r.status,
      fraudDecision: r.fraudDecision,
      rewards: r.rewardTransitions.map(rt => ({
        id: rt.id,
        type: rt.rewardType,
        amount: rt.amount,
        status: rt.toStatus,
        createdAt: rt.createdAt,
        reason: rt.reason,
      })),
      createdAt: r.createdAt,
    }));
  },
};

module.exports = WalletService;
