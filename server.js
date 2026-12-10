const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();

const swaggerDocument = require('./docs/openapi');
const { noEncontrado, manejarErrores } = require('./middlewares/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// API v1
app.use('/api/v1/auth', require('./routes/authRoutes'));
app.use('/api/v1/usuarios', require('./routes/userRoutes'));
app.use('/api/v1/categorias', require('./routes/categoriaRoutes'));
app.use('/api/v1/servicios', require('./routes/servicioRoutes'));
app.use('/api/v1/mascotas', require('./routes/mascotaRoutes'));
app.use('/api/v1/vacunas', require('./routes/vacunaRoutes'));
app.use('/api/v1/citas', require('./routes/citaRoutes'));
app.use('/api/v1/reportes', require('./routes/reporteRoutes'));

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get('/', (req, res) => res.send('API v1 de FaunaCloud funcionando. Documentación en /api-docs'));
app.get('/api/v1/health', (req, res) => res.json({ status: 'OK', version: 'v1', message: 'API FaunaCloud funcionando' }));

app.use(noEncontrado);
app.use(manejarErrores);

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor corriendo en el puerto ${PORT}`);
    console.log('Documentación disponible en /api-docs');
  });
}

module.exports = app;
