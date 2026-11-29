const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Registro público: siempre asigna rol "cliente" por seguridad
const registrarUsuario = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email y contraseña son obligatorios' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const result = await pool.query(
      'INSERT INTO usuarios (email, password, rol) VALUES ($1, $2, $3) RETURNING id, email, rol',
      [email, hashedPassword, 'cliente']
    );
    res.status(201).json({ mensaje: 'Usuario registrado exitosamente', usuario: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar el usuario. Puede que el email ya exista.' });
  }
};

// Creación desde panel Admin: permite elegir rol ("admin" o "cliente")
const crearUsuarioAdmin = async (req, res) => {
  try {
    const { email, password, rol = 'cliente' } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email y contraseña son obligatorios' });
    }
    if (!['admin', 'cliente'].includes(rol)) {
      return res.status(400).json({ error: 'Rol inválido. Debe ser admin o cliente.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const result = await pool.query(
      'INSERT INTO usuarios (email, password, rol) VALUES ($1, $2, $3) RETURNING id, email, rol',
      [email, hashedPassword, rol]
    );
    res.status(201).json({ mensaje: 'Usuario creado exitosamente', usuario: result.rows[0] });
  } catch (error) {
    console.error('Error al crear usuario:', error);
    res.status(500).json({ error: 'Error al crear el usuario. Puede que el email ya exista.' });
  }
};

const loginUsuario = async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const usuario = result.rows[0];
    const passwordValida = await bcrypt.compare(password, usuario.password);
    if (!passwordValida) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, rol: usuario.rol },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.json({ mensaje: 'Login exitoso', token });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error en el servidor al iniciar sesión' });
  }
};

// Modificar usuario: actualiza email, rol y (opcionalmente) contraseña si se envía
const modificarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, rol, password } = req.body;

    if (rol && !['admin', 'cliente'].includes(rol)) {
      return res.status(400).json({ error: 'Rol inválido. Debe ser admin o cliente.' });
    }

    let result;
    if (password && password.trim() !== '') {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      result = await pool.query(
        'UPDATE usuarios SET email = COALESCE($1, email), rol = COALESCE($2, rol), password = $3 WHERE id = $4 RETURNING id, email, rol',
        [email, rol, hashedPassword, id]
      );
    } else {
      result = await pool.query(
        'UPDATE usuarios SET email = COALESCE($1, email), rol = COALESCE($2, rol) WHERE id = $3 RETURNING id, email, rol',
        [email, rol, id]
      );
    }

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({ mensaje: 'Usuario actualizado exitosamente', usuario: result.rows[0] });
  } catch (error) {
    console.error('Error al modificar usuario:', error);
    res.status(500).json({ error: 'Error en el servidor al modificar usuario' });
  }
};

// Eliminar usuario
const eliminarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM usuarios WHERE id = $1 RETURNING id, email', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    res.json({ mensaje: 'Usuario eliminado correctamente', usuario: result.rows[0] });
  } catch (error) {
    console.error('Error al eliminar usuario:', error);
    res.status(500).json({ error: 'Error en el servidor al eliminar usuario' });
  }
};

module.exports = {
  registrarUsuario,
  crearUsuarioAdmin,
  loginUsuario,
  modificarUsuario,
  eliminarUsuario
};
