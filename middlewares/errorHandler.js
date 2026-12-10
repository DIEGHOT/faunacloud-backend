const noEncontrado = (req, res) => res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });

// Convierte errores de PostgreSQL en respuestas claras (sin filtrar detalles internos).
const manejarErrores = (err, req, res, _next) => {
  if (err.code === '23505') return res.status(409).json({ error: 'Conflicto: ya existe un registro con esos datos.' });
  if (err.code === '23503') return res.status(409).json({ error: 'No se puede completar: el registro tiene datos asociados o hace referencia a uno inexistente.' });
  if (err.code === '22P02' || err.code === '22007' || err.code === '22008') return res.status(400).json({ error: 'Datos con formato inválido.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido.' });
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
};

module.exports = { noEncontrado, manejarErrores };
