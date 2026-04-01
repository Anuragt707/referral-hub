const router = require('express').Router();
const WalletController = require('../controllers/wallet.controller');
const { validate } = require('../utils/validators');
const auth = require('../middleware/auth');

router.use(auth);
router.get('/balance', WalletController.getBalance);
router.get('/statement', WalletController.getStatement);
router.get('/rewards', WalletController.getRewards);
router.post('/redeem', validate('redeem'), WalletController.redeem);

module.exports = router;
