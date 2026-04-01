const router = require('express').Router();
const AdminController = require('../controllers/admin.controller');
const { validate } = require('../utils/validators');
const auth = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');

router.use(auth, adminAuth);

// Config
router.get('/config', AdminController.getConfig);
router.put('/config', validate('updateConfig'), AdminController.updateConfig);

// Fraud queue
router.get('/fraud-queue', AdminController.getFraudQueue);
router.post('/fraud-queue/:id/approve', AdminController.approveFraudCase);
router.post('/fraud-queue/:id/reject', AdminController.rejectFraudCase);

// Audit logs
router.get('/audit-logs', AdminController.getAuditLogs);

// Webhooks
router.post('/webhooks', validate('registerWebhook'), AdminController.registerWebhook);
router.get('/webhooks', AdminController.listWebhooks);

// Orders (for testing/demo)
router.post('/orders', validate('createOrder'), AdminController.createOrder);
router.patch('/orders/:id/status', validate('updateOrderStatus'), AdminController.updateOrderStatus);
router.post('/orders/:id/confirm-rewards', AdminController.confirmOrderRewards);

// Dashboard
router.get('/dashboard', AdminController.getDashboardStats);

module.exports = router;
