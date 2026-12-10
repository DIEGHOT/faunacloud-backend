const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const { validarEmail, validarPassword } = require('../utils/validar');

const ROLES = ['admin', 'recepcionista', 'cliente'];
const COLS = 'id, email, nombre, telefono, rol, activo, creado_en';

const listarUsuarios = async (req, res) => {
  const { rows } = await pool.query(`SELECT ${COLS} FROM usuarios ORDER BY id`);
  res.json(rows);
};

// Creación administrativa: el admin elige el rol.
const crearUsuarioAdmin = async (req, res) => {
  const { email, password, rol = 'cliente', nombre, telefono } = req.body;
  const err = validarEmail(email) || validarPassword(password);
  if (err) return res.status(400).json({ error: err });
  if (!ROLES.includes(rol)) return res.status(400).json({ error: `Rol inválido. Debe ser: ${ROLES.join(', ')}.` });

  const dup = await pool.query('SELECT 1 FROM usuarios WHERE LOWER(email) = $1', [email.trim().toLowerCase()]);
  if (dup.rows.length) return res.status(409).json({ error: 'Ese correo ya está registrado.' });

  const hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    `INSERT INTO usuarios (email, password, rol, nombre, telefono) VALUES ($1,$2,$3,$4,$5) RETURNING ${COLS}`,
    [email.trim().toLowerCase(), hash, rol, nombre || null, telefono || null]
  );
  res.status(201).json({ mensaje: 'Usuario creado exitosamente', usuario: rows[0] });
};

const modificarUsuario = async (req, res) => {
  const id = Number(req.params.id);
  const { email, rol, password, nombre, telefono } = req.body;
  if (rol && !ROLES.includes(rol)) return res.status(400).json({ error: `Rol inválido. Debe ser: ${ROLES.join(', ')}.` });
  if (email && validarEmail(email)) return res.status(400).json({ error: validarEmail(email) });
  if (password && validarPassword(password)) return res.status(400).json({ error: validarPassword(password) });
  if (id === req.usuario.id && rol && rol !== req.usuario.rol) {
    return res.status(409).json({ error: 'No puedes cambiar tu propio rol.' });
  }

  const hash = password && password.trim() ? await bcrypt.hash(password, 10) : null;
  const { rows } = await pool.query(
    `UPDATE usuarios SET email = COALESCE($1,email), rol = COALESCE($2,rol), password = COALESCE($3,password),
            nombre = COALESCE($4,nombre), telefono = COALESCE($5,telefono)
     WHERE id = $6 RETURNING ${COLS}`,
    [email ? email.trim().toLowerCase() : null, rol || null, hash, nombre ?? null, telefono ?? null, id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json({ mensaje: 'Usuario actualizado exitosamente', usuario: rows[0] });
};

// Activar / desactivar cuenta (en vez de borrar, se conserva el historial).
const cambiarEstado = async (req, res) => {
  const id = Number(req.params.id);
  const { activo } = req.body;
  if (typeof activo !== 'boolean') return res.status(400).json({ error: 'El campo "activo" debe ser true o false.' });
  if (id === req.usuario.id && !activo) return res.status(409).json({ error: 'No puedes desactivar tu propia cuenta.' });
  const { rows } = await pool.query(`UPDATE usuarios SET activo = $1 WHERE id = $2 RETURNING ${COLS}`, [activo, id]);
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json({ mensaje: activo ? 'Cuenta activada' : 'Cuenta desactivada', usuario: rows[0] });
};

const eliminarUsuario = async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.usuario.id) return res.status(409).json({ error: 'No puedes eliminar tu propia cuenta.' });
  const { rows } = await pool.query('DELETE FROM usuarios WHERE id = $1 RETURNING id, email', [id]);
  if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json({ mensaje: 'Usuario eliminado correctamente', usuario: rows[0] });
};

// Historial de citas de un usuario (admin).
const citasDeUsuario = async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.codigo, c.fecha, LEFT(c.hora::text,5) AS hora, c.estado, c.motivo, s.nombre AS servicio_nombre, m.nombre AS mascota_nombre
     FROM citas c JOIN servicios s ON s.id = c.servicio_id LEFT JOIN mascotas m ON m.id = c.mascota_id
     WHERE c.usuario_id = $1 ORDER BY c.fecha DESC, c.hora DESC`, [req.params.id]);
  res.json(rows);
};

// ---- Perfil propio: nunca permite cambiar rol ni datos de otro usuario ----
const verPerfil = async (req, res) => {
  const { rows } = await pool.query(`SELECT ${COLS} FROM usuarios WHERE id = $1`, [req.usuario.id]);
  res.json(rows[0]);
};

const actualizarPerfil = async (req, res) => {
  const { nombre, telefono, password } = req.body;
  if (password && validarPassword(password)) return res.status(400).json({ error: validarPassword(password) });
  const hash = password ? await bcrypt.hash(password, 10) : null;
  const { rows } = await pool.query(
    `UPDATE usuarios SET nombre = COALESCE($1,nombre), telefono = COALESCE($2,telefono), password = COALESCE($3,password)
     WHERE id = $4 RETURNING ${COLS}`, [nombre ?? null, telefono ?? null, hash, req.usuario.id]);
  res.json({ mensaje: 'Perfil actualizado', usuario: rows[0] });
};

module.exports = { listarUsuarios, crearUsuarioAdmin, modificarUsuario, cambiarEstado, eliminarUsuario, citasDeUsuario, verPerfil, actualizarPerfil };
