const pool = require('../config/db');
const { HORAS, esDomingo } = require('../config/horarios');
const { fechaValida, hoyISO } = require('../utils/validar');

const sumarDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Lee ?desde= &hasta= (por defecto, últimos 30 días).
const rango = (req, res) => {
  const hasta = req.query.hasta || hoyISO();
  const desde = req.query.desde || sumarDias(hasta, -30);
  if (!fechaValida(desde) || !fechaValida(hasta)) { res.status(400).json({ error: 'Usa fechas con formato AAAA-MM-DD.' }); return null; }
  if (desde > hasta) { res.status(400).json({ error: 'La fecha "desde" no puede ser posterior a "hasta".' }); return null; }
  return { desde, hasta };
};

const resumen = async (req, res) => {
  const q = async (sql) => (await pool.query(sql)).rows[0].n;
  res.json({
    citas_hoy: await q(`SELECT COUNT(*)::int n FROM citas WHERE fecha = CURRENT_DATE AND estado <> 'cancelada'`),
    citas_pendientes: await q(`SELECT COUNT(*)::int n FROM citas WHERE estado IN ('pendiente','reagendada')`),
    mascotas_registradas: await q('SELECT COUNT(*)::int n FROM mascotas'),
    pacientes_nuevos_mes: await q(`SELECT COUNT(*)::int n FROM mascotas WHERE creado_en >= date_trunc('month', CURRENT_DATE)`),
    usuarios_activos: await q('SELECT COUNT(*)::int n FROM usuarios WHERE activo'),
    vacunas_por_vencer: await q(`SELECT COUNT(*)::int n FROM vacunas WHERE fecha_vencimiento <= CURRENT_DATE + 30`)
  });
};

// Atenciones (citas) por estado y por día dentro del período.
const atenciones = async (req, res) => {
  const r = rango(req, res); if (!r) return;
  const porEstado = await pool.query(`SELECT estado, COUNT(*)::int AS total FROM citas WHERE fecha BETWEEN $1 AND $2 GROUP BY estado ORDER BY estado`, [r.desde, r.hasta]);
  const porDia = await pool.query(`SELECT fecha, COUNT(*)::int AS total FROM citas WHERE fecha BETWEEN $1 AND $2 AND estado <> 'cancelada' GROUP BY fecha ORDER BY fecha`, [r.desde, r.hasta]);
  const porServicio = await pool.query(
    `SELECT s.nombre AS servicio, COUNT(*)::int AS total FROM citas c JOIN servicios s ON s.id = c.servicio_id
     WHERE c.fecha BETWEEN $1 AND $2 AND c.estado <> 'cancelada' GROUP BY s.nombre ORDER BY total DESC`, [r.desde, r.hasta]);
  const total = porEstado.rows.reduce((a, x) => a + x.total, 0);
  const atendidas = porEstado.rows.find((x) => x.estado === 'atendida')?.total || 0;
  res.json({ ...r, total, atendidas, por_estado: porEstado.rows, por_dia: porDia.rows, por_servicio: porServicio.rows });
};

// Pacientes nuevos = mascotas registradas dentro del período.
const pacientesNuevos = async (req, res) => {
  const r = rango(req, res); if (!r) return;
  const { rows } = await pool.query(
    `SELECT m.id, m.nombre, m.especie, m.raza, m.creado_en, u.email AS dueno_email FROM (
       SELECT id, nombre, especie, raza, usuario_id, creado_en::date AS creado_en FROM mascotas WHERE creado_en::date BETWEEN $1 AND $2
     ) m JOIN usuarios u ON u.id = m.usuario_id ORDER BY m.creado_en DESC, m.id DESC`, [r.desde, r.hasta]);
  const porEspecie = {};
  rows.forEach((m) => { porEspecie[m.especie] = (porEspecie[m.especie] || 0) + 1; });
  res.json({ ...r, total: rows.length, por_especie: porEspecie, pacientes: rows });
};

// Ítems críticos con datos reales: días próximos con poca disponibilidad,
// servicios no disponibles y vacunas vencidas / por vencer.
const criticos = async (req, res) => {
  const hoy = hoyISO(); const fin = sumarDias(hoy, 7);
  const { rows } = await pool.query(
    `SELECT fecha, COUNT(*)::int AS ocupadas FROM citas WHERE fecha BETWEEN $1 AND $2 AND estado <> 'cancelada' GROUP BY fecha`, [hoy, fin]);
  const mapa = Object.fromEntries(rows.map((r) => [r.fecha, r.ocupadas]));
  const diasCriticos = [];
  for (let i = 0; i <= 7; i++) {
    const f = sumarDias(hoy, i);
    if (esDomingo(f)) continue;
    const libres = HORAS.length - (mapa[f] || 0);
    if (libres <= 3) diasCriticos.push({ fecha: f, horas_libres: libres, horas_totales: HORAS.length });
  }
  const noDisp = await pool.query('SELECT id, nombre FROM servicios WHERE disponible = FALSE ORDER BY nombre');
  const vac = await pool.query(
    `SELECT COUNT(*) FILTER (WHERE fecha_vencimiento < CURRENT_DATE)::int AS vencidas,
            COUNT(*) FILTER (WHERE fecha_vencimiento >= CURRENT_DATE)::int AS por_vencer
     FROM vacunas WHERE fecha_vencimiento <= CURRENT_DATE + 30`);
  res.json({ umbral_horas_libres: 3, dias_criticos: diasCriticos, servicios_no_disponibles: noDisp.rows, vacunas: vac.rows[0] });
};

module.exports = { resumen, atenciones, pacientesNuevos, criticos };
