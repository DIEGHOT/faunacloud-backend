const router = require('express').Router();
const r = require('../controllers/reporteController');
const { verificarToken, verificarRol, STAFF } = require('../middlewares/authMiddleware');

router.use(verificarToken, verificarRol(STAFF));
router.get('/resumen', r.resumen);
router.get('/atenciones', r.atenciones);
router.get('/pacientes-nuevos', r.pacientesNuevos);
router.get('/criticos', r.criticos);

module.exports = router;
