const router = require('express').Router();
const ReferralController = require('../controllers/referral.controller');
const { validate } = require('../utils/validators');
const auth = require('../middleware/auth');

router.post('/track-click', validate('trackClick'), ReferralController.trackClick);
router.get('/:code/validate', ReferralController.validateCode);
router.get('/my-code', auth, ReferralController.getMyCode);
router.get('/my-stats', auth, ReferralController.getMyStats);
router.get('/timeline', auth, ReferralController.getTimeline);

module.exports = router;
