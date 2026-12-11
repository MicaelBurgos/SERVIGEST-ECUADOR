# ServiGest Ecuador

Plataforma web para gestionar solicitudes de servicio técnico: registro, aprobación, asignación de técnicos por especialidad y carga, seguimiento con plazos (SLA), historial inalterable, notificaciones en tiempo real y panel de indicadores.

Proyecto Primer Parcial de Desarrollo de Aplicaciones Web Avanzado (DAWA) 2025-2026, Universidad de Guayaquil, Ingeniería en Software. Docente: Juan Carlos Cedeño.

Equipo: Rodríguez Pin Francisco Javier, Burgos Terán Micael Donato, Nuques Martinetti Diego Xavier, Santacruz Salas Jostin Fabricio.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `backend/` | API REST (Node 22, Express 5, PostgreSQL), migraciones, datos de prueba y pruebas |
| `frontend/` | Aplicación React 19 con Vite, rutas protegidas y pruebas con Vitest |
| `docs/` | Manuales, informe de pruebas, diagramas, videos explicativos y evidencias |
| `docker-compose.yml` | Despliegue de referencia con PostgreSQL, API y frontend |

## Requisitos

- Node.js 22 o superior
- PostgreSQL 14 o superior (probado con 16) y un usuario con permiso para crear bases de datos

## Instalación local

```bash
cd backend
npm install
npm run configurar
```

Edite `.env.development` y `.env.test` con la cadena `DATABASE_URL` de su servidor y un `JWT_SECRETO` propio. Después:

```bash
npm run preparar
npm run dev
```

`npm run preparar` crea la base de datos si no existe, aplica las migraciones desde cero y carga los datos de prueba. La API queda en `http://localhost:3000` y la documentación Swagger en `http://localhost:3000/api/docs`.

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

La aplicación se abre en `http://localhost:5173`. Vite redirige `/api` hacia el backend, por lo que no se requiere configuración adicional.

## Usuarios de prueba

Todas las cuentas usan la contraseña `Servigest2026*`.

| Rol | Correo |
| --- | --- |
| Administrador | admin@servigest.ec |
| Coordinador | coordinador@servigest.ec |
| Técnico | luis@servigest.ec, ana@servigest.ec, jorge@servigest.ec, pedro@servigest.ec, maria@servigest.ec |
| Cliente | cliente1@clinicaguayas.ec, cliente2@santaana.edu.ec, cliente3@comercialdelta.ec |

La contraseña de prueba solo existe en el entorno de desarrollo; en producción cree usuarios nuevos y no ejecute `npm run seed`.

## Pruebas

```bash
cd backend && npm test
cd frontend && npm test
```

`npm test` del backend crea la base `servigest_test` si no existe y la reinicia en cada ejecución. Resultados: ver `docs/informe_pruebas.md`.

## Scripts del backend

| Script | Acción |
| --- | --- |
| `npm run dev` | API con recarga automática |
| `npm start` | API en modo normal |
| `npm run migrar` | Aplica migraciones pendientes |
| `npm run reiniciar` | Borra y recrea el esquema |
| `npm run seed` | Carga datos de prueba |
| `npm run preparar` | Crea base, reinicia esquema y carga datos |
| `npm run test:unitarias`, `test:integracion`, `test:e2e` | Subconjuntos de pruebas |

## Documentación

- [Manual técnico](docs/manual_tecnico.md)
- [Despliegue](docs/despliegue.md)
- [Manual de usuario por rol](docs/manual_usuario.md)
- [Informe de pruebas](docs/informe_pruebas.md)
- [Videos de explicativos](https://drive.google.com/drive/folders/1CLHs26bs2V0XTta0lYmb6UjaNe96Fslq?usp=sharing)
- Diagramas en `docs/diagramas/`
