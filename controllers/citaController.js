const pool = require('../config/db');
const { HORAS, esDomingo } = require('../config/horarios');
const { validarFechaHora, fechaValida } = require('../utils/validar');
const { STAFF } = require('../middlewares/authMiddleware');

const esStaff = (u) => STAFF.includes(u.rol);
const MSG_409 = 'Conflicto de horario: ya existe una cita agendada para esa fecha y hora.';

const SELECT_CITA = `
  SELECT c.id, c.codigo, c.fecha, LEFT(c.hora::text,5) AS hora, c.estado, c.motivo, c.nota_recepcion, c.creado_en,
         c.usuario_id, u.email AS cliente_email, u.nombre AS cliente_nombre,
         c.mascota_id, COALESCE(m.nombre, c.nombre_mascota) AS mascota_nombre, m.especie AS mascota_especie,
         s.id AS servicio_id, s.nombre AS servicio_nombre, s.precio, s.duracion_minutos
  FROM citas c
  JOIN usuarios u ON u.id = c.usuario_id
  JOIN servicios s ON s.id = c.servicio_id
  LEFT JOIN mascotas m ON m.id = c.mascota_id`;

const horarioOcupado = async (fecha, hora, excluirId = 0) => {
  const { rows } = await pool.query(
    `SELECT 1 FROM citas WHERE fecha = $1 AND hora = $2 AND estado <> 'cancelada' AND id <> $3`, [fecha, hora, excluirId]);
  return rows.length > 0;
};

// Carga una cita verificando que el usuario sea su dueño o personal. Responde 404/403 y devuelve null si no procede.
const cargarCita = async (req, res) => {
  const { rows } = await pool.query(`${SELECT_CITA} WHERE c.id = $1`, [req.params.id]);
  if (!rows.length) { res.status(404).json({ error: 'Cita no encontrada' }); return null; }
  if (!esStaff(req.usuario) && rows[0].usuario_id !== req.usuario.id) {
    res.status(403).json({ error: 'No tienes permiso para acceder a esta cita.' }); return null;
  }
  return rows[0];
};

// GET /citas/disponibilidad?fecha=AAAA-MM-DD
const disponibilidad = async (req, res) => {
  const { fecha } = req.query;
  if (!fechaValida(fecha)) return res.status(400).json({ error: 'Indica una fecha válida (AAAA-MM-DD).' });
  if (esDomingo(fecha)) return res.json({ fecha, horas_libres: [], horas_ocupadas: HORAS, cerrado: true });
  const { rows } = await pool.query(`SELECT LEFT(hora::text,5) AS hora FROM citas WHERE fecha = $1 AND estado <> 'cancelada'`, [fecha]);
  const ocupadas = rows.map((r) => r.hora);
  res.json({ fecha, horas_libres: HORAS.filter((h) => !ocupadas.includes(h)), horas_ocupadas: ocupadas, cerrado: false });
};

const agendarCita = async (req, res) => {
  const { servicio_id, mascota_id, motivo, fecha, hora } = req.body;
  if (!servicio_id || !mascota_id || !motivo || !fecha || !hora) {
    return res.status(400).json({ error: 'Servicio, mascota, motivo, fecha y hora son obligatorios.' });
  }
  const errFecha = validarFechaHora(fecha, hora);
  if (errFecha) return res.status(400).json({ error: errFecha });

  const m = await pool.query('SELECT id, usuario_id, nombre FROM mascotas WHERE id = $1', [mascota_id]);
  if (!m.rows.length) return res.status(404).json({ error: 'Mascota no encontrada' });
  if (!esStaff(req.usuario) && m.rows[0].usuario_id !== req.usuario.id) {
    return res.status(403).json({ error: 'Solo puedes agendar citas para tus propias mascotas.' });
  }
  const s = await pool.query('SELECT id, disponible FROM servicios WHERE id = $1', [servicio_id]);
  if (!s.rows.length) return res.status(404).json({ error: 'Servicio no encontrado' });
  if (!s.rows[0].disponible) return res.status(409).json({ error: 'El servicio no está disponible por el momento.' });

  if (await horarioOcupado(fecha, hora)) return res.status(409).json({ error: MSG_409 });

  try {
    const ins = await pool.query(
      `INSERT INTO citas (usuario_id, servicio_id, mascota_id, nombre_mascota, motivo, fecha, hora)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [m.rows[0].usuario_id, servicio_id, mascota_id, m.rows[0].nombre, motivo.trim(), fecha, hora]);
    await pool.query(`UPDATE citas SET codigo = 'CIT-' || LPAD(id::text, 5, '0') WHERE id = $1`, [ins.rows[0].id]);
    const { rows } = await pool.query(`${SELECT_CITA} WHERE c.id = $1`, [ins.rows[0].id]);
    res.status(201).json({ mensaje: 'Cita agendada exitosamente', cita: rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: MSG_409 }); // carrera entre dos solicitudes
    throw e;
  }
};

// Cliente: solo las suyas. Personal: todas, con filtros ?estado= &fecha= &desde= &hasta=
const listarCitas = async (req, res) => {
  const cond = []; const params = [];
  if (!esStaff(req.usuario)) { params.push(req.usuario.id); cond.push(`c.usuario_id = $${params.length}`); }
  const { estado, fecha, desde, hasta } = req.query;
  if (estado) { params.push(estado); cond.push(`c.estado = $${params.length}`); }
  if (fecha) { params.push(fecha); cond.push(`c.fecha = $${params.length}`); }
  if (desde) { params.push(desde); cond.push(`c.fecha >= $${params.length}`); }
  if (hasta) { params.push(hasta); cond.push(`c.fecha <= $${params.length}`); }
  const { rows } = await pool.query(`${SELECT_CITA} ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY c.fecha ASC, c.hora ASC`, params);
  res.json(rows);
};

// Comprobante: ficha de la cita registrada, consultable de nuevo.
const obtenerCita = async (req, res) => {
  const c = await cargarCita(req, res);
  if (c) res.json(c);
};

const confirmarCita = async (req, res) => {
  const c = await cargarCita(req, res);
  if (!c) return;
  if (!['pendiente', 'reagendada'].includes(c.estado)) {
    return res.status(409).json({ error: `No se puede confirmar una cita en estado "${c.estado}".` });
  }
  await pool.query(`UPDATE citas SET estado='confirmada', nota_recepcion = COALESCE($1, nota_recepcion) WHERE id=$2`, [req.body.nota || null, c.id]);
  const { rows } = await pool.query(`${SELECT_CITA} WHERE c.id = $1`, [c.id]);
  res.json({ mensaje: 'Cita confirmada', cita: rows[0] });
};

// Recepción propone otro horario; el dueño lo acepta o cancela.
const reagendarCita = async (req, res) => {
  const c = await cargarCita(req, res);
  if (!c) return;
  const { fecha, hora, nota } = req.body;
  const errFecha = validarFechaHora(fecha, hora);
  if (errFecha) return res.status(400).json({ error: errFecha });
  if (['cancelada', 'atendida'].includes(c.estado)) return res.status(409).json({ error: `No se puede reagendar una cita ${c.estado}.` });
  if (await horarioOcupado(fecha, hora, c.id)) return res.status(409).json({ error: MSG_409 });
  try {
    await pool.query(`UPDATE citas SET fecha=$1, hora=$2, estado='reagendada', nota_recepcion=COALESCE($3, nota_recepcion) WHERE id=$4`, [fecha, hora, nota || null, c.id]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: MSG_409 });
    throw e;
  }
  const { rows } = await pool.query(`${SELECT_CITA} WHERE c.id = $1`, [c.id]);
  res.json({ mensaje: 'Cita reagendada: queda pendiente de aceptación del dueño', cita: rows[0] });
};

const aceptarReagendada = async (req, res) => {
  const c = await cargarCita(req, res);
  if (!c) return;
  if (c.estado !== 'reagendada') return res.status(409).json({ error: 'Solo se puede aceptar una cita con horario propuesto.' });
  await pool.query(`UPDATE citas SET estado='confirmada' WHERE id=$1`, [c.id]);
  const { rows } = await pool.query(`${SELECT_CITA} WHERE c.id = $1`, [c.id]);
  res.json({ mensaje: 'Nuevo horario aceptado. Cita confirmada', cita: rows[0] });
};

const cancelarCita = async (req, res) => {
  const c = await cargarCita(req, res);
  if (!c) return;
  if (['cancelada', 'atendida'].includes(c.estado)) return res.status(409).json({ error: `La cita ya está ${c.estado}.` });
  await pool.query(`UPDATE citas SET estado='cancelada' WHERE id=$1`, [c.id]);
  const { rows } = await pool.query(`${SELECT_CITA} WHERE c.id = $1`, [c.id]);
  res.json({ mensaje: 'Cita cancelada. El horario ahora está disponible.', cita: rows[0] });
};

module.exports = { disponibilidad, agendarCita, listarCitas, obtenerCita, confirmarCita, reagendarCita, aceptarReagendada, cancelarCita };
