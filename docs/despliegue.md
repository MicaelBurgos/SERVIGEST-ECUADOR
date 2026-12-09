# Guía de despliegue — ServiGest Ecuador

Estado de verificación: el sistema se ejecutó y probó en local con Node 22 y PostgreSQL 16. Los archivos de despliegue (`Dockerfile`, `docker-compose.yml`, `nginx.conf`, `vercel.json`) están incluidos pero **no se ejecutaron en un servidor real** durante el desarrollo; en el equipo de ejecución no había un servicio Docker activo. Antes de la demostración, siga la lista de verificación del final.

## 1. Variables de entorno del backend

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena de conexión de PostgreSQL |
| `JWT_SECRETO` | Sí | Cadena aleatoria larga; si cambia, todas las sesiones se invalidan |
| `PORT` | No | Puerto (por defecto 3000) |
| `CORS_ORIGIN` | Sí en producción | URL exacta del frontend |
| `DATABASE_SSL` | Según proveedor | `true` para bases administradas que exigen SSL |
| `JWT_EXPIRACION` | No | Vigencia del token (por defecto 8 h) |
| `BCRYPT_COSTO` | No | 12 recomendado en producción |
| `MOSTRAR_TOKEN_RECUPERACION` | No | Debe ser `false` en producción |
| `CARPETA_ADJUNTOS` | No | Ruta persistente para los archivos adjuntos |
| `LIMITE_LOGIN` | No | Intentos permitidos por ventana (10 por defecto) |
| `REVISOR_VENCIMIENTOS` | No | `false` desactiva la tarea de avisos de vencimiento |

Plantillas: `backend/.env.production.example`. Para generar un secreto:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 2. Opción A: Docker Compose (un solo servidor)

```bash
export JWT_SECRETO=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
export DB_CLAVE=una_clave_segura
docker compose up --build -d
```

- El backend aplica las migraciones al arrancar (`node scripts/migrar.js`).
- El frontend queda en `http://localhost:8080`; nginx reenvía `/api` al backend con el almacenamiento en búfer desactivado, requisito para que funcione el canal en tiempo real.
- Para cargar los datos de demostración: `docker compose exec backend node scripts/seed.js`. No lo ejecute en una instalación real con datos.

## 3. Opción B: servicios administrados (Render + Vercel)

**Base de datos**: cree una instancia PostgreSQL y copie su URL interna.

**Backend en Render (Web Service)**
- Directorio raíz: `backend`
- Build: `npm ci`
- Start: `node scripts/migrar.js && node src/server.js`
- Variables: las de la tabla anterior (`DATABASE_SSL=true` si corresponde y `CORS_ORIGIN` con la URL de Vercel)
- Agregue un disco persistente y apunte `CARPETA_ADJUNTOS` a él
- Verifique `https://SU-API/api/salud`

**Frontend en Vercel**
- Directorio raíz: `frontend`, comando de build `npm run build`, salida `dist`
- Variable `VITE_API_URL=https://SU-API` (sin barra final)
- `vercel.json` ya redirige todas las rutas a `index.html` para que funcionen los enlaces directos

Notas: los planes gratuitos suspenden el backend por inactividad; la primera petición puede tardar. Los datos de prueba se cargan una sola vez con `node scripts/seed.js` desde una consola del servicio.

## 4. Lista de verificación después de desplegar

1. `GET /api/salud` responde 200.
2. `/api/docs` muestra Swagger.
3. Iniciar sesión con el administrador y comprobar el panel.
4. Registrar una solicitud como cliente y ver que el coordinador recibe la notificación sin recargar (comprueba SSE a través del proxy).
5. Subir un adjunto y descargarlo.
6. Confirmar que `MOSTRAR_TOKEN_RECUPERACION=false` y que `JWT_SECRETO` no es el de desarrollo.

## 5. Respaldo y restauración

```bash
pg_dump "$DATABASE_URL" -Fc -f servigest.dump
pg_restore --clean --if-exists -d "$DATABASE_URL" servigest.dump
```

Respalde también la carpeta de adjuntos.
