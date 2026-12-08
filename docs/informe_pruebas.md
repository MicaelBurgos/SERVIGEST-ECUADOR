# Informe de pruebas — ServiGest Ecuador

## 1. Alcance y entorno

| Elemento | Detalle |
| --- | --- |
| Fecha de ejecución | 5 de diciembre de 2026 |
| Sistema | Linux, Node 22, PostgreSQL 16 en local |
| Backend | `node:test` + supertest contra una base real `servigest_test` que se reinicia en cada corrida (sin simulacros de base de datos) |
| Frontend | Vitest 3 + Testing Library + jsdom; recorrido manual automatizado con Chromium (Playwright) contra la API real |
| Evidencias | `docs/evidencias_pruebas/` (salidas completas) y `docs/evidencias_pantallas/` (20 capturas) |

Las salidas originales están sin editar en `backend_npm_test.txt`, `backend_detalle_spec.txt`, `frontend_vitest.txt` y `frontend_build.txt`.

## 2. Resultados

| Suite | Archivo | Pruebas | Resultado |
| --- | --- | --- | --- |
| Unitarias | `maquina_estados` | 12 | Aprobadas |
| Unitarias | `plazos` | 9 | Aprobadas |
| Unitarias | `reglas_asignacion` (incluye permisos) | 10 | Aprobadas |
| Unitarias | `validadores` | 16 | Aprobadas |
| Integración | `auth` | 15 | Aprobadas |
| Integración | `limite_login` | 1 | Aprobada |
| Integración | `administracion` (usuarios, clientes, técnicos) | 19 | Aprobadas |
| Integración | `catalogos` | 12 | Aprobadas |
| Integración | `solicitudes` | 33 | Aprobadas |
| Integración | `asignaciones` | 13 | Aprobadas |
| Integración | `adjuntos` | 7 | Aprobadas |
| Integración | `notificaciones` (incluye SSE real) | 11 | Aprobadas |
| Integración | `dashboard` | 9 | Aprobadas |
| Integración | `seguridad` (cabeceras, CORS, matriz de roles) | 10 | Aprobadas |
| Integración | `openapi` | 6 | Aprobadas |
| Extremo a extremo | `flujos` | 3 | Aprobadas |
| **Backend total** | | **186** | **186 aprobadas, 0 fallidas** (13,6 s) |
| Frontend | validaciones, formato, cliente HTTP, componentes, rutas protegidas, login, restablecer y nueva solicitud | **34** | **34 aprobadas, 0 fallidas** |
| Compilación | `vite build` | — | Correcta |

## 3. Cobertura de lo exigido

| Requisito del enunciado | Evidencia |
| --- | --- |
| Pruebas unitarias de al menos cinco reglas críticas | Máquina de estados (RN-01, RN-04), plazos (RN-06), asignación (RN-05), permisos (RN-02, RN-03) y validadores: 47 pruebas |
| Integración de endpoints con escenarios positivos y negativos | 136 pruebas de integración sobre los grupos de endpoints (autenticación, usuarios, clientes, técnicos, catálogos, solicitudes, asignaciones, adjuntos, notificaciones, dashboard) con casos exitosos y de error (400, 401, 403, 404, 409, 422, 429); una prueba comprueba además que las 41 rutas del contrato OpenAPI existen en el servidor |
| Dos flujos de extremo a extremo | `tests/e2e/flujos.test.js`: (1) registro, aprobación, asignación, atención, resolución y cierre con historial; (2) consulta, seguimiento, solicitud de información, reapertura y cierre. Un tercero cubre sesión, revocación y recuperación de contraseña |
| Autorización por roles | Matriz de 19 rutas por 4 roles y anónimo en `seguridad.test.js`; reglas RN-02 y RN-03 en `solicitudes` y `asignaciones` |
| Entradas inválidas | Validadores unitarios, JSON malformado, cuerpo excesivo (413), identificadores inválidos, SQL/HTML en textos, campos protegidos ignorados |
| Verificación responsiva | Recorrido con Chromium a 1366 px y 390 px (capturas 14 a 16); sin desbordamiento horizontal en móvil |
| Estados de carga, error y vacío | Pruebas de `Estado`, `useConsulta` y pantallas; captura 02 y errores con reintento |
| Informe de defectos | Sección 5 |

### Reglas de negocio

| Regla | Prueba principal |
| --- | --- |
| RN-01 | Resolver y cerrar sin resolución responde 422; el trigger de la base también lo impide si se evade la API |
| RN-02 | Un técnico ajeno a la solicitud recibe 403 al intentar cambiarla |
| RN-03 | Un cliente no ve solicitudes, notificaciones ni indicadores de otro cliente |
| RN-04 | Desde cerrada solo se permite «en proceso» por coordinador o administrador y con comentario; cualquier otro destino responde 409; el historial registra la reapertura |
| RN-05 | Especialidad, disponibilidad y carga máxima rechazan con 422; 5 asignaciones simultáneas nunca superan la carga máxima |
| RN-06 | Clasificación en plazo, próxima a vencer, vencida, cumplida e incumplida calculada en el backend; filtro por plazo |
| RN-07 | Cada transición crea su registro; el historial no admite `UPDATE`, `DELETE` ni `TRUNCATE` (probado directamente en la base) |
| RN-08 | 5 aprobaciones paralelas de la misma solicitud producen un 200 y cuatro 409; estados inexistentes responden 404 |

## 4. Verificación de la interfaz con navegador real

Se ejecutó el flujo completo desde la interfaz con tres cuentas distintas sobre la API y la base reales: el cliente registró la solicitud SOL-2026-0026, el coordinador la aprobó y asignó, la técnica asignada la inició, intentó resolverla sin resolución (el sistema lo impidió, captura 18) y luego la resolvió, y el cliente la cerró. El historial final mostró 6 movimientos.

| Captura | Muestra |
| --- | --- |
| 01, 02 | Validación del login y error de credenciales |
| 03 | Panel de indicadores del administrador |
| 04, 05 | Listado con filtros y detalle de una solicitud |
| 06 a 11 | Usuarios, clientes, técnicos, catálogos, notificaciones y perfil |
| 12, 13 | Validación del formulario y solicitud creada |
| 14 a 16 | Vista móvil: panel, menú y listado |
| 17 a 20 | Asignación, resolución con validación, solicitud resuelta y cerrada |

También se comprobó que sin sesión `/usuarios` redirige a `/login` y que un cliente que abre `/usuarios` llega a «Acceso denegado». Durante esta verificación el límite de intentos de acceso bloqueó una sesión de prueba por exceso de inicios consecutivos (comportamiento esperado, regla de seguridad); se reinició el servicio para continuar.

## 5. Defectos detectados y acciones correctivas

| # | Defecto | Cómo se detectó | Corrección | Estado |
| --- | --- | --- | --- | --- |
| D1 | `GET /api/solicitudes?plazo=vencida` respondía 500: la consulta agregaba un parámetro SQL que la rama «vencida» no usaba | Prueba de integración del filtro por plazo | Cada rama agrega únicamente los parámetros que utiliza | Corregido |
| D2 | Un middleware de autenticación aplicado a todo el router de catálogos hacía que rutas inexistentes respondieran 401 en lugar de 404 JSON uniforme | `seguridad.test.js` (rutas inexistentes) | Se limitó `autenticar` a las rutas de catálogos | Corregido |
| D3 | Las rutas CRUD de catálogos aparecían en OpenAPI sin el prefijo `/api`, por lo que la documentación no correspondía a rutas reales | `openapi.test.js` (toda ruta documentada existe) | Se corrigieron las rutas del generador del contrato | Corregido |
| D4 | La operación del canal SSE no documentaba la respuesta 500 | `openapi.test.js` (respuestas de error) | Se agregó la respuesta al contrato | Corregido |
| D5 | Los datos de prueba generaban un mensaje de cancelación con el estado anterior equivocado | Revisión de la semilla | Se captura el estado previo antes de mover la solicitud | Corregido |
| D6 | Claves `description`/`descripcion` inconsistentes en el contrato OpenAPI | Validación con swagger-parser | Se unificaron | Corregido |
| D7 | Gráfica de evolución con curvas suavizadas que parecían bajar de cero | Revisión visual del panel | Se usó interpolación lineal y se desactivó la animación del gráfico circular | Corregido |

Además, algunas pruebas fallaron por supuestos incorrectos del propio caso de prueba (por ejemplo, la capacidad de un técnico agotada por pruebas previas); se ajustaron las pruebas y no se consideran defectos del producto.

## 6. Limitaciones de las pruebas

- No se midió cobertura de código con una herramienta; la cobertura se justifica por regla de negocio y por endpoint.
- Las pruebas de interfaz con Testing Library cubren autenticación, rutas protegidas, formularios y componentes de estado; las pantallas de administración y el detalle se verificaron con el recorrido en navegador, no con pruebas automatizadas de componentes.
- La verificación responsiva se hizo en Chromium a 1366 px y 390 px; no se probó en Safari, Firefox ni dispositivos físicos.
- No se hicieron pruebas de carga.
- El despliegue con Docker, Render y Vercel no se ejecutó (ver `docs/despliegue.md`).
- Las contribuciones por integrante en Git deben demostrarse con los commits reales del equipo; este informe no las sustituye.

## 7. Cómo reproducir

```bash
cd backend && npm install && npm run configurar && npm test
cd ../frontend && npm install && npm test && npm run build
```
