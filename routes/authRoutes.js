const router = require('express').Router();
const { registrarUsuario, loginUsuario, renovarToken } = require('../controllers/authController');
const { verificarToken } = require('../middlewares/authMiddleware');

router.post('/register', registrarUsuario);
router.post('/login', loginUsuario);
router.post('/refresh', verificarToken, renovarToken);

module.exports = router;
