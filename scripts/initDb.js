// Uso: npm run db:init  → crea/actualiza las tablas y carga datos iniciales (solo si faltan).
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const CATEGORIAS = [
  ['Consulta', 'Atención clínica general y controles'],
  ['Prevención', 'Vacunación y desparasitación'],
  ['Cirugía', 'Procedimientos quirúrgicos menores'],
  ['Bienestar', 'Control de peso y nutrición']
];
// [nombre, descripcion, precio, duracion, categoria, destacado]
const SERVICIOS = [
  ['Consulta general', 'Evaluación clínica completa de tu mascota.', 18000, 30, 'Consulta', true],
  ['Vacunación', 'Esquema de vacunas anual y refuerzos con carnet.', 15000, 20, 'Prevención', true],
  ['Cirugía menor', 'Procedimientos quirúrgicos ambulatorios de baja complejidad.', 60000, 60, 'Cirugía', false],
  ['Desparasitación', 'Tratamiento antiparasitario interno y externo.', 9000, 20, 'Prevención', false],
  ['Control de peso', 'Evaluación nutricional y plan de alimentación.', 14000, 30, 'Bienestar', true]
];
// Cuentas de PRUEBA (datos ficticios). Cambia estas claves antes de publicar el sistema.
const USUARIOS = [
  ['admin@faunacloud.cl', 'Admin123!', 'admin', 'Administrador FaunaCloud'],
  ['recepcion@faunacloud.cl', 'Recepcion123!', 'recepcionista', 'Camila Recepción'],
  ['cliente@faunacloud.cl', 'Cliente123!', 'cliente', 'Juan Pérez']
];

async function main() {
  await pool.query(fs.readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8'));
  console.log('Esquema aplicado.');

  for (const [email, pass, rol, nombre] of USUARIOS) {
    const hash = await bcrypt.hash(pass, 10);
    await pool.query(
      `INSERT INTO usuarios (email, password, rol, nombre) VALUES ($1,$2,$3,$4)
       ON CONFLICT (email) DO NOTHING`, [email, hash, rol, nombre]);
  }
  for (const [nombre, desc] of CATEGORIAS) {
    await pool.query('INSERT INTO categorias (nombre, descripcion) VALUES ($1,$2) ON CONFLICT (nombre) DO NOTHING', [nombre, desc]);
  }
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM servicios');
  if (rows[0].n === 0) {
    for (const [nombre, desc, precio, dur, cat, dest] of SERVICIOS) {
      await pool.query(
        `INSERT INTO servicios (nombre, descripcion, precio, duracion_minutos, categoria_id, destacado)
         VALUES ($1,$2,$3,$4,(SELECT id FROM categorias WHERE nombre=$5),$6)`,
        [nombre, desc, precio, dur, cat, dest]);
    }
  } else {
    // Base existente: asigna categoría a los servicios que no la tengan, según su nombre.
    await pool.query(`UPDATE servicios SET categoria_id = (SELECT id FROM categorias WHERE nombre='Consulta') WHERE categoria_id IS NULL AND nombre ILIKE '%consulta%'`);
    await pool.query(`UPDATE servicios SET categoria_id = (SELECT id FROM categorias WHERE nombre='Prevención') WHERE categoria_id IS NULL AND (nombre ILIKE '%vacun%' OR nombre ILIKE '%desparas%')`);
    await pool.query(`UPDATE servicios SET categoria_id = (SELECT id FROM categorias WHERE nombre='Cirugía') WHERE categoria_id IS NULL AND nombre ILIKE '%cirug%'`);
    await pool.query(`UPDATE servicios SET categoria_id = (SELECT id FROM categorias WHERE nombre='Bienestar') WHERE categoria_id IS NULL AND nombre ILIKE '%peso%'`);
  }
  console.log('Datos iniciales listos. Cuentas de prueba:', USUARIOS.map(u => `${u[0]} / ${u[1]}`).join(' | '));
}

main().catch(e => { console.error('Error en db:init:', e.message); process.exitCode = 1; }).finally(() => pool.end());
