const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validarEmail, validarPassword } = require('../utils/validar');

const firmarToken = (u) => jwt.sign(
  { id: u.id, email: u.email, rol: u.rol },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES || '2h' }
);

// Registro público: el servidor SIEMPRE asigna rol "cliente", ignore lo que envíe el cliente.
const registrarUsuario = async (req, res) => {
  const { email, password, nombre, telefono } = req.body;
  const err = validarEmail(email) || validarPassword(password);
  if (err) return res.status(400).json({ error: err });

  const existe = await pool.query('SELECT 1 FROM usuarios WHERE LOWER(email) = $1', [email.trim().toLowerCase()]);
  if (existe.rows.length) return res.status(409).json({ error: 'Ese correo ya está registrado.' });

  const hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    `INSERT INTO usuarios (email, password, rol, nombre, telefono) VALUES ($1,$2,'cliente',$3,$4)
     RETURNING id, email, rol, nombre, telefono`,
    [email.trim().toLowerCase(), hash, nombre || null, telefono || null]
  );
  res.status(201).json({ mensaje: 'Usuario registrado exitosamente', usuario: rows[0] });
};

const loginUsuario = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email y contraseña son obligatorios' });

  const { rows } = await pool.query('SELECT * FROM usuarios WHERE LOWER(email) = $1', [String(email).trim().toLowerCase()]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(password, u.password))) {
    return res.status(401).json({ error: 'Credenciales incorrectas' });
  }
  if (!u.activo) return res.status(403).json({ error: 'Tu cuenta está desactivada. Contacta a la clínica.' });

  res.json({
    mensaje: 'Login exitoso',
    token: firmarToken(u),
    usuario: { id: u.id, email: u.email, rol: u.rol, nombre: u.nombre }
  });
};

// Renovación: con un token todavía válido se emite uno nuevo (sesión deslizante).
const renovarToken = async (req, res) => {
  const { rows } = await pool.query('SELECT id, email, rol FROM usuarios WHERE id = $1', [req.usuario.id]);
  res.json({ token: firmarToken(rows[0]) });
};

module.exports = { registrarUsuario, loginUsuario, renovarToken };
