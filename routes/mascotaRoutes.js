const router = require('express').Router();
const m = require('../controllers/mascotaController');
const k = require('../controllers/clinicoController');
const { verificarToken, verificarRol, STAFF } = require('../middlewares/authMiddleware');

router.use(verificarToken);
router.get('/', m.listarMascotas);
router.post('/', m.crearMascota);
router.get('/:id', m.obtenerMascota);
router.put('/:id', m.actualizarMascota);
router.delete('/:id', m.eliminarMascota);

// Historial clínico: lectura para dueño y personal; escritura solo personal.
router.get('/:id/historial', k.historial);
router.post('/:id/registros', verificarRol(STAFF), k.crearRegistro);
router.post('/:id/vacunas', verificarRol(STAFF), k.crearVacuna);

module.exports = router;
