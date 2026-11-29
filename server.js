const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();
const pool = require('./config/db');

// Importación de rutas
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const servicioRoutes = require('./routes/servicioRoutes');
const citaRoutes = require('./routes/citaRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors({
  origin: process.env.CORS_ORIGIN || true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Rutas de la API v1
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/usuarios', userRoutes);
app.use('/api/v1/servicios', servicioRoutes);
app.use('/api/v1/citas', citaRoutes);

// Configuración de Swagger (URL relativa para funcionar en AWS y cualquier PC)
const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'FaunaCloud API v1',
    version: '1.0.0',
    description: 'Documentación de la API v1 de FaunaCloud. Reglas: el registro público (/api/v1/auth/register) siempre asigna rol cliente; la creación administrativa (/api/v1/usuarios) permite asignar rol admin o cliente; la edición (PUT /api/v1/usuarios/{id}) actualiza la contraseña solo si se envía.'
  },
  servers: [
    { url: '/', description: 'Servidor actual (dinámico según host)' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    }
  },
  paths: {
    '/api/v1/auth/register': {
      post: {
        tags: ['Autenticación'],
        summary: 'Registro público de usuario (siempre asigna rol cliente)',
        description: 'Por seguridad, el registro público ignora cualquier rol enviado y asigna siempre el rol cliente.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'cliente@faunacloud.cl' },
                  password: { type: 'string', example: 'Cliente123!' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Usuario registrado exitosamente con rol cliente' },
          400: { description: 'Faltan campos obligatorios' },
          500: { description: 'Error al registrar el usuario' }
        }
      }
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Inicia sesión y devuelve un JWT válido por 2 horas',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'admin@faunacloud.cl' },
                  password: { type: 'string', example: 'Admin123!' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Login exitoso' },
          401: { description: 'Credenciales incorrectas' }
        }
      }
    },
    '/api/v1/usuarios': {
      get: {
        tags: ['Usuarios (Admin)'],
        summary: 'Lista todos los usuarios (Solo Administrador)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Lista de usuarios obtenida' },
          401: { description: 'No autorizado' },
          403: { description: 'Acceso denegado (Rol insuficiente)' }
        }
      },
      post: {
        tags: ['Usuarios (Admin)'],
        summary: 'Crea un nuevo usuario con rol definido (Solo Administrador)',
        description: 'Permite al administrador crear cuentas asignando rol admin o cliente.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'nuevo@faunacloud.cl' },
                  password: { type: 'string', example: 'Clave123!' },
                  rol: { type: 'string', enum: ['admin', 'cliente'], example: 'cliente' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Usuario creado exitosamente' },
          400: { description: 'Datos o rol inválidos' },
          401: { description: 'No autorizado' },
          403: { description: 'Acceso denegado (Rol insuficiente)' }
        }
      }
    },
    '/api/v1/usuarios/{id}': {
      put: {
        tags: ['Usuarios (Admin)'],
        summary: 'Modifica email, rol y opcionalmente contraseña (Solo Administrador)',
        description: 'Si se envía password no vacía, se encripta y actualiza; si se omite o queda vacía, conserva la contraseña actual.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'integer' },
            description: 'ID del usuario a modificar'
          }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', example: 'editado@faunacloud.cl' },
                  rol: { type: 'string', enum: ['admin', 'cliente'], example: 'admin' },
                  password: { type: 'string', example: 'NuevaClave123!' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Usuario modificado exitosamente' },
          400: { description: 'Rol inválido' },
          401: { description: 'No autorizado' },
          403: { description: 'Acceso denegado (Rol insuficiente)' },
          404: { description: 'Usuario no encontrado' }
        }
      },
      delete: {
        tags: ['Usuarios (Admin)'],
        summary: 'Elimina un usuario (Solo Administrador)',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'integer' },
            description: 'ID del usuario a eliminar'
          }
        ],
        responses: {
          200: { description: 'Usuario eliminado correctamente' },
          401: { description: 'No autorizado' },
          403: { description: 'Acceso denegado (Rol insuficiente)' },
          404: { description: 'Usuario no encontrado' }
        }
      }
    },
    '/api/v1/servicios': {
      get: {
        tags: ['Catálogo de Servicios'],
        summary: 'Lista todos los servicios veterinarios disponibles (Público)',
        responses: {
          200: { description: 'Catálogo de servicios obtenido' }
        }
      },
      post: {
        tags: ['Catálogo de Servicios'],
        summary: 'Crea un nuevo servicio en el catálogo (Solo Administrador)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nombre: { type: 'string', example: 'Ecografía Abdominal' },
                  descripcion: { type: 'string', example: 'Diagnóstico por imagen de órganos abdominales.' },
                  precio: { type: 'number', example: 35000 },
                  duracion_minutos: { type: 'integer', example: 40 }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Servicio creado exitosamente' },
          400: { description: 'Faltan campos obligatorios' },
          403: { description: 'Acceso denegado (Rol insuficiente)' }
        }
      }
    },
    '/api/v1/citas': {
      get: {
        tags: ['Gestión de Citas'],
        summary: 'Lista citas (Admin ve todas; Cliente ve solo las suyas)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Lista de citas obtenida' },
          401: { description: 'No autorizado' }
        }
      },
      post: {
        tags: ['Gestión de Citas'],
        summary: 'Agenda una nueva cita (Valida choque de horario 409 Conflict)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  servicio_id: { type: 'integer', example: 1 },
                  nombre_mascota: { type: 'string', example: 'Firulais' },
                  fecha: { type: 'string', format: 'date', example: '2026-11-30' },
                  hora: { type: 'string', example: '10:30' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Cita agendada exitosamente' },
          400: { description: 'Faltan campos obligatorios' },
          401: { description: 'No autorizado' },
          409: { description: 'Conflicto de horario: Ya existe una cita agendada para esa fecha y hora' }
        }
      }
    },
    '/api/v1/citas/{id}/cancelar': {
      put: {
        tags: ['Gestión de Citas'],
        summary: 'Cancela una cita existente y libera el horario',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'integer' },
            description: 'ID de la cita a cancelar'
          }
        ],
        responses: {
          200: { description: 'Cita cancelada exitosamente' },
          403: { description: 'No tienes permiso para cancelar esta cita' },
          404: { description: 'Cita no encontrada' }
        }
      }
    }
  }
};

// Activar Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Ruta Principal y Health Check
app.get('/', (req, res) => {
  res.send('API v1 de FaunaCloud funcionando correctamente. Visita /api-docs para ver la documentación.');
});

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({ status: 'OK', version: 'v1', message: 'API FaunaCloud funcionando' });
});

// Iniciar Servidor escuchando en toda la red
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
  console.log(`Documentación disponible en /api-docs`);
});
