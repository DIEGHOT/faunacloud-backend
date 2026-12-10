const pool = require('../config/db');

const SELECT = `SELECT s.*, c.nombre AS categoria_nombre FROM servicios s LEFT JOIN categorias c ON c.id = s.categoria_id`;

// Público. Filtros: ?q=texto &categoria_id=1 &destacado=true
const listarServicios = async (req, res) => {
  const { q, categoria_id, destacado } = req.query;
  const cond = []; const params = [];
  if (q) { params.push(`%${q}%`); cond.push(`(s.nombre ILIKE $${params.length} OR s.descripcion ILIKE $${params.length})`); }
  if (categoria_id) { params.push(categoria_id); cond.push(`s.categoria_id = $${params.length}`); }
  if (destacado === 'true') cond.push('s.destacado = TRUE');
  const { rows } = await pool.query(`${SELECT} ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY s.id`, params);
  res.json(rows);
};

const obtenerServicio = async (req, res) => {
  const { rows } = await pool.query(`${SELECT} WHERE s.id = $1`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Servicio no encontrado' });
  res.json(rows[0]);
};

const validarServicio = ({ nombre, precio, duracion_minutos }) => {
  if (!nombre || !String(nombre).trim()) return 'El nombre es obligatorio';
  if (!(Number(precio) > 0)) return 'El precio debe ser un número mayor a 0';
  if (duracion_minutos !== undefined && !(Number(duracion_minutos) > 0)) return 'La duración debe ser mayor a 0';
  return '';
};

const crearServicio = async (req, res) => {
  const err = validarServicio(req.body);
  if (err) return res.status(400).json({ error: err });
  const { nombre, descripcion, precio, duracion_minutos, categoria_id, disponible, destacado } = req.body;
  const { rows } = await pool.query(
    `INSERT INTO servicios (nombre, descripcion, precio, duracion_minutos, categoria_id, disponible, destacado)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [nombre.trim(), descripcion || '', precio, duracion_minutos || 30, categoria_id || null, disponible !== false, destacado === true]
  );
  res.status(201).json({ mensaje: 'Servicio creado exitosamente', servicio: rows[0] });
};

const actualizarServicio = async (req, res) => {
  const err = validarServicio(req.body);
  if (err) return res.status(400).json({ error: err });
  const { nombre, descripcion, precio, duracion_minutos, categoria_id, disponible, destacado } = req.body;
  const { rows } = await pool.query(
    `UPDATE servicios SET nombre=$1, descripcion=$2, precio=$3, duracion_minutos=$4, categoria_id=$5, disponible=$6, destacado=$7
     WHERE id=$8 RETURNING *`,
    [nombre.trim(), descripcion || '', precio, duracion_minutos || 30, categoria_id || null, disponible !== false, destacado === true, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Servicio no encontrado' });
  res.json({ mensaje: 'Servicio actualizado exitosamente', servicio: rows[0] });
};

const eliminarServicio = async (req, res) => {
  const { rows } = await pool.query('DELETE FROM servicios WHERE id=$1 RETURNING *', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Servicio no encontrado' });
  res.json({ mensaje: 'Servicio eliminado exitosamente', servicio: rows[0] });
};

module.exports = { listarServicios, obtenerServicio, crearServicio, actualizarServicio, eliminarServicio };
