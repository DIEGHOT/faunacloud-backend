# FaunaCloud · Backend (API REST)

API de **Veterinaria San Marcos** (Caso A · Rancagua). Node.js 20 + Express + PostgreSQL (AWS RDS), autenticación JWT y documentación Swagger/OpenAPI.

## Identificación
* **Proyecto:** FaunaCloud · DSY1104 Desarrollo Fullstack II (2026-2)
* **Sección:** [COMPLETAR SECCIÓN]
* **Integrantes:** Diego Sanzana (`DIEGHOT`), Benjamín Rojas (`Roshia313`)
* **Frontend:** https://github.com/DIEGHOT/FaunaCloud — Desplegado en `http://54.225.35.52`
* **Documentación del proyecto (Drive):** https://drive.google.com/drive/folders/1CLCxx-GLsm_UA7XmG71Pfqn7-V34J19U?usp=drive_link
* **Diagrama ER:** https://drive.google.com/drive/folders/1CLCxx-GLsm_UA7XmG71Pfqn7-V34J19U?usp=drive_link — el modelo está en `sql/schema.sql`

## Swagger / OpenAPI
* **Producción (AWS EC2):** **`http://54.225.35.52:3000/api-docs`**
* **Local:** `http://localhost:3000/api-docs`

La definición vive en `docs/openapi.js`; **cada endpoint nuevo debe agregarse ahí**.

## Requisitos
Node.js 20+ y PostgreSQL 14+ (Amazon RDS con `DB_SSL=true`).

## Puesta en marcha
### Desarrollo local
```bash
npm install
cp .env.example .env        # completar credenciales de la base y JWT_SECRET
npm run db:init             # crea/actualiza tablas y carga datos de prueba (se puede repetir)
npm run dev                 # o: npm start
```

### Producción (AWS EC2 Ubuntu + Amazon RDS)
* **Infraestructura:** Instancia EC2 Ubuntu (`t3.micro`, IP `54.225.35.52`) conectada en la misma VPC a Amazon RDS PostgreSQL (`DB_SSL=true`).
* **Security Groups:** Puertos `22` (SSH), `80` (HTTP Nginx) y `3000` (API Express) abiertos en EC2; puerto `5432` (PostgreSQL) abierto en RDS para el grupo de seguridad de EC2.
* **Ejecución con PM2:**
  ```bash
  npm install
  # Configurar .env con DB_HOST, DB_PASSWORD, DB_SSL=true, JWT_SECRET y CORS_ORIGIN=[http://54.225.35.52](http://54.225.35.52)
  pm2 start server.js --name faunacloud-api
  pm2 save
  ```

`db:init` funciona también sobre una base ya existente: agrega tablas/columnas faltantes sin borrar datos.

Cuentas de prueba (datos ficticios; cámbialas antes de publicar):

| Rol | Correo | Clave |
|---|---|---|
| admin | admin@faunacloud.cl | Admin123! |
| recepcionista | recepcion@faunacloud.cl | Recepcion123! |
| cliente | cliente@faunacloud.cl | Cliente123! |

## Decisiones técnicas
* **Express + PostgreSQL (Amazon RDS)**, servidor en **Amazon EC2** Ubuntu administrado con **PM2** (pool de conexiones estable, sin cold starts).
* **Contraseñas:** bcrypt con salt. **Sesión:** JWT (2 h, configurable con `JWT_EXPIRES`) y renovación en `POST /auth/refresh`.
* **Seguridad:** el rol inicial lo fija el servidor (`cliente`). En cada petición protegida se consulta el usuario en la base, por lo que cambiar un rol o desactivar una cuenta se aplica al instante. Ningún secreto está en el repositorio (`.env` ignorado).
* **Regla central:** una fecha+hora admite una sola cita no cancelada. Se valida en la API (409) y la base lo garantiza con un índice único parcial (`ux_citas_horario`), incluso con solicitudes simultáneas.

## Modelo de datos
`usuarios` 1—N `mascotas` 1—N `citas` N—1 `servicios` N—1 `categorias`; `mascotas` 1—N `registros_clinicos` y `vacunas`.

## Roles y permisos
| Recurso | cliente | recepcionista | admin |
|---|---|---|---|
| Catálogo / categorías (lectura) | ✔ | ✔ | ✔ |
| Catálogo / categorías (escritura) | ✖ 403 | ✖ 403 | ✔ |
| Usuarios (CRUD, roles, desactivar) | ✖ 403 | ✖ 403 | ✔ |
| Perfil propio | ✔ | ✔ | ✔ |
| Mascotas | solo las suyas | todas | todas |
| Citas: solicitar / ver / cancelar | solo las suyas | todas | todas |
| Citas: confirmar / reagendar | ✖ 403 | ✔ | ✔ |
| Historial clínico: leer | solo sus mascotas | ✔ | ✔ |
| Historial clínico y vacunas: escribir | ✖ 403 | ✔ | ✔ |
| Reportes e ítems críticos | ✖ 403 | ✔ | ✔ |

## Endpoints (prefijo `/api/v1`)
`auth` (register, login, refresh) · `usuarios` (me, CRUD, estado, citas) · `categorias` · `servicios` (filtros `q`, `categoria_id`, `destacado`) · `mascotas` (+ `/historial`, `/registros`, `/vacunas`) · `vacunas/por-vencer` · `citas` (+ `disponibilidad`, `confirmar`, `reagendar`, `aceptar`, `cancelar`) · `reportes` (`resumen`, `atenciones`, `pacientes-nuevos`, `criticos`).
Detalle completo, con parámetros y respuestas, en Swagger.

## Pruebas rápidas
Importar `/api-docs` en Postman o usar "Authorize" en Swagger con el token de `POST /auth/login`.
Casos clave: 401 sin token · 403 recepcionista en `/usuarios` · 403 dueño leyendo mascota ajena · 409 cita en horario ocupado.