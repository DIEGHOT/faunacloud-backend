const router = require('express').Router();
const c = require('../controllers/usuarioController');
const { verificarToken, verificarRol } = require('../middlewares/authMiddleware');

router.use(verificarToken);
// Perfil propio (cualquier rol autenticado). Debe ir antes de /:id.
router.get('/me', c.verPerfil);
router.put('/me', c.actualizarPerfil);

// Administración de usuarios: solo admin (recepcionista recibe 403).
router.get('/', verificarRol(['admin']), c.listarUsuarios);
router.post('/', verificarRol(['admin']), c.crearUsuarioAdmin);
router.put('/:id', verificarRol(['admin']), c.modificarUsuario);
router.patch('/:id/estado', verificarRol(['admin']), c.cambiarEstado);
router.delete('/:id', verificarRol(['admin']), c.eliminarUsuario);
router.get('/:id/citas', verificarRol(['admin']), c.citasDeUsuario);

module.exports = router;
