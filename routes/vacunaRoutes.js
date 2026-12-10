const router = require('express').Router();
const { vacunasPorVencer } = require('../controllers/clinicoController');
const { verificarToken } = require('../middlewares/authMiddleware');

router.get('/por-vencer', verificarToken, vacunasPorVencer);

module.exports = router;
