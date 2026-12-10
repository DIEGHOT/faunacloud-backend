const { HORAS, esDomingo } = require('../config/horarios');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;

const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fechaValida = (f) => FECHA_RE.test(f || '') && !Number.isNaN(new Date(`${f}T12:00:00`).getTime());

// Cada función devuelve un mensaje de error o '' si todo está bien.
const validarEmail = (e) => (EMAIL_RE.test(String(e || '').trim()) ? '' : 'Debes ingresar un correo válido.');
const validarPassword = (p) => (String(p || '').length >= 6 ? '' : 'La contraseña debe tener al menos 6 caracteres.');
const validarFechaHora = (fecha, hora) => {
  if (!fechaValida(fecha)) return 'La fecha debe tener formato AAAA-MM-DD.';
  if (fecha < hoyISO()) return 'No se puede agendar en una fecha pasada.';
  if (esDomingo(fecha)) return 'La clínica no atiende los domingos.';
  if (!HORAS.includes(hora)) return `La hora debe ser una de: ${HORAS.join(', ')}.`;
  return '';
};

module.exports = { validarEmail, validarPassword, validarFechaHora, fechaValida, hoyISO, EMAIL_RE };
