# Club Ciudad · Portal de socios

Primera versión funcional para navegador y como aplicación web instalable (PWA). Usa el escudo C.C.B.A. recortado del archivo compartido «Escudo C.C.B.A. y Muni360.png». El diseño toma de Muni360 el celeste claro, las superficies redondeadas y la navegación adaptada al dispositivo.

## Carpeta de trabajo

Abrí Gestion Muni en VS Code o Antigravity. El código del Portal de socios está en `public/` y la aplicación Club Ciudad Gestión para Windows se prepara en `desktop/`.

- Windows 0.8.2. El instalador firmado del piloto y sus archivos de verificación están en `entregables/Windows/`.
- Portal de socios 0.8.2. Abrí `entregables/Web/Portal-Socios-0.8.2.html` para ver la demo. El ZIP web contiene los archivos para servir el portal. Para probar el modo instalable de navegador, ejecutá `npm start` en la raíz.
- Datos locales de Windows. Las copias del perfil están en `respaldos/`. Los entregables y las copias del perfil quedan fuera de Git.

## Abrir y probar

Requiere Node.js 20 o superior. El proyecto funciona sin instalar paquetes.

```sh
npm start
npm test
```

Abrí <http://127.0.0.1:4173>. Para servirlo en un alojamiento estático, la raíz publicable es `public/`. La instalación y la caché offline requieren HTTPS o localhost. En computadoras y Android, usá la opción de instalación del navegador. En iPhone, usá Safari y «Agregar a inicio». La carcasa queda disponible sin conexión luego de una primera carga completa. El portal oficial requiere conexión.

Para generar una versión de consulta que se abre como archivo HTML, ejecutá `node scripts/build-preview.mjs`. La instalación y el modo offline por caché se comprueban con la versión servida.

## Novedades de 0.8.2

- La revisión de padrón identifica filas incompletas y comillas mal cerradas en el CSV.
- Si falla el guardado web, la importación queda disponible para reintentar y se informa el motivo.

## Entrega de nuevas versiones

Cada actualización se integra en `main`, se empaqueta como instalador firmado para Windows y se verifica en el Portal de socios publicado por GitHub Pages.

## Novedades de 0.8.1

- **Recargo por mora mensual**: 3% por cada mes o fracción de atraso, con 15 días de gracia, según lo que definió el club. Cada mes se recarga una sola vez y nunca sobre otro recargo. Un recargo aplicado con la 0.8.0 cuenta como el primer mes.

## Novedades de 0.8.0

- **Cobranza**: deudores por antigüedad (1 a 30, 31 a 60, 61 a 90 y más de 90 días), gestiones por llamado, WhatsApp, correo o presencial, promesas de pago con seguimiento, recordatorio al portal del socio (uno por día) y suspensión o rehabilitación del ingreso.
- **Recargo por mora**: porcentaje y días de gracia configurables, con vista previa.
- **Ajustes de cuenta**: cargos manuales, bonificaciones parciales y anulaciones, siempre con motivo. Quedan en la ficha y en la auditoría.
- **Débitos automáticos**: lote para los socios adheridos, rendición del banco con rechazos (aviso al socio y gestión registrada) y planilla CSV.
- **Egresos y resultado**: gastos por proveedor y categoría, anulación con motivo y resultado mensual (cobrado contra egresos) para la Comisión. Un mes sin egresos cargados figura como “Sin cargar”.
- **Libre deuda**: el socio emite el certificado desde Mi cuenta si no tiene deuda vencida, listo para imprimir o guardar como PDF.
- **Importar padrón**: alta masiva desde CSV (Excel o Google Sheets) con revisión fila por fila antes de importar.
- **Resumen**: tareas pendientes con acceso directo, y los cuadros de Administración, Tesorería y Comisión se pliegan y despliegan (se recuerda la elección).
- **Asistencia** se quitó del sistema (menú, perfil Profesora, reportes e indicadores).
- Todas las pantallas internas tienen “Volver”.

## Novedades de 0.7.0

- **Eventos y entradas**: el socio compra o reserva entradas para él y sus invitados; se cargan a su cuenta y cada entrada tiene QR. Administración crea eventos, ve la venta y el listado.
- **Pases de invitado**: QR por invitado y por día, con límite mensual de ejemplo por grupo familiar (4). Se valida una sola vez en el ingreso.
- **Control de ingreso**: además del carnet, lee pases de invitado y entradas, y avisa si es de otro día, si ya se usó o si la entrada está impaga.
- **Lista de espera**: si una actividad no tiene vacantes, el socio se anota. Cuando se libera un lugar se le ofrece por 48 horas y le llega un aviso.
- **Asistencia**: planilla de presentes por clase pensada para el celular del profe (nuevo perfil Profesora), con porcentaje por socio y exportación.
- **Hacete socio**: solicitud de alta online; Secretaría la aprueba (crea la ficha, el número y el aviso de bienvenida) o la rechaza con motivo.
- **Consultas y reclamos**: el socio escribe, Secretaría responde desde una bandeja única y la respuesta llega a sus notificaciones.
- **Reportes**: padrón, morosos con días de atraso, asistencia, accesos, entradas y solicitudes en CSV.
- **Búsqueda rápida**: botón de lupa o Ctrl + K para ir a cualquier socio o pantalla.
- **Comisión**: nuevo bloque “Servicios al socio” con solicitudes, consultas, asistencia, entradas y listas de espera.
- **Arreglos**: la barra de gestión queda pegada al borde derecho en pantallas anchas y todas las pantallas internas tienen “Volver”.

## Novedades de 0.6.0

Las ideas se tomaron de otros sistemas de gestión de clubes. El detalle y las fuentes están en `docs/mejoras-0.6.md`.

- **Mi carnet**: carnet digital con QR del día, estado del socio y carnets de la familia.
- **Turnos**: grilla de 7 días con 5 canchas y filtro por deporte. Si hay deuda vencida, no se puede reservar.
- **Beneficios**: convenios de ejemplo para socios.
- **Comunicados** (Administración): avisos segmentados con conteo de enviados y leídos, más un recordatorio de deuda listo para enviar.
- **Control de ingreso** (Administración): lectura del QR con lector USB o del número de socio, con resultado verde, amarillo o rojo y registro de lecturas.
- **Comisión**: recaudación de 6 meses, deuda vencida por antigüedad y cobrabilidad del mes.
- **Padrón de ejemplo**: en Administración → Resumen, Dirección carga 36 socios ficticios con 6 meses de historia.
- **Celular**: la cabecera se reordenó para que el selector de socio no se superponga.

## Funciones disponibles

| Sección | Demostración incluida |
| --- | --- |
| Mi cuenta | Cuotas, saldo, vencimientos, selección de cargos y simulación de pago total o parcial |
| Comprobantes | Historial, detalle imprimible y exportación CSV |
| Pagos online | Consulta de operaciones registradas en la demo |
| Actividades | Catálogo, horarios, arancel mensual y preparación del pago de una actividad inscripta |
| Mis inscripciones | Altas y bajas de ejemplo por integrante |
| Mi carnet | Credencial digital con QR del día y estado para ingresar |
| Turnos e invitados | Grilla de 7 días, filtro por deporte, reserva, invitado opcional, cancelación, exportación a calendario y bloqueo por deuda vencida |
| Beneficios | Convenios de ejemplo para socios |
| Débito automático | Consulta del estado y simulación de adhesión o baja |
| Noticias | Listado, detalle y favoritos por integrante |
| Avisos | Bandeja con comunicados del club, contador de pendientes y preferencias |
| Perfil | Cambio local de datos de ejemplo y enlace oficial para la contraseña |
| Inicio | Selector de integrantes, estado de cuenta, próximo turno, búsqueda y accesos rápidos |

## Código e integración

- `public/data.js` reúne datos ficticios, novedades de muestra y rutas verificadas del portal vigente.
- `public/club.js` reúne carnet, control de ingreso, comunicados, indicadores y padrón de ejemplo. `public/extras.js` dibuja esas pantallas. `public/qr.js` es qrcode-generator 1.4.4 (MIT).
- `public/domain.js` contiene reglas de demostración para pagos, aranceles, turnos, búsquedas y exportaciones.
- `public/ui.js` renderiza las secciones y sus accesos al portal oficial.
- `public/app.js` maneja navegación, diálogos, almacenamiento local e instalación.
- `public/sw.js` cachea únicamente archivos propios de la aplicación. Al actualizar la lista de archivos o el contenido de una publicación, incrementá su versión de caché.

La demo mantiene los datos de ejemplo en el navegador y no solicita contraseña, medio de pago ni credenciales de socio. Los enlaces al portal vigente abren la gestión real en otra pestaña. El sistema vigente y el sitio del club quedan fuera de este proyecto.

Para operar con datos reales hace falta documentación y acceso autorizado de CleverSoft para autenticación, socios y grupo familiar, movimientos y pagos, turnos e inscripciones. La integración debe resolverse del lado del servidor con sesiones y permisos por integrante. El servidor integrador debe aplicar idempotencia a pagos y reservas y registrar el resultado que confirma el proveedor. El almacenamiento del navegador de esta demo solo sirve para los ejemplos locales.

## Pruebas

`npm test` cubre aislamiento entre integrantes, selección inconsistente y duplicación de pagos, disponibilidad y cancelación de turnos, aranceles mensuales, formatos de fecha, búsqueda y accesos verificados. `server.mjs` está pensado para abrir el proyecto localmente. La app puede alojarse como archivos estáticos.

## Publicación de la demo

GitHub Pages publica la carpeta public/ cuando un push llega a main y pasan las pruebas. En VS Code se puede editar el proyecto, ejecutar npm test en la terminal y usar Control de código fuente para confirmar y subir los cambios. La página de Actions muestra el estado de cada publicación.
