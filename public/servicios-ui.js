import { action, card, empty, escapeHtml, heading, link, list, row, status } from './ui.js';
import { catalog, categories, current, currency, formatDay, permitted, registry, shiftDay, today, waitlist } from './domain.js';
import { holder } from './records.js';
import { qrSvg } from './club.js';
import {
  GUEST_LIMIT, eventCatalog, eventTickets, familyGuests, guestToken, guestsLeft, requestTopics,
  servicesSummary, ticketToken
} from './servicios.js';

const svStamp = stamp => new Date(stamp).toLocaleString('es-AR', {timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'short', timeStyle: 'short'});
const svPerson = (state, id) => registry(state).find(person => person.id === id);
const svOption = (value, label, selected) => '<option value="'+escapeHtml(value)+'" '+(selected ? 'selected' : '')+'>'+escapeHtml(label)+'</option>';
const svField = (label, html) => '<label class="field">'+label+html+'</label>';
const svDay = day => formatDay(day).replace(/ de \d{4}$/, '');
const svPlural = (count, one, many) => count + ' ' + (count === 1 ? one : many);

/* Socio · Eventos ------------------------------------------------------------ */

export function eventsPage(state) {
  const day = today();
  const events = eventCatalog(state, day).filter(event => event.date >= day).sort((a, b) => a.date.localeCompare(b.date));
  const mine = (current(state).tickets || []).filter(ticket => !ticket.cancelled);
  const cards = events.map(event => {
    const sold = eventTickets(state, event.id).length;
    const left = Math.max(0, event.capacity - sold);
    const price = event.price ? currency(event.price)+' socios · '+currency(event.guestPrice)+' invitados' : 'Sin cargo';
    return '<section class="panel event-card"><div class="event-date"><strong>'+svDay(event.date).split(' ')[0]+'</strong><span>'+svDay(event.date).split(' ').slice(2).join(' ')+'</span></div>'+
      '<div><h2>'+escapeHtml(event.title)+'</h2><p>'+escapeHtml(event.place)+' · '+escapeHtml(event.time)+' h</p><p class="fee">'+price+'</p>'+
      '<p class="muted">'+(left ? svPlural(left, 'lugar disponible', 'lugares disponibles') : 'Entradas agotadas')+'</p>'+
      '<div class="actions">'+(left ? action('buy-tickets', event.price ? 'Comprar entradas' : 'Reservar lugar', event.id, 'primary') : status('Agotado', 'amber'))+'</div></div></section>';
  }).join('');
  const ticketCards = mine.map(ticket => {
    const event = eventCatalog(state, day).find(item => item.id === ticket.event);
    const unpaid = ticket.charge && current(state).charges.some(charge => charge.id === ticket.charge);
    return '<article class="ticket"><div>'+qrSvg(ticketToken(ticket), 'Código QR de la entrada')+'</div><div><strong>'+escapeHtml(event?.title || 'Evento')+'</strong>'+
      '<p>'+escapeHtml(ticket.name)+' · '+escapeHtml(ticket.kind)+'</p><p>'+(event ? formatDay(event.date)+' · '+escapeHtml(event.time)+' h' : '')+'</p>'+
      (ticket.used ? status('Ingresó', 'green') : unpaid ? status('Pendiente de pago', 'amber') : status('Lista para usar', 'green'))+'<small>'+escapeHtml(ticket.id)+'</small></div></article>';
  }).join('');
  return heading('Eventos del club', 'Comprá o reservá entradas para vos y tus invitados. Se cargan a tu cuenta.')+
    (cards ? '<div class="grid cards events">'+cards+'</div>' : empty('No hay eventos próximos.'))+
    '<h2 class="section-title">Mis entradas</h2>'+(ticketCards ? '<div class="tickets">'+ticketCards+'</div>' : empty('Todavía no tenés entradas. Las que compres aparecen acá con su código QR.'));
}

export function buyTicketsFields(event) {
  return '<p>'+escapeHtml(event.place)+' · '+formatDay(event.date)+' · '+escapeHtml(event.time)+' h</p>'+
    svField('Entradas para socios'+(event.price ? ' · '+currency(event.price) : ''), '<input type="number" name="members" min="0" max="6" value="1" required>')+
    svField('Entradas para invitados'+(event.guestPrice ? ' · '+currency(event.guestPrice) : ''), '<input type="number" name="guests" min="0" max="6" value="0" required>')+
    svField('Nombres de los invitados (separados por coma)', '<input name="guestNames" maxlength="200" placeholder="Ej. Invitada de ejemplo">')+
    '<p class="muted">Máximo 6 entradas por compra. El importe se suma a tu cuenta y lo pagás como cualquier cargo.</p>';
}

/* Socio · Invitados ----------------------------------------------------------- */

export function guestsPage(state) {
  const day = today();
  const left = guestsLeft(state);
  const passes = familyGuests(state).filter(pass => !pass.cancelled && pass.date >= shiftDay(day, -30)).sort((a, b) => b.date.localeCompare(a.date));
  const upcoming = passes.filter(pass => pass.date >= day && !pass.used);
  const past = passes.filter(pass => pass.date < day || pass.used);
  const form = '<form id="guest-form" class="stack-form">'+svField('Nombre y apellido del invitado', '<input name="name" required maxlength="80" placeholder="Nombre de ejemplo">')+
    svField('Día de la visita', '<input type="date" name="date" required min="'+day+'" max="'+shiftDay(day, 14)+'" value="'+day+'">')+
    '<button class="button primary" '+(left ? '' : 'disabled')+'>Generar pase</button></form>';
  const passCard = pass => '<article class="ticket"><div>'+qrSvg(guestToken(pass), 'Código QR del pase de invitado')+'</div><div><strong>'+escapeHtml(pass.name)+'</strong>'+
    '<p>Invitado de '+escapeHtml(pass.host.name)+'</p><p>'+formatDay(pass.date)+'</p>'+
    (pass.date === day ? status('Válido hoy', 'green') : status('Programado', ''))+
    '<div class="actions">'+action('guest-cancel', 'Cancelar pase', pass.host.id+'/'+pass.id, 'quiet')+'</div></div></article>';
  return heading('Pases de invitado', 'Generá un pase con QR para que tu invitado entre al club. Lo valida el personal en el ingreso.')+
    '<div class="grid split"><div>'+card('Nuevo pase', '<p>Te quedan <strong>'+svPlural(left, 'pase', 'pases')+'</strong> este mes para tu grupo familiar (límite de ejemplo: '+GUEST_LIMIT+').</p>'+form)+'</div>'+
    '<div>'+(upcoming.length ? '<div class="tickets">'+upcoming.map(passCard).join('')+'</div>' : card('Próximas visitas', empty('No hay pases programados.')))+
    (past.length ? card('Visitas recientes', list(past.map(pass => row(escapeHtml(pass.name), formatDay(pass.date)+' · Invitado de '+escapeHtml(pass.host.name),
      pass.used ? status('Ingresó', 'green') : status('No vino'))).join(''))) : '')+'</div></div>';
}

/* Socio · Consultas ------------------------------------------------------------ */

const requestBadge = {abierta: ['Abierta', 'amber'], respondida: ['Respondida', ''], resuelta: ['Resuelta', 'green']};

function requestThread(state, request, staffView = false) {
  const [label, tone] = requestBadge[request.status];
  const author = svPerson(state, request.member);
  return '<article class="panel request" data-status="'+request.status+'"><header><div><strong>'+escapeHtml(request.topic)+'</strong><small>'+
    (staffView ? escapeHtml(author?.name || '')+' · '+escapeHtml(author?.number || '')+' · ' : '')+svStamp(request.at)+'</small></div>'+status(label, tone)+'</header>'+
    '<p>'+escapeHtml(request.text)+'</p>'+request.replies.map(reply => '<div class="reply '+(reply.staff ? 'staff' : '')+'"><small>'+escapeHtml(reply.by)+' · '+svStamp(reply.at)+'</small><p>'+escapeHtml(reply.text)+'</p></div>').join('')+
    (request.status !== 'resuelta' ? '<div class="actions">'+(staffView ? action('request-reply', 'Responder', request.id, 'primary') : action('request-followup', 'Agregar un mensaje', request.id))+'</div>' : '')+'</article>';
}

export function requestsPage(state) {
  const mine = (state.requests || []).filter(item => item.member === state.memberId);
  return heading('Consultas y reclamos', 'Escribile al club. Te avisamos en Notificaciones cuando haya respuesta.')+
    '<div class="grid split"><div>'+card('Nueva consulta', '<form id="request-form" class="stack-form">'+svField('Tema', '<select name="topic">'+requestTopics.map(topic => svOption(topic, topic)).join('')+'</select>')+
      svField('Tu mensaje', '<textarea name="text" required minlength="10" maxlength="600" rows="5" placeholder="Contanos qué necesitás"></textarea>')+
      '<button class="button primary">Enviar consulta</button></form>')+'</div>'+
    '<div class="stack">'+(mine.length ? mine.map(item => requestThread(state, item)).join('') : card('Mis consultas', empty('Todavía no hiciste consultas.')))+'</div></div>';
}

/* Socio · Asociarse ------------------------------------------------------------ */

export function applicationPage(state) {
  const head = svPerson(state, holder(state));
  return heading('Hacete socio', 'Solicitud de alta online para un familiar o una persona conocida. Secretaría la revisa y te avisa.')+
    '<div class="narrow">'+card('Datos de la solicitud', '<form id="application-form" class="stack-form">'+
      svField('Nombre y apellido', '<input name="name" required maxlength="80" placeholder="Nombre de ejemplo">')+
      svField('Categoría', '<select name="plan">'+Object.entries(categories).map(([plan, fee]) => svOption(plan, plan+' · '+currency(fee)+' por mes')).join('')+'</select>')+
      svField('Correo de contacto', '<input type="email" name="email" required maxlength="190" placeholder="nombre@example.test">')+
      svField('Teléfono (opcional)', '<input name="phone" maxlength="24" placeholder="11 0000-0000">')+
      svField('Actividad de interés (opcional)', '<select name="activity"><option value="">Ninguna por ahora</option>'+catalog(state).map(item => svOption(item.id, item.title)).join('')+'</select>')+
      '<label class="option"><input type="checkbox" name="family"> Sumar al grupo familiar de '+escapeHtml(head?.name || 'la cuenta actual')+'</label>'+
      svField('Comentario (opcional)', '<textarea name="note" maxlength="300" rows="3"></textarea>')+
      '<p class="muted">Usá solo datos de ejemplo: es una demostración.</p><button class="button primary">Enviar solicitud</button></form>')+'</div>';
}

/* Actividades · lista de espera del socio ------------------------------------ */

export function waitlistControls(state, item) {
  const entries = waitlist(state, item.id);
  const index = entries.findIndex(entry => entry.member === state.memberId);
  if (index >= 0) {
    const entry = entries[index];
    if (entry.offered) return status('¡Se liberó un lugar!', 'green')+action('waitlist-accept', 'Confirmar vacante', item.id, 'primary')+action('waitlist-leave', 'Liberar', item.id, 'quiet');
    return status('Lista de espera · puesto '+(index + 1), 'amber')+action('waitlist-leave', 'Salir de la lista', item.id, 'quiet');
  }
  return status(item.paused ? 'Inscripción pausada' : 'Sin vacantes', 'amber')+(item.paused ? '' : action('waitlist-join', 'Anotarme en lista de espera', item.id));
}

/* Administración · Solicitudes ------------------------------------------------ */

export function applicationsAdminPage(state, role) {
  const items = state.applications || [];
  const pending = items.filter(item => item.status === 'pendiente');
  const done = items.filter(item => item.status !== 'pendiente').slice(0, 15);
  const allowed = permitted(role, 'applications');
  const card_ = item => {
    const activity = catalog(state).find(entry => entry.id === item.activity);
    const family = item.family && svPerson(state, item.family);
    return card(escapeHtml(item.name), '<p>'+escapeHtml(item.plan)+' · '+currency(categories[item.plan])+' por mes · '+svStamp(item.at)+'</p>'+
      '<p>'+escapeHtml(item.email)+(item.phone ? ' · '+escapeHtml(item.phone) : '')+'</p>'+
      (activity ? '<p>Interés: '+escapeHtml(activity.title)+'</p>' : '')+(family ? '<p>Grupo familiar de '+escapeHtml(family.name)+'</p>' : '')+
      (item.note ? '<p class="muted">“'+escapeHtml(item.note)+'”</p>' : '')+
      '<div class="actions">'+action('application-approve', 'Aprobar alta', item.id, 'primary')+action('application-reject', 'Rechazar', item.id, 'quiet')+'</div>');
  };
  return heading('Solicitudes de alta', 'Altas online enviadas desde el portal. Al aprobar se crea la ficha y el socio recibe su número.')+
    (allowed ? '' : '<p class="notice-bar">Tu perfil puede consultar, pero no aprobar solicitudes.</p>')+
    (pending.length ? '<div class="grid cards">'+pending.map(card_).join('')+'</div>' : card('Pendientes', empty('No hay solicitudes pendientes.')))+
    (done.length ? card('Resueltas', list(done.map(item => row(escapeHtml(item.name), (item.status === 'aprobada' ? 'Alta como '+escapeHtml(item.number) : 'Motivo: '+escapeHtml(item.reason))+' · '+escapeHtml(item.by || ''),
      status(item.status === 'aprobada' ? 'Aprobada' : 'Rechazada', item.status === 'aprobada' ? 'green' : 'red'))).join(''))) : '');
}

/* Administración · Consultas -------------------------------------------------- */

export function requestsAdminPage(state, role, filter = '') {
  const items = (state.requests || []).filter(item => !filter || item.status === filter);
  const counts = Object.fromEntries(Object.keys(requestBadge).map(key => [key, (state.requests || []).filter(item => item.status === key).length]));
  const tabs = '<nav class="chips" aria-label="Filtrar consultas">'+[['', 'Todas'], ['abierta', 'Abiertas'], ['respondida', 'Respondidas'], ['resuelta', 'Resueltas']]
    .map(([key, label]) => '<a href="#admin/consultas'+(key ? '/'+key : '')+'" '+(key === filter ? 'aria-current="page"' : '')+'>'+label+(key ? ' · '+counts[key] : '')+'</a>').join('')+'</nav>';
  return heading('Consultas de socios', 'Bandeja única de consultas y reclamos. La respuesta llega a la bandeja del socio.')+tabs+
    (permitted(role, 'requests') ? '' : '<p class="notice-bar">Tu perfil puede leer, pero no responder.</p>')+
    (items.length ? '<div class="stack">'+items.map(item => requestThread(state, item, true)).join('')+'</div>' : empty('No hay consultas en esta bandeja.'));
}

/* Administración · Eventos ---------------------------------------------------- */

export function eventsAdminPage(state, role) {
  const day = today();
  const events = eventCatalog(state, day).slice().sort((a, b) => a.date.localeCompare(b.date));
  const allowed = permitted(role, 'events');
  return heading('Eventos y entradas', 'Cupos, venta y control de ingreso con QR.')+
    '<div class="section-actions">'+action('edit-event', 'Crear evento', '', 'primary')+action('report', 'Exportar entradas CSV', 'entradas')+'</div>'+
    '<div class="grid cards">'+events.map(event => {
      const tickets = eventTickets(state, event.id);
      const inside = tickets.filter(ticket => ticket.used).length;
      const guests = tickets.filter(ticket => ticket.kind === 'Invitado').length;
      const pct = Math.min(100, Math.round(tickets.length * 100 / event.capacity));
      return card(escapeHtml(event.title), status(event.date < day ? 'Finalizado' : event.date === day ? 'Hoy' : 'Próximo', event.date === day ? 'green' : '')+
        '<p>'+formatDay(event.date)+' · '+escapeHtml(event.time)+' h · '+escapeHtml(event.place)+'</p>'+
        '<div class="plan-bar"><span>Vendidas</span><progress max="'+event.capacity+'" value="'+tickets.length+'"></progress><strong>'+tickets.length+'/'+event.capacity+'</strong></div>'+
        '<p>'+pct+'% del cupo · '+svPlural(guests, 'invitado', 'invitados')+' · '+inside+' ingresaron</p>'+
        '<p>'+(event.price ? currency(event.price)+' socios · '+currency(event.guestPrice)+' invitados' : 'Sin cargo')+'</p>'+
        (tickets.length ? '<details class="table-view"><summary>Ver listado</summary><table><thead><tr><th>Nombre</th><th>Tipo</th><th>Socio</th><th>Ingreso</th></tr></thead><tbody>'+
          tickets.map(ticket => '<tr><td>'+escapeHtml(ticket.name)+'</td><td>'+escapeHtml(ticket.kind)+'</td><td>'+escapeHtml(ticket.buyer.number)+'</td><td>'+(ticket.used ? 'Sí' : '—')+'</td></tr>').join('')+'</tbody></table></details>' : '')+
        '<div class="actions">'+(allowed ? action('edit-event', 'Editar', event.id) : '')+'</div>');
    }).join('')+'</div>';
}

export function eventFields(event) {
  const value = key => escapeHtml(event?.[key] ?? '');
  return svField('Nombre del evento', '<input name="title" required maxlength="70" value="'+value('title')+'">')+
    svField('Lugar', '<input name="place" required maxlength="60" value="'+value('place')+'">')+
    svField('Fecha', '<input type="date" name="date" required value="'+value('date')+'" '+(event ? '' : 'min="'+today()+'"')+'>')+
    svField('Hora', '<input type="time" name="time" required value="'+(event?.time || '20:00')+'">')+
    svField('Precio para socios', '<input type="number" name="price" min="0" max="99999999" required value="'+(event?.price ?? 0)+'">')+
    svField('Precio para invitados', '<input type="number" name="guestPrice" min="0" max="99999999" required value="'+(event?.guestPrice ?? 0)+'">')+
    svField('Cupo total', '<input type="number" name="capacity" min="1" max="20000" required value="'+(event?.capacity ?? 100)+'">');
}

/* Administración · Reportes --------------------------------------------------- */

export const reportList = [
  ['padron', 'Padrón completo', 'Número, categoría, estado, titular, apto médico, saldo y actividades.'],
  ['morosos', 'Morosos con antigüedad', 'Deuda vencida, vencimiento más antiguo, días de atraso y correo.'],
  ['accesos', 'Control de ingreso', 'Últimas 300 lecturas de carnets, pases y entradas.'],
  ['entradas', 'Entradas de eventos', 'Listado por evento con tipo e ingreso.'],
  ['solicitudes', 'Solicitudes de alta', 'Pendientes, aprobadas y rechazadas con motivo.']
];

export function reportsPage(state, role) {
  const allowed = permitted(role, 'reports');
  return heading('Reportes', 'Descargas en CSV listas para abrir con Excel o Google Sheets.')+
    (allowed ? '' : '<p class="notice-bar">Tu perfil no puede exportar reportes.</p>')+
    '<div class="grid cards">'+reportList.map(([key, title, detail]) => card(title, '<p>'+detail+'</p><div class="actions">'+action('report', 'Descargar CSV', key, 'primary')+'</div>')).join('')+
    card('Saldos de socios', '<p>Saldo y vencido por socio (el reporte de siempre).</p><div class="actions">'+action('balances', 'Descargar CSV', '', 'primary')+'</div>')+'</div>';
}

/* Comisión · servicios al socio ---------------------------------------------- */

export function servicesBoard(state) {
  const data = servicesSummary(state);
  const figure = (label, value, route, note = '') => '<a class="mini-figure" href="#'+route+'"><small>'+label+'</small><strong>'+value+'</strong>'+(note ? '<small>'+note+'</small>' : '')+'</a>';
  return card('Servicios al socio', '<div class="mini-figures">'+
    figure('Solicitudes de alta', data.pendingApplications, 'admin/solicitudes', 'pendientes de revisar')+
    figure('Consultas abiertas', data.requests.open, 'admin/consultas/abierta', data.requests.responseHours === null ? 'sin respuestas todavía' : 'respuesta promedio '+data.requests.responseHours+' h')+
    figure('Débito automático', data.debit, 'tesoreria/debitos', 'socios adheridos')+
    figure('Entradas vendidas', data.sold, 'admin/eventos', svPlural(data.upcoming, 'evento próximo', 'eventos próximos'))+
    figure('En listas de espera', data.waiting, 'admin/actividades', 'esperando vacante')+
    figure('Invitados del mes', data.guests, 'admin/ingreso', 'pases emitidos')+'</div>');
}
