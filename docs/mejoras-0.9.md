# Club Ciudad Gestión 0.9.0 · Relevamiento y mejoras

Relevamiento del 22/12/2026. Se compararon funcionalidades de plataformas de gestión de clubes deportivos (ClubExpress, CourtReserve, Tamarran, Join It, Lila Clubes, Clubbi y GestiónClub) para identificar mejoras útiles sin incorporar dependencias externas ni mezclar datos reales.

## Qué se agregó en la rama `mejoras/0.9.0`

### 1. Correcciones base (0.8.2 → mejoras/0.9.0)
- **Dependencia de fecha en control de ingreso:** `fitness()` y `gate()` en `public/records.js` ahora aceptan `day = today()`, y `standing()`, `checkAccess()`, `accessReasons()` y `audience()` en `public/club.js` propagan la fecha de evaluación.
- **Terminología unificada:** se reemplazaron las 44 apariciones de `carné` / `carnés` por `carnet` / `carnets` en web, escritorio, pruebas y documentación.

### 2. Módulo de operación (`public/operacion.js`)
| Función | Inspirado en | Qué resuelve |
| --- | --- | --- |
| **Apto médico digital (renovación + bandeja)** | Tamarran, ClubExpress | El socio informa la renovación (`submitMedicalCert`), Secretaría aprueba o rechaza con motivo (`approveMedicalCert`, `rejectMedicalCert`), actualiza el legajo y envía aviso. `expiringFitness` lista vencidos y por vencer (≤30 días). |
| **Bloqueo de canchas y ocupación** | CourtReserve, Join It | Administración bloquea una cancha por fecha y franja (`blockCourtSlot`, `removeCourtBlock`) validando conflictos con reservas existentes. `reserveDemo` rechaza turnos sobre canchas bloqueadas. `courtOccupancy` resume ocupación y bloqueos. |
| **Lista de espera de turnos** | CourtReserve, Tamarran | Si una cancha está ocupada, el socio se anota en espera (`joinCourtWaitlist`, `leaveCourtWaitlist`). Al liberarse el turno, `notifyNextCourtWait` avisa al primero de la lista. |
| **Becas y convenios porcentuales** | Clubes deportivos locales | Alta, vigencia, baja (`saveScholarship`, `activeScholarship`) y cálculo de descuento (`applyScholarshipDiscount`) con registro en legajo. |
| **Mensajes de cobranza para WhatsApp** | Clubbi, Lila Clubes | Generación de mensaje personalizado con deuda vencida y enlace al portal (`whatsappCollectionMessage`, `whatsappLink`), listo para copiar o abrir manualmente. |
| **Resumen operativo** | GestiónClub | `operationSummary` consolida pendientes de aptos, vencimientos próximos, bloqueos activos, espera en canchas y becas vigentes. |

## Próximo paso para la UI y el piloto real
- Conectar `public/operacion.js` a pantallas del portal (`public/ui.js`, `public/extras.js`, `public/app.js`) y de escritorio (`desktop/`).
- En paralelo, preparar el piloto con backend real en un **proyecto separado** de Google Cloud (Firebase Auth, Firestore y endpoint de notificaciones de Mercado Pago sandbox), según `AGENTS.md`.
