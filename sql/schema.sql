-- FaunaCloud · esquema relacional (PostgreSQL). Idempotente: se puede ejecutar varias veces
-- y también sobre la base ya existente (agrega lo que falte sin borrar datos).

CREATE TABLE IF NOT EXISTS usuarios (
  id        SERIAL PRIMARY KEY,
  email     VARCHAR(150) UNIQUE NOT NULL,
  password  VARCHAR(255) NOT NULL,
  rol       VARCHAR(20)  NOT NULL DEFAULT 'cliente'
);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS nombre   VARCHAR(120);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefono VARCHAR(30);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS activo   BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS creado_en TIMESTAMP NOT NULL DEFAULT NOW();
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_rol_check CHECK (rol IN ('admin','recepcionista','cliente'));

CREATE TABLE IF NOT EXISTS categorias (
  id          SERIAL PRIMARY KEY,
  nombre      VARCHAR(80) UNIQUE NOT NULL,
  descripcion TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS servicios (
  id               SERIAL PRIMARY KEY,
  nombre           VARCHAR(120) NOT NULL,
  descripcion      TEXT NOT NULL DEFAULT '',
  precio           NUMERIC(10,2) NOT NULL,
  duracion_minutos INTEGER NOT NULL DEFAULT 30
);
ALTER TABLE servicios ADD COLUMN IF NOT EXISTS categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL;
ALTER TABLE servicios ADD COLUMN IF NOT EXISTS disponible   BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE servicios ADD COLUMN IF NOT EXISTS destacado    BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS mascotas (
  id               SERIAL PRIMARY KEY,
  usuario_id       INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre           VARCHAR(80) NOT NULL,
  especie          VARCHAR(40) NOT NULL,
  raza             VARCHAR(80),
  fecha_nacimiento DATE,
  notas            TEXT,
  creado_en        TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citas (
  id             SERIAL PRIMARY KEY,
  usuario_id     INTEGER NOT NULL REFERENCES usuarios(id),
  servicio_id    INTEGER NOT NULL REFERENCES servicios(id),
  nombre_mascota VARCHAR(80),
  fecha          DATE NOT NULL,
  hora           TIME NOT NULL,
  estado         VARCHAR(20) NOT NULL DEFAULT 'pendiente'
);
ALTER TABLE citas ADD COLUMN IF NOT EXISTS mascota_id     INTEGER REFERENCES mascotas(id) ON DELETE SET NULL;
ALTER TABLE citas ADD COLUMN IF NOT EXISTS motivo         TEXT;
ALTER TABLE citas ADD COLUMN IF NOT EXISTS codigo         VARCHAR(20);
ALTER TABLE citas ADD COLUMN IF NOT EXISTS nota_recepcion TEXT;
ALTER TABLE citas ADD COLUMN IF NOT EXISTS creado_en      TIMESTAMP NOT NULL DEFAULT NOW();
ALTER TABLE citas ALTER COLUMN nombre_mascota DROP NOT NULL;
ALTER TABLE citas ALTER COLUMN estado SET DEFAULT 'pendiente';
-- Regla central: no puede haber dos citas no canceladas en la misma fecha y hora
-- (la base lo garantiza aunque lleguen dos solicitudes simultáneas).
CREATE UNIQUE INDEX IF NOT EXISTS ux_citas_horario ON citas (fecha, hora) WHERE estado <> 'cancelada';

CREATE TABLE IF NOT EXISTS registros_clinicos (
  id              SERIAL PRIMARY KEY,
  mascota_id      INTEGER NOT NULL REFERENCES mascotas(id) ON DELETE CASCADE,
  cita_id         INTEGER REFERENCES citas(id) ON DELETE SET NULL,
  profesional_id  INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  fecha           DATE NOT NULL DEFAULT CURRENT_DATE,
  diagnostico     TEXT NOT NULL,
  tratamiento     TEXT,
  medicamentos    TEXT,
  proximo_control DATE,
  creado_en       TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vacunas (
  id                SERIAL PRIMARY KEY,
  mascota_id        INTEGER NOT NULL REFERENCES mascotas(id) ON DELETE CASCADE,
  nombre            VARCHAR(100) NOT NULL,
  fecha_aplicacion  DATE NOT NULL,
  fecha_vencimiento DATE NOT NULL,
  creado_en         TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_citas_usuario ON citas (usuario_id);
CREATE INDEX IF NOT EXISTS ix_mascotas_usuario ON mascotas (usuario_id);
CREATE INDEX IF NOT EXISTS ix_vacunas_venc ON vacunas (fecha_vencimiento);
