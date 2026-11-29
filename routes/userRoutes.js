const express = require('express');
const router = express.Router();

const { listarUsuarios } = require('../controllers/userController');
const { crearUsuarioAdmin, modificarUsuario, eliminarUsuario } = require('../controllers/authController');
const { verificarToken, verificarRol } = require('../middlewares/authMiddleware');

router.get('/', verificarToken, verificarRol(['admin']), listarUsuarios);
router.post('/', verificarToken, verificarRol(['admin']), crearUsuarioAdmin);
router.put('/:id', verificarToken, verificarRol(['admin']), modificarUsuario);
router.delete('/:id', verificarToken, verificarRol(['admin']), eliminarUsuario);

module.exports = router;
