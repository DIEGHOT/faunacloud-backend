// Documentación OpenAPI 3 de la API FaunaCloud. Mantener sincronizada con /routes.
const sec = [{ bearerAuth: [] }];
const json = (props, required = []) => ({ required: true, content: { 'application/json': { schema: { type: 'object', required, properties: props } } } });
const idParam = { in: 'path', name: 'id', required: true, schema: { type: 'integer' } };
const q = (name, description, type = 'string') => ({ in: 'query', name, description, schema: { type } });
const R = {
  400: { description: 'Datos inválidos' }, 401: { description: 'No autorizado (token ausente, inválido o expirado)' },
  403: { description: 'Acceso denegado (rol o propiedad)' }, 404: { description: 'Recurso no encontrado' },
  409: { description: 'Conflicto de negocio' }
};
const resp = (ok, ...codes) => ({ ...ok, ...Object.fromEntries(codes.map((c) => [c, R[c]])) });
const S = { string: { type: 'string' }, int: { type: 'integer' }, num: { type: 'number' }, bool: { type: 'boolean' }, date: { type: 'string', format: 'date', example: '2026-12-15' } };

const op = (tag, summary, o = {}) => ({
  tags: [tag], summary, ...(o.desc && { description: o.desc }), ...(o.auth !== false && { security: sec }),
  ...(o.params && { parameters: o.params }), ...(o.body && { requestBody: o.body }), responses: o.responses
});
const userProps = { email: { ...S.string, example: 'nuevo@faunacloud.cl' }, password: { ...S.string, example: 'Clave123!' }, nombre: S.string, telefono: S.string, rol: { type: 'string', enum: ['admin', 'recepcionista', 'cliente'] } };
const servProps = { nombre: S.string, descripcion: S.string, precio: S.num, duracion_minutos: S.int, categoria_id: S.int, disponible: S.bool, destacado: S.bool };
const mascProps = { nombre: S.string, especie: S.string, raza: S.string, fecha_nacimiento: S.date, notas: S.string, usuario_id: { ...S.int, description: 'Solo personal: dueño de la mascota' }, dueno_email: { ...S.string, description: 'Solo personal: alternativa a usuario_id' } };

module.exports = {
  openapi: '3.0.0',
  info: {
    title: 'FaunaCloud API v1', version: '1.1.0',
    description: 'API de Veterinaria San Marcos. Roles: admin, recepcionista, cliente. El registro público siempre crea rol cliente. ' +
      'Estados de cita: pendiente → confirmada | reagendada (propuesta de otro horario) → confirmada | cancelada | atendida. ' +
      'Un horario (fecha+hora) solo admite una cita no cancelada (409).'
  },
  servers: [{ url: '/', description: 'Servidor actual' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/api/v1/health': { get: op('Sistema', 'Estado de la API', { auth: false, responses: { 200: { description: 'OK' } } }) },
    '/api/v1/auth/register': { post: op('Autenticación', 'Registro público (siempre rol cliente)', { auth: false, body: json({ email: S.string, password: S.string, nombre: S.string, telefono: S.string }, ['email', 'password']), responses: resp({ 201: { description: 'Registrado' } }, 400, 409) }) },
    '/api/v1/auth/login': { post: op('Autenticación', 'Inicia sesión y devuelve un JWT (2 h)', { auth: false, body: json({ email: { ...S.string, example: 'admin@faunacloud.cl' }, password: { ...S.string, example: 'Admin123!' } }, ['email', 'password']), responses: resp({ 200: { description: 'Token y datos del usuario' } }, 400, 401, 403) }) },
    '/api/v1/auth/refresh': { post: op('Autenticación', 'Renueva el token (requiere token vigente)', { responses: resp({ 200: { description: 'Nuevo token' } }, 401) }) },

    '/api/v1/usuarios/me': {
      get: op('Perfil', 'Datos del usuario autenticado', { responses: resp({ 200: { description: 'Perfil' } }, 401) }),
      put: op('Perfil', 'Actualiza nombre, teléfono o contraseña propios (no permite cambiar rol)', { body: json({ nombre: S.string, telefono: S.string, password: S.string }), responses: resp({ 200: { description: 'Perfil actualizado' } }, 400, 401) })
    },
    '/api/v1/usuarios': {
      get: op('Usuarios (Admin)', 'Lista usuarios', { responses: resp({ 200: { description: 'Lista' } }, 401, 403) }),
      post: op('Usuarios (Admin)', 'Crea usuario con rol', { body: json(userProps, ['email', 'password']), responses: resp({ 201: { description: 'Creado' } }, 400, 401, 403, 409) })
    },
    '/api/v1/usuarios/{id}': {
      put: op('Usuarios (Admin)', 'Modifica email, rol, nombre, teléfono o contraseña', { params: [idParam], body: json(userProps), responses: resp({ 200: { description: 'Actualizado' } }, 400, 401, 403, 404, 409) }),
      delete: op('Usuarios (Admin)', 'Elimina usuario (409 si tiene datos asociados: usar desactivar)', { params: [idParam], responses: resp({ 200: { description: 'Eliminado' } }, 401, 403, 404, 409) })
    },
    '/api/v1/usuarios/{id}/estado': { patch: op('Usuarios (Admin)', 'Activa o desactiva una cuenta', { params: [idParam], body: json({ activo: S.bool }, ['activo']), responses: resp({ 200: { description: 'Estado actualizado' } }, 400, 401, 403, 404, 409) }) },
    '/api/v1/usuarios/{id}/citas': { get: op('Usuarios (Admin)', 'Historial de citas de un usuario', { params: [idParam], responses: resp({ 200: { description: 'Citas' } }, 401, 403) }) },

    '/api/v1/categorias': {
      get: op('Categorías', 'Lista categorías con cantidad de servicios (público)', { auth: false, responses: { 200: { description: 'Lista' } } }),
      post: op('Categorías', 'Crea categoría (admin)', { body: json({ nombre: S.string, descripcion: S.string }, ['nombre']), responses: resp({ 201: { description: 'Creada' } }, 400, 401, 403, 409) })
    },
    '/api/v1/categorias/{id}': {
      put: op('Categorías', 'Actualiza categoría (admin)', { params: [idParam], body: json({ nombre: S.string, descripcion: S.string }, ['nombre']), responses: resp({ 200: { description: 'Actualizada' } }, 400, 401, 403, 404, 409) }),
      delete: op('Categorías', 'Elimina categoría (admin); los servicios quedan sin categoría', { params: [idParam], responses: resp({ 200: { description: 'Eliminada' } }, 401, 403, 404) })
    },

    '/api/v1/servicios': {
      get: op('Catálogo de servicios', 'Lista servicios (público) con filtros', { auth: false, params: [q('q', 'Texto a buscar'), q('categoria_id', 'Filtrar por categoría', 'integer'), q('destacado', 'true para solo destacados')], responses: { 200: { description: 'Catálogo' } } }),
      post: op('Catálogo de servicios', 'Crea servicio (admin)', { body: json(servProps, ['nombre', 'precio']), responses: resp({ 201: { description: 'Creado' } }, 400, 401, 403) })
    },
    '/api/v1/servicios/{id}': {
      get: op('Catálogo de servicios', 'Detalle de un servicio (público)', { auth: false, params: [idParam], responses: resp({ 200: { description: 'Servicio' } }, 404) }),
      put: op('Catálogo de servicios', 'Actualiza servicio (admin)', { params: [idParam], body: json(servProps, ['nombre', 'precio']), responses: resp({ 200: { description: 'Actualizado' } }, 400, 401, 403, 404) }),
      delete: op('Catálogo de servicios', 'Elimina servicio (admin; 409 si tiene citas)', { params: [idParam], responses: resp({ 200: { description: 'Eliminado' } }, 401, 403, 404, 409) })
    },

    '/api/v1/mascotas': {
      get: op('Mascotas', 'Cliente: sus mascotas. Personal: todas (?usuario_id=)', { params: [q('usuario_id', 'Solo personal', 'integer')], responses: resp({ 200: { description: 'Lista' } }, 401) }),
      post: op('Mascotas', 'Registra mascota (cliente: propia; personal: indicar usuario_id)', { body: json(mascProps, ['nombre', 'especie']), responses: resp({ 201: { description: 'Registrada' } }, 400, 401) })
    },
    '/api/v1/mascotas/{id}': {
      get: op('Mascotas', 'Ficha de la mascota', { params: [idParam], responses: resp({ 200: { description: 'Mascota' } }, 401, 403, 404) }),
      put: op('Mascotas', 'Edita la ficha de la mascota', { params: [idParam], body: json(mascProps, ['nombre', 'especie']), responses: resp({ 200: { description: 'Actualizada' } }, 400, 401, 403, 404) }),
      delete: op('Mascotas', 'Elimina la mascota', { params: [idParam], responses: resp({ 200: { description: 'Eliminada' } }, 401, 403, 404) })
    },
    '/api/v1/mascotas/{id}/historial': { get: op('Historial clínico', 'Registros clínicos y vacunas (dueño o personal)', { params: [idParam], responses: resp({ 200: { description: 'Historial' } }, 401, 403, 404) }) },
    '/api/v1/mascotas/{id}/registros': { post: op('Historial clínico', 'Registra atención: diagnóstico, tratamiento, medicamentos, próximo control (personal). Si trae cita_id la marca como atendida', { params: [idParam], body: json({ cita_id: S.int, diagnostico: S.string, tratamiento: S.string, medicamentos: S.string, proximo_control: S.date }, ['diagnostico']), responses: resp({ 201: { description: 'Registrado' } }, 400, 401, 403, 404, 409) }) },
    '/api/v1/mascotas/{id}/vacunas': { post: op('Historial clínico', 'Registra vacuna con vencimiento (personal)', { params: [idParam], body: json({ nombre: S.string, fecha_aplicacion: S.date, fecha_vencimiento: S.date }, ['nombre', 'fecha_aplicacion', 'fecha_vencimiento']), responses: resp({ 201: { description: 'Registrada' } }, 400, 401, 403, 404) }) },
    '/api/v1/vacunas/por-vencer': { get: op('Historial clínico', 'Avisos: vacunas vencidas o por vencer (dueño: las suyas; personal: todas)', { params: [q('dias', 'Ventana en días (30 por defecto)', 'integer')], responses: resp({ 200: { description: 'Lista de avisos' } }, 401) }) },

    '/api/v1/citas/disponibilidad': { get: op('Citas', 'Horas libres de una fecha', { params: [{ ...q('fecha', 'AAAA-MM-DD'), required: true }], responses: resp({ 200: { description: 'Horas libres y ocupadas' } }, 400, 401) }) },
    '/api/v1/citas': {
      get: op('Citas', 'Cliente: sus citas. Personal: todas, con filtros', { params: [q('estado', 'Estado'), q('fecha', 'AAAA-MM-DD'), q('desde', 'AAAA-MM-DD'), q('hasta', 'AAAA-MM-DD')], responses: resp({ 200: { description: 'Citas' } }, 401) }),
      post: op('Citas', 'Solicita una cita (409 si el horario está ocupado)', { body: json({ servicio_id: S.int, mascota_id: S.int, motivo: S.string, fecha: S.date, hora: { ...S.string, example: '10:00' } }, ['servicio_id', 'mascota_id', 'motivo', 'fecha', 'hora']), responses: resp({ 201: { description: 'Cita creada con comprobante' } }, 400, 401, 403, 404, 409) })
    },
    '/api/v1/citas/{id}': { get: op('Citas', 'Comprobante / detalle de la cita (dueño o personal)', { params: [idParam], responses: resp({ 200: { description: 'Cita' } }, 401, 403, 404) }) },
    '/api/v1/citas/{id}/confirmar': { put: op('Citas', 'Confirma la cita (personal)', { params: [idParam], body: json({ nota: S.string }), responses: resp({ 200: { description: 'Confirmada' } }, 401, 403, 404, 409) }) },
    '/api/v1/citas/{id}/reagendar': { put: op('Citas', 'Propone otro horario (personal); queda "reagendada"', { params: [idParam], body: json({ fecha: S.date, hora: S.string, nota: S.string }, ['fecha', 'hora']), responses: resp({ 200: { description: 'Reagendada' } }, 400, 401, 403, 404, 409) }) },
    '/api/v1/citas/{id}/aceptar': { put: op('Citas', 'El dueño acepta el horario propuesto', { params: [idParam], responses: resp({ 200: { description: 'Confirmada' } }, 401, 403, 404, 409) }) },
    '/api/v1/citas/{id}/cancelar': { put: op('Citas', 'Cancela la cita y libera el horario', { params: [idParam], responses: resp({ 200: { description: 'Cancelada' } }, 401, 403, 404, 409) }) },

    '/api/v1/reportes/resumen': { get: op('Reportes (personal)', 'Resumen del panel', { responses: resp({ 200: { description: 'Contadores' } }, 401, 403) }) },
    '/api/v1/reportes/atenciones': { get: op('Reportes (personal)', 'Atenciones por período, estado, día y servicio', { params: [q('desde', 'AAAA-MM-DD'), q('hasta', 'AAAA-MM-DD')], responses: resp({ 200: { description: 'Reporte' } }, 400, 401, 403) }) },
    '/api/v1/reportes/pacientes-nuevos': { get: op('Reportes (personal)', 'Pacientes (mascotas) nuevos por período', { params: [q('desde', 'AAAA-MM-DD'), q('hasta', 'AAAA-MM-DD')], responses: resp({ 200: { description: 'Reporte' } }, 400, 401, 403) }) },
    '/api/v1/reportes/criticos': { get: op('Reportes (personal)', 'Ítems críticos: días con baja disponibilidad, servicios no disponibles, vacunas vencidas', { responses: resp({ 200: { description: 'Críticos' } }, 401, 403) }) }
  }
};
