const router = require('express').Router();
const AuthController = require('../controllers/auth.controller');
const { validate } = require('../utils/validators');
const auth = require('../middleware/auth');

router.post('/register', validate('register'), AuthController.register);
router.post('/login', validate('login'), AuthController.login);
router.get('/profile', auth, AuthController.getProfile);

module.exports = router;
