// ============================================================================
// Webhook Dispatcher Service
// Dispatches events to registered webhook endpoints with HMAC-SHA256 signing,
// exponential backoff retries, and delivery logging.
// ============================================================================

const crypto = require('crypto');
const prisma = require('../config/database');
const { WEBHOOK_RETRY } = require('../config/constants');

const WebhookService = {
  /**
   * Dispatch an event to all registered webhook endpoints subscribed to it.
   * @param {string} eventType - e.g., "referral_signed_up"
   * @param {object} payload - Event data
   */
  async dispatch(eventType, payload) {
    try {
      // Find all active endpoints subscribed to this event
      const endpoints = await prisma.webhookEndpoint.findMany({
        where: {
          isActive: true,
          events: { has: eventType },
        },
      });

      if (endpoints.length === 0) return;

      const timestamp = new Date().toISOString();
      const fullPayload = {
        event: eventType,
        timestamp,
        data: payload,
      };

      // Create delivery records and attempt delivery for each endpoint
      const deliveryPromises = endpoints.map(async (endpoint) => {
        const delivery = await prisma.webhookDelivery.create({
          data: {
            endpointId: endpoint.id,
            eventType,
            payload: fullPayload,
            status: 'PENDING',
            attempts: 0,
          },
        });

        // Attempt async delivery (non-blocking)
        this.attemptDelivery(delivery.id, endpoint, fullPayload).catch(err => {
          console.error(`Webhook delivery failed for ${delivery.id}:`, err.message);
        });

        return delivery;
      });

      await Promise.all(deliveryPromises);
    } catch (err) {
      console.error('Webhook dispatch error:', err.message);
      // Non-critical — don't throw to avoid blocking main flow
    }
  },

  /**
   * Attempt to deliver a webhook payload to an endpoint.
   * Implements HMAC-SHA256 signing and exponential backoff retry.
   */
  async attemptDelivery(deliveryId, endpoint, payload) {
    const payloadStr = JSON.stringify(payload);
    const signature = this.signPayload(payloadStr, endpoint.secret);

    for (let attempt = 1; attempt <= WEBHOOK_RETRY.MAX_ATTEMPTS; attempt++) {
      try {
        // Use native fetch (available in Node 18+)
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout

        const response = await fetch(endpoint.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Signature': signature,
            'X-Webhook-Event': payload.event,
            'X-Webhook-Timestamp': payload.timestamp,
          },
          body: payloadStr,
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (response.ok) {
          await prisma.webhookDelivery.update({
            where: { id: deliveryId },
            data: {
              status: 'DELIVERED',
              attempts: attempt,
              deliveredAt: new Date(),
            },
          });
          return; // Success!
        }

        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      } catch (err) {
        const isLastAttempt = attempt >= WEBHOOK_RETRY.MAX_ATTEMPTS;

        await prisma.webhookDelivery.update({
          where: { id: deliveryId },
          data: {
            status: isLastAttempt ? 'FAILED' : 'RETRYING',
            attempts: attempt,
            lastError: err.message,
          },
        });

        if (!isLastAttempt) {
          // Wait before retry (exponential backoff)
          const delay = WEBHOOK_RETRY.DELAYS_MS[attempt - 1] || 60000;
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
  },

  /**
   * Create HMAC-SHA256 signature for webhook payload verification.
   */
  signPayload(payload, secret) {
    return crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');
  },

  /**
   * Register a new webhook endpoint.
   */
  async registerEndpoint(url, events) {
    const secret = crypto.randomBytes(32).toString('hex');
    return prisma.webhookEndpoint.create({
      data: { url, events, secret },
    });
  },

  /**
   * List all webhook endpoints.
   */
  async listEndpoints() {
    return prisma.webhookEndpoint.findMany({
      include: {
        _count: { select: { deliveries: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  /**
   * Get delivery history for an endpoint.
   */
  async getDeliveries(endpointId, { page = 1, limit = 20 } = {}) {
    const [deliveries, total] = await Promise.all([
      prisma.webhookDelivery.findMany({
        where: { endpointId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.webhookDelivery.count({ where: { endpointId } }),
    ]);

    return { deliveries, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  },
};

module.exports = WebhookService;
