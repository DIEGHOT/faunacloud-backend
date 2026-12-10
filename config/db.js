const { Pool, types } = require('pg');
require('dotenv').config();

// DATE y TIME como texto ('2026-12-10', '10:30:00') para evitar desfases de zona horaria.
types.setTypeParser(1082, (v) => v);
types.setTypeParser(1083, (v) => v);

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
});

if (process.env.NODE_ENV !== 'test') {
  pool.query('SELECT 1')
    .then(() => console.log('📦 Conexión exitosa a la base de datos PostgreSQL'))
    .catch((err) => console.error('❌ Error conectando a PostgreSQL:', err.message));
}

module.exports = pool;
