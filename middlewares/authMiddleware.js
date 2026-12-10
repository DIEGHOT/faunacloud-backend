const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const STAFF = ['admin', 'recepcionista'];

// Valida el JWT y consulta el usuario en la base: así un cambio de rol o una
// cuenta desactivada se aplican de inmediato (no solo al expirar el token).
const verificarToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No autorizado. Token no proporcionado.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'No autorizado. Token inválido o expirado.' });
  }

  const { rows } = await pool.query('SELECT id, email, rol, activo FROM usuarios WHERE id = $1', [payload.id]);
  if (rows.length === 0 || !rows[0].activo) {
    return res.status(401).json({ error: 'No autorizado. La cuenta no existe o está desactivada.' });
  }
  req.usuario = { id: rows[0].id, email: rows[0].email, rol: rows[0].rol };
  next();
};

const verificarRol = (rolesPermitidos) => (req, res, next) => {
  if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
    return res.status(403).json({ error: 'Acceso denegado. Permisos insuficientes.' });
  }
  next();
};

module.exports = { verificarToken, verificarRol, STAFF };
