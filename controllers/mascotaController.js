const pool = require('../config/db');
const { STAFF } = require('../middlewares/authMiddleware');

const esStaff = (u) => STAFF.includes(u.rol);

// Carga la mascota y verifica que el usuario sea su dueño o personal autorizado.
// Devuelve null (y ya respondió 404/403) si no corresponde continuar.
const cargarMascotaAutorizada = async (req, res, id = req.params.id) => {
  const { rows } = await pool.query(
    'SELECT m.*, u.email AS dueno_email, u.nombre AS dueno_nombre FROM mascotas m JOIN usuarios u ON u.id = m.usuario_id WHERE m.id = $1', [id]);
  if (!rows.length) { res.status(404).json({ error: 'Mascota no encontrada' }); return null; }
  if (!esStaff(req.usuario) && rows[0].usuario_id !== req.usuario.id) {
    res.status(403).json({ error: 'No tienes permiso para acceder a esta mascota.' }); return null;
  }
  return rows[0];
};

const listarMascotas = async (req, res) => {
  const staff = esStaff(req.usuario);
  const params = []; let where = '';
  if (!staff) { params.push(req.usuario.id); where = 'WHERE m.usuario_id = $1'; }
  else if (req.query.usuario_id) { params.push(req.query.usuario_id); where = 'WHERE m.usuario_id = $1'; }
  const { rows } = await pool.query(
    `SELECT m.*, u.email AS dueno_email, u.nombre AS dueno_nombre FROM mascotas m JOIN usuarios u ON u.id = m.usuario_id ${where} ORDER BY m.nombre`, params);
  res.json(rows);
};

const crearMascota = async (req, res) => {
  const { nombre, especie, raza, fecha_nacimiento, notas } = req.body;
  if (!nombre || !especie) return res.status(400).json({ error: 'Nombre y especie son obligatorios' });
  let duenoId = req.usuario.id;
  if (esStaff(req.usuario)) {
    // El personal indica el dueño por usuario_id o por su correo (dueno_email).
    if (req.body.usuario_id) duenoId = req.body.usuario_id;
    else if (req.body.dueno_email) {
      const d = await pool.query(`SELECT id FROM usuarios WHERE LOWER(email) = $1 AND rol = 'cliente' AND activo`, [String(req.body.dueno_email).trim().toLowerCase()]);
      if (!d.rows.length) return res.status(404).json({ error: 'No existe un cliente activo con ese correo.' });
      duenoId = d.rows[0].id;
    } else return res.status(400).json({ error: 'El personal debe indicar el dueño (usuario_id o dueno_email).' });
  }
  const { rows } = await pool.query(
    `INSERT INTO mascotas (usuario_id, nombre, especie, raza, fecha_nacimiento, notas) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [duenoId, nombre.trim(), especie.trim(), raza || null, fecha_nacimiento || null, notas || null]);
  res.status(201).json({ mensaje: 'Mascota registrada', mascota: rows[0] });
};

const obtenerMascota = async (req, res) => {
  const m = await cargarMascotaAutorizada(req, res);
  if (m) res.json(m);
};

const actualizarMascota = async (req, res) => {
  const m = await cargarMascotaAutorizada(req, res);
  if (!m) return;
  const { nombre, especie, raza, fecha_nacimiento, notas } = req.body;
  if (!nombre || !especie) return res.status(400).json({ error: 'Nombre y especie son obligatorios' });
  const { rows } = await pool.query(
    `UPDATE mascotas SET nombre=$1, especie=$2, raza=$3, fecha_nacimiento=$4, notas=$5 WHERE id=$6 RETURNING *`,
    [nombre.trim(), especie.trim(), raza || null, fecha_nacimiento || null, notas || null, m.id]);
  res.json({ mensaje: 'Mascota actualizada', mascota: rows[0] });
};

const eliminarMascota = async (req, res) => {
  const m = await cargarMascotaAutorizada(req, res);
  if (!m) return;
  await pool.query('DELETE FROM mascotas WHERE id = $1', [m.id]);
  res.json({ mensaje: 'Mascota eliminada' });
};

module.exports = { listarMascotas, crearMascota, obtenerMascota, actualizarMascota, eliminarMascota, cargarMascotaAutorizada, esStaff };
