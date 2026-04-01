// ============================================================================
// Input Validation Schemas (Joi)
// Centralized validation for all API request bodies.
// ============================================================================

const Joi = require('joi');

const schemas = {
  // ─── Auth ─────────────────────────────────────────────────────────────
  register: Joi.object({
    email: Joi.string().email().required(),
    phone: Joi.string().pattern(/^[6-9]\d{9}$/).required()
      .messages({ 'string.pattern.base': 'Phone must be a valid 10-digit Indian mobile number' }),
    password: Joi.string().min(6).required(),
    name: Joi.string().min(2).max(100).required(),
    referralCode: Joi.string().alphanum().length(8).optional(),
    deviceFingerprint: Joi.object({
      fingerprintHash: Joi.string().required(),
      userAgent: Joi.string().optional(),
      screenResolution: Joi.string().optional(),
      timezone: Joi.string().optional(),
      language: Joi.string().optional(),
    }).optional(),
  }),

  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
  }),

  // ─── Referral ─────────────────────────────────────────────────────────
  trackClick: Joi.object({
    referralCode: Joi.string().alphanum().length(8).required(),
    metadata: Joi.object().optional(),
  }),

  // ─── Order ────────────────────────────────────────────────────────────
  createOrder: Joi.object({
    externalOrderId: Joi.string().optional(),
    amount: Joi.number().integer().positive().required(), // in paise
    paymentMethod: Joi.object({
      type: Joi.string().valid('upi', 'card', 'netbanking').required(),
      identifier: Joi.string().required(), // UPI ID or last-4 digits
    }).optional(),
    shippingAddress: Joi.object({
      addressLine1: Joi.string().required(),
      addressLine2: Joi.string().optional().allow(''),
      city: Joi.string().required(),
      state: Joi.string().required(),
      pincode: Joi.string().pattern(/^\d{6}$/).required(),
    }).optional(),
  }),

  updateOrderStatus: Joi.object({
    status: Joi.string().valid('shipped', 'delivered', 'returned').required(),
  }),

  // ─── Wallet ───────────────────────────────────────────────────────────
  redeem: Joi.object({
    amount: Joi.number().integer().positive().required(), // in paise
    reference: Joi.string().optional(),
  }),

  // ─── Admin Config ─────────────────────────────────────────────────────
  updateConfig: Joi.object({
    configs: Joi.array().items(
      Joi.object({
        key: Joi.string().required(),
        value: Joi.any().required(),
        label: Joi.string().optional(),
        category: Joi.string().optional(),
      })
    ).required(),
  }),

  // ─── Webhook ──────────────────────────────────────────────────────────
  registerWebhook: Joi.object({
    url: Joi.string().uri().required(),
    events: Joi.array().items(Joi.string()).min(1).required(),
  }),
};

/**
 * Express middleware factory for validating request body.
 */
function validate(schemaName) {
  return (req, res, next) => {
    const schema = schemas[schemaName];
    if (!schema) {
      return next(new Error(`Unknown validation schema: ${schemaName}`));
    }

    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.details.map(d => d.message),
      });
    }

    req.validatedBody = value;
    next();
  };
}

module.exports = { schemas, validate };
