const router = require('express').Router();
const c = require('../controllers/citaController');
const { verificarToken, verificarRol, STAFF } = require('../middlewares/authMiddleware');

router.use(verificarToken);
router.get('/disponibilidad', c.disponibilidad);
router.get('/', c.listarCitas);
router.post('/', c.agendarCita);
router.get('/:id', c.obtenerCita);
router.put('/:id/confirmar', verificarRol(STAFF), c.confirmarCita);
router.put('/:id/reagendar', verificarRol(STAFF), c.reagendarCita);
router.put('/:id/aceptar', c.aceptarReagendada);
router.put('/:id/cancelar', c.cancelarCita);

module.exports = router;
