const router = require('express').Router();
const c = require('../controllers/categoriaController');
const { verificarToken, verificarRol } = require('../middlewares/authMiddleware');

router.get('/', c.listar);
router.post('/', verificarToken, verificarRol(['admin']), c.crear);
router.put('/:id', verificarToken, verificarRol(['admin']), c.actualizar);
router.delete('/:id', verificarToken, verificarRol(['admin']), c.eliminar);

module.exports = router;
