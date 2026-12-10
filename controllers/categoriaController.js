const pool = require('../config/db');

const listar = async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.nombre, c.descripcion, COUNT(s.id)::int AS total_servicios
     FROM categorias c LEFT JOIN servicios s ON s.categoria_id = c.id
     GROUP BY c.id ORDER BY c.nombre`);
  res.json(rows);
};

const crear = async (req, res) => {
  const { nombre, descripcion } = req.body;
  if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre es obligatorio' });
  const { rows } = await pool.query('INSERT INTO categorias (nombre, descripcion) VALUES ($1,$2) RETURNING *', [nombre.trim(), descripcion || '']);
  res.status(201).json({ mensaje: 'Categoría creada', categoria: rows[0] });
};

const actualizar = async (req, res) => {
  const { nombre, descripcion } = req.body;
  if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre es obligatorio' });
  const { rows } = await pool.query('UPDATE categorias SET nombre=$1, descripcion=$2 WHERE id=$3 RETURNING *', [nombre.trim(), descripcion || '', req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Categoría no encontrada' });
  res.json({ mensaje: 'Categoría actualizada', categoria: rows[0] });
};

// Al eliminar, los servicios quedan "sin categoría" (ON DELETE SET NULL).
const eliminar = async (req, res) => {
  const { rows } = await pool.query('DELETE FROM categorias WHERE id=$1 RETURNING *', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Categoría no encontrada' });
  res.json({ mensaje: 'Categoría eliminada', categoria: rows[0] });
};

module.exports = { listar, crear, actualizar, eliminar };
