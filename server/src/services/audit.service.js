// ============================================================================
// Audit Logging Service
// Creates immutable, append-only audit records for all reward-related events.
// Every entry captures email, phone, transaction type, amount, and referral code.
// ============================================================================

const prisma = require('../config/database');

const AuditService = {
  /**
   * Create an immutable audit log entry.
   * @param {object} data - Audit log data
   * @param {string} data.userId - User ID
   * @param {string} data.email - User email
   * @param {string} data.phone - User phone
   * @param {string} [data.referralCode] - Related referral code
   * @param {'CREDIT'|'DEBIT'} data.transactionType
   * @param {number} data.amount - Amount in paise
   * @param {string} [data.rewardType] - Type of reward
   * @param {string} data.description - Human-readable description
   * @param {string} [data.ipAddress] - Request IP address
   * @param {object} [data.metadata] - Extra context
   * @param {object} [tx] - Prisma transaction client (for atomic operations)
   */
  async log(data, tx = null) {
    const client = tx || prisma;
    return client.auditLog.create({
      data: {
        userId: data.userId,
        email: data.email,
        phone: data.phone,
        referralCode: data.referralCode || null,
        transactionType: data.transactionType,
        amount: data.amount,
        rewardType: data.rewardType || null,
        description: data.description,
        ipAddress: data.ipAddress || null,
        metadata: data.metadata || null,
      },
    });
  },

  /**
   * Retrieve audit logs with pagination and filtering.
   */
  async getLogs({ page = 1, limit = 20, userId, referralCode, transactionType, startDate, endDate }) {
    const where = {};

    if (userId) where.userId = userId;
    if (referralCode) where.referralCode = referralCode;
    if (transactionType) where.transactionType = transactionType;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },
};

module.exports = AuditService;
