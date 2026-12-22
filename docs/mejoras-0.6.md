# Club Ciudad Gestión 0.6.0 · Qué se tomó del mercado

Relevamiento del 12/12/2026. Se compararon funciones y patrones de diseño de sistemas de gestión de clubes. Se tomaron ideas, no marcas, logos ni diseños propios de otros productos. La identidad visual sigue siendo la del club.

## Qué ofrece hoy el sistema que usa el club

miClub de CleverSoft. Según su sitio y su app publicada, ofrece:

- ingreso con clave;
- consulta de estado de cuenta y pago de cuotas, actividades y merchandising;
- reserva de turnos;
- noticias y notificaciones;
- datos de afiliado, descuentos y promociones;
- varios clubes en una misma cuenta.

En la tienda de apps tiene una calificación de alrededor de 3,7 sobre 5, con pocas reseñas.

## Ideas tomadas de otros sistemas

| Idea | Visto en | Cómo quedó en Club Ciudad |
| --- | --- | --- |
| Carnet de socio digital | TidyHQ (plan Pro), miClub (datos de afiliado) | **Mi carnet**: credencial con QR que cambia cada día, estado del socio y carnets de toda la familia. Se puede imprimir. |
| Bloquear servicios a quien no pagó | SportMember (bloquea la inscripción si hay deuda) | Si hay deuda vencida, no se puede reservar turno. El socio ve un aviso con acceso directo a Mi cuenta. |
| Reservas por grilla de días y horarios | Apps de reserva de canchas | **Turnos**: los próximos 7 días, filtro por deporte, horarios libres, ocupados y propios. Ahora hay 5 canchas. |
| Mensajería segmentada y avisos automáticos | SportMember, TidyHQ, tendencias del sector | **Comunicados**: avisos para todos o por categoría, actividad, saldo, deuda vencida o apto médico. Se ve cuántos se enviaron y cuántos se leyeron. Incluye un recordatorio de deuda listo para enviar. |
| Vista global de quién debe | SportEasy (quién pagó y quién no) | **Comisión**: recaudación de los últimos 6 meses, deuda vencida por antigüedad (1–30, 31–60, 61–90 y más de 90 días) y cobrabilidad del mes. Cada gráfico tiene su tabla. |
| Control de acceso con credencial | Software de clubes y gimnasios | **Control de ingreso**: se escanea el QR con un lector USB o se escribe el número de socio. Muestra verde, amarillo o rojo con el motivo y registra la lectura. |
| Descuentos para socios | miClub (descuentos y promociones) | **Beneficios**: catálogo de convenios de ejemplo. |
| Importación de padrón | Pitchero, MiClub (TPI UTN) | **Padrón de ejemplo**: carga 36 socios ficticios con 6 meses de historia para mostrar el sistema con volumen. La importación real desde CleverSoft queda para el relevamiento. |

## Lo que sigue pendiente para producción

Esto no cambió respecto de 0.5.1:

- un servidor central con autenticación real y permisos por rol;
- la integración con Mercado Pago (Checkout Pro y notificaciones);
- la migración desde CleverSoft;
- copias de seguridad restaurables.

El QR del carnet identifica al socio y la fecha, pero no está firmado. En producción tiene que llevar una firma del servidor para que no se pueda falsificar.

## Fuentes

- [miClub / CleverSoft](https://miclub.info/)
- [miClub en Google Play](https://play.google.com/store/apps/details?id=com.cleversoft.miclub)
- [Comparativa de software de gestión de socios 2026 (Hackceleration)](https://hackceleration.com/es/labs/mejor/gestion-socios-clubes)
- [Tendencias en software de gestión de clubes (SportMember)](https://www.sportmember.es/en/articles/tools-trends-and-tech-that-s-transforming-the-game-of-sports-club-management-software)
- [MiClub, TPI UTN FRLP 2026 (GitHub)](https://github.com/lucaslegor/MiClub)
