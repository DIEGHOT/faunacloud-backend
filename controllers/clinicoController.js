const pool = require('../config/db');
const { cargarMascotaAutorizada, esStaff } = require('./mascotaController');
const { fechaValida } = require('../utils/validar');

// Historial clínico + vacunas de una mascota (dueño o personal).
const historial = async (req, res) => {
  const m = await cargarMascotaAutorizada(req, res);
  if (!m) return;
  const registros = await pool.query(
    `SELECT r.*, u.nombre AS profesional_nombre, u.email AS profesional_email
     FROM registros_clinicos r LEFT JOIN usuarios u ON u.id = r.profesional_id
     WHERE r.mascota_id = $1 ORDER BY r.fecha DESC, r.id DESC`, [m.id]);
  const vacunas = await pool.query('SELECT * FROM vacunas WHERE mascota_id = $1 ORDER BY fecha_aplicacion DESC', [m.id]);
  res.json({ mascota: m, registros: registros.rows, vacunas: vacunas.rows });
};

// Personal autorizado: registra diagnóstico, tratamiento, medicamentos y próximo control.
const crearRegistro = async (req, res) => {
  const m = await cargarMascotaAutorizada(req, res);
  if (!m) return;
  const { cita_id, diagnostico, tratamiento, medicamentos, proximo_control } = req.body;
  if (!diagnostico || !diagnostico.trim()) return res.status(400).json({ error: 'El diagnóstico es obligatorio' });
  if (proximo_control && !fechaValida(proximo_control)) return res.status(400).json({ error: 'El próximo control debe tener formato AAAA-MM-DD.' });

  if (cita_id) {
    const c = await pool.query('SELECT mascota_id, estado FROM citas WHERE id = $1', [cita_id]);
    if (!c.rows.length || c.rows[0].mascota_id !== m.id) return res.status(400).json({ error: 'La cita no corresponde a esta mascota.' });
    if (c.rows[0].estado === 'cancelada') return res.status(409).json({ error: 'No se puede registrar atención en una cita cancelada.' });
  }
  const { rows } = await pool.query(
    `INSERT INTO registros_clinicos (mascota_id, cita_id, profesional_id, diagnostico, tratamiento, medicamentos, proximo_control)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [m.id, cita_id || null, req.usuario.id, diagnostico.trim(), tratamiento || null, medicamentos || null, proximo_control || null]);
  if (cita_id) await pool.query(`UPDATE citas SET estado='atendida' WHERE id=$1`, [cita_id]);
  res.status(201).json({ mensaje: 'Registro clínico guardado', registro: rows[0] });
};

const crearVacuna = async (req, res) => {
  const m = await cargarMascotaAutorizada(req, res);
  if (!m) return;
  const { nombre, fecha_aplicacion, fecha_vencimiento } = req.body;
  if (!nombre || !fecha_aplicacion || !fecha_vencimiento) return res.status(400).json({ error: 'Nombre, fecha de aplicación y fecha de vencimiento son obligatorios' });
  if (!fechaValida(fecha_aplicacion) || !fechaValida(fecha_vencimiento)) return res.status(400).json({ error: 'Las fechas deben tener formato AAAA-MM-DD.' });
  if (fecha_vencimiento < fecha_aplicacion) return res.status(400).json({ error: 'El vencimiento no puede ser anterior a la aplicación.' });
  const { rows } = await pool.query(
    'INSERT INTO vacunas (mascota_id, nombre, fecha_aplicacion, fecha_vencimiento) VALUES ($1,$2,$3,$4) RETURNING *',
    [m.id, nombre.trim(), fecha_aplicacion, fecha_vencimiento]);
  res.status(201).json({ mensaje: 'Vacuna registrada', vacuna: rows[0] });
};

// Avisos: vacunas vencidas o que vencen en los próximos ?dias= (30 por defecto).
// Dueño: solo las de sus mascotas. Personal: todas.
const vacunasPorVencer = async (req, res) => {
  const dias = Math.min(Math.max(parseInt(req.query.dias, 10) || 30, 1), 365);
  const params = [dias]; let filtro = '';
  if (!esStaff(req.usuario)) { params.push(req.usuario.id); filtro = 'AND m.usuario_id = $2'; }
  const { rows } = await pool.query(
    `SELECT v.id, v.nombre AS vacuna, v.fecha_vencimiento, (v.fecha_vencimiento - CURRENT_DATE)::int AS dias_restantes,
            m.id AS mascota_id, m.nombre AS mascota_nombre, u.email AS dueno_email, u.nombre AS dueno_nombre
     FROM vacunas v JOIN mascotas m ON m.id = v.mascota_id JOIN usuarios u ON u.id = m.usuario_id
     WHERE v.fecha_vencimiento <= CURRENT_DATE + $1::int ${filtro}
       AND NOT EXISTS (SELECT 1 FROM vacunas v2 WHERE v2.mascota_id = v.mascota_id AND v2.nombre = v.nombre AND v2.fecha_vencimiento > v.fecha_vencimiento)
     ORDER BY v.fecha_vencimiento`, params);
  res.json(rows);
};

module.exports = { historial, crearRegistro, crearVacuna, vacunasPorVencer };
