# Manual de usuario por rol — ServiGest Ecuador

## Acceso general

1. Abra la dirección de la aplicación e ingrese su correo y contraseña. Si algún dato es incorrecto verá un mensaje; después de 10 intentos en 15 minutos el acceso se bloquea temporalmente.
2. Si olvidó su contraseña, use «¿Olvidó su contraseña?», escriba su correo y siga el enlace de restablecimiento. La nueva contraseña debe tener al menos 8 caracteres con letras y números. El enlace vence a los 30 minutos y sirve una sola vez.
3. Para salir use el botón **Salir**. Si la sesión expira, la aplicación vuelve al inicio de sesión.

![Inicio de sesión con validación](evidencias_pantallas/01_login_validacion.png)

Elementos comunes: el menú lateral cambia según su rol; la **campana** muestra las notificaciones nuevas (el punto verde indica que el canal en tiempo real está activo); **Mi perfil** permite cambiar su nombre, correo y contraseña. En el celular, el menú se abre con el botón de tres rayas.

Estados de una solicitud: registrada, aprobada, asignada, en proceso, pendiente de información, resuelta, cerrada y cancelada.

---

## Cliente

Ve únicamente las solicitudes de su empresa.

**Registrar una solicitud**
1. Menú **Nueva solicitud**.
2. Elija la sede, la categoría y la prioridad (al elegirla verá el plazo de atención en horas), indique el equipo afectado si lo conoce y describa el problema con al menos 10 caracteres.
3. Pulse **Registrar solicitud**. Si falta algún dato, el campo se marca en rojo con el motivo.
4. Se abre el detalle con el código `SOL-AAAA-NNNN`. Puede adjuntar fotos o PDF (PNG, JPG o PDF, máximo 5 MB y 5 archivos).

![Formulario con validaciones](evidencias_pantallas/12_nueva_validacion.png)

**Dar seguimiento**
- **Solicitudes** lista sus registros; filtre por estado, prioridad, plazo y fechas, o busque por código o texto.
- En el detalle verá el historial de estados, los comentarios, los adjuntos y el plazo (en plazo, próxima a vencer, vencida o cumplida).
- Si el técnico pide información, recibirá una notificación; responda con un comentario.

**Cerrar o reabrir**: cuando la solicitud esté **resuelta**, revise la resolución y pulse **Cerrar solicitud**. Si el problema continúa puede **Reabrir** indicando el motivo (la solicitud vuelve a «en proceso»; el plazo original no se extiende).

**Panel**: muestra el resumen de sus propias solicitudes con filtros de fechas.

---

## Técnico

Ve solo las solicitudes asignadas a su cargo (menú **Mis asignaciones**).

1. Abra una solicitud en estado **asignada** y pulse **Iniciar atención**.
2. Si necesita datos del cliente, pulse **Solicitar información** y escriba la pregunta (obligatorio). Cuando el cliente responda, pulse **Reanudar atención**.
3. Al terminar, pulse **Marcar como resuelta** y describa la resolución aplicada. Sin resolución el sistema no permite continuar.
4. Use los comentarios para dejar constancia del trabajo y los adjuntos para evidencias.

![Resolver exige documentar la resolución](evidencias_pantallas/18_resolver_sin_resolucion.png)

El panel muestra su carga actual frente a su carga máxima y los vencimientos de sus solicitudes. No puede modificar solicitudes de otros técnicos ni cerrarlas.

---

## Coordinador

Ve todas las solicitudes, clientes y técnicos, y consulta los catálogos y parámetros (sin modificarlos).

**Aprobar o cancelar**: en una solicitud **registrada** use **Aprobar** o **Cancelar solicitud** (el comentario es obligatorio al cancelar).

**Asignar o reasignar un técnico**
1. En una solicitud **aprobada** pulse **Asignar técnico**.
2. La lista muestra técnicos con la especialidad de la categoría y disponibles, con su carga actual y máxima; los que no tienen cupo aparecen bloqueados.
3. Escriba la justificación (mínimo 5 caracteres) y confirme. Todas las asignaciones quedan en el historial de asignaciones.

![Asignación de técnico](evidencias_pantallas/17_asignar_tecnico.png)

**Cerrar y reabrir**: puede cerrar solicitudes resueltas y reabrir una cerrada con un motivo, que queda auditado.

**Panel**: filtre por fechas, prioridad, categoría, cliente y técnico; revise estados, prioridades, evolución, carga por técnico y la lista de solicitudes vencidas o próximas a vencer. **Descargar reporte CSV** exporta las solicitudes del periodo.

![Panel de indicadores](evidencias_pantallas/03_dashboard_admin.png)

**Clientes y técnicos**: consulta de datos, sedes, carga y disponibilidad.

---

## Administrador

Tiene todas las funciones del coordinador y además:

- **Usuarios**: crear usuarios internos (administrador o coordinador), editarlos, restablecer su contraseña y desactivarlos. No puede desactivarse a sí mismo.
- **Clientes**: registrar clientes (RUC de 13 dígitos terminado en 001, correo de acceso, contraseña inicial y sede principal), editarlos, administrar sus **sedes** y desactivarlos.
- **Técnicos**: registrar técnicos con su especialidad y carga máxima, marcarlos como disponibles o no disponibles y editarlos.
- **Catálogos**: especialidades, categorías (cada una pertenece a una especialidad), prioridades con su plazo en horas y parámetros del sistema (horas de alerta de vencimiento, límites de adjuntos, vigencia de recuperación y carga máxima sugerida).
- Puede registrar solicitudes en nombre de un cliente.

Si intenta eliminar un registro que está en uso, el sistema lo rechaza o lo desactiva y le explica el motivo, para no perder el historial.

![Catálogos](evidencias_pantallas/09_catalogos.png)

---

## Notificaciones

Recibirá avisos cuando: se registra una solicitud, se aprueba, se asigna o reasigna, cambia de estado, se pide información, se cierra o está por vencer. Aparecen en la campana sin recargar la página y en **Notificaciones**, donde puede filtrar las no leídas, marcarlas como leídas y abrir la solicitud relacionada. Quien realiza la acción no recibe su propio aviso.

## Mensajes frecuentes

| Mensaje | Qué hacer |
| --- | --- |
| «Su sesión expiró. Inicie sesión nuevamente.» | Inicie sesión de nuevo |
| «El técnico ya tiene N solicitudes en curso y su máximo es M» | Elija otro técnico o espere a que libere carga |
| «El técnico no está disponible» o «La especialidad del técnico no corresponde…» | Elija un técnico de la lista de elegibles |
| «RN-01: debes documentar la resolución antes de resolver la solicitud» | Describa la resolución aplicada |
| «Debes indicar un comentario para pasar a …» | Escriba el comentario obligatorio |
| «Tu rol no puede cambiar la solicitud de … a …» | Esa acción corresponde a otro rol |
| «No se pudo conectar con el servidor…» | Revise su conexión y pulse **Reintentar** |
| Pantalla «Acceso denegado» | Su rol no tiene permiso para esa sección |
