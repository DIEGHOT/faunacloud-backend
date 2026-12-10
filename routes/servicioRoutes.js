const router = require('express').Router();
const c = require('../controllers/servicioController');
const { verificarToken, verificarRol } = require('../middlewares/authMiddleware');

router.get('/', c.listarServicios);
router.get('/:id', c.obtenerServicio);
router.post('/', verificarToken, verificarRol(['admin']), c.crearServicio);
router.put('/:id', verificarToken, verificarRol(['admin']), c.actualizarServicio);
router.delete('/:id', verificarToken, verificarRol(['admin']), c.eliminarServicio);

module.exports = router;
