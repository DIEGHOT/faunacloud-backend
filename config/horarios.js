// Horario de atención de la clínica: lunes a sábado, bloques de 1 hora (colación 13:00).
const HORAS = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];

const esDomingo = (fechaISO) => new Date(`${fechaISO}T12:00:00`).getDay() === 0;

module.exports = { HORAS, esDomingo };
