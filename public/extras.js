import { action, box, card, empty, escapeHtml, external, heading, icon, link, list, row, status } from './ui.js';
import { current, currency, formatDay, isSlotOccupied, makeSlots, registry, today, permitted } from './domain.js';
import { family } from './records.js';
import {
  accessReasons, agingBuckets, audience, benefits, bookingBlocked, bulletinReads, collectionRate, memberToken,
  monthlyCollections, qrSvg, reminderDraft, segments, standing
} from './club.js';
import { findCourtBlock } from './operacion.js';

const weekday = new Intl.DateTimeFormat('es-AR', {timeZone:'UTC', weekday:'short'});
const dayNumber = new Intl.DateTimeFormat('es-AR', {timeZone:'UTC', day:'numeric', month:'short'});
const clockTime = stamp => new Date(stamp).toLocaleString('es-AR', {timeZone:'America/Argentina/Buenos_Aires', dateStyle:'short', timeStyle:'short'});
const initialsOf = name => name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
const toneClass = {ok:'green', warn:'amber', late:'red'};
const crestSource = () => globalThis.document?.querySelector('.brand img')?.getAttribute('src') || './assets/escudo-ccba.png';

function portrait(account, person, size = '') {
  return account.photo
    ? '<img class="portrait '+size+'" src="'+escapeHtml(account.photo)+'" alt="">'
    : '<span class="portrait initials '+size+'" aria-hidden="true">'+escapeHtml(initialsOf(person.name))+'</span>';
}

/* Carnet digital ------------------------------------------------------------ */

export function carnetPage(state) {
  const person = registry(state).find(item => item.id === state.memberId);
  const account = current(state);
  const reading = standing(state, person);
  const day = today();
  const relatives = family(state).filter(item => item.id !== person.id);
  const credential = '<article class="credential" aria-label="Carnet digital de '+escapeHtml(person.name)+'">'+
    '<header><img src="'+escapeHtml(crestSource())+'" alt="" width="34" height="45"><div><strong>Club Ciudad</strong><small>de Buenos Aires</small></div><span class="credential-kind">Socio</span></header>'+
    '<div class="credential-body">'+portrait(account, person)+'<div><h2>'+escapeHtml(person.name)+'</h2><p>'+escapeHtml(person.number)+' · '+escapeHtml(person.plan)+'</p>'+
    '<span class="credential-state '+reading.tone+'">'+escapeHtml(reading.label)+'</span></div></div>'+
    '<div class="credential-code">'+qrSvg(memberToken(person, day))+'<p>Código del día · '+formatDay(day)+'</p></div>'+
    '<footer>Mostralo en el ingreso, en la caja o en los comercios adheridos.</footer></article>';
  const reasons = accessReasons(state, person, day);
  const help = card('Estado para ingresar', reasons.length
    ? '<p>Antes de tu próximo ingreso conviene resolver:</p>'+list(reasons.map(text => row(escapeHtml(text), '', '', 'avisos')).join(''))+
      '<div class="actions">'+link('cuenta', 'Ver mi cuenta', 'primary')+'</div>'
    : '<p>Todo en orden. El personal verá tu carnet en verde.</p>'+status('Habilitado', 'green'));
  const others = relatives.length ? card('Carnets de mi familia', list(relatives.map(item => {
    const other = standing(state, item);
    return row(escapeHtml(item.name), escapeHtml(item.number)+' · '+escapeHtml(item.plan)+' '+status(other.label, toneClass[other.tone]), action('switch-member', 'Ver carnet', item.id), 'carnet');
  }).join(''))) : '';
  return heading('Mi carnet digital', 'Credencial del integrante seleccionado. El código cambia cada día.', action('print', 'Imprimir carnet'))+
    '<div class="grid split carnet-layout"><div>'+credential+'</div><div class="stack">'+help+others+
    card('Beneficios para socios', '<p>Descuentos y servicios con tu carnet vigente.</p>'+link('beneficios', 'Ver beneficios'))+'</div></div>';
}

/* Beneficios --------------------------------------------------------------- */

export function benefitsPage(state) {
  const person = registry(state).find(item => item.id === state.memberId);
  const reading = standing(state, person);
  const areas = [...new Set(benefits.map(item => item.area))];
  return heading('Beneficios', 'Catálogo de ejemplo para mostrar cómo se verían los convenios del club.', link('carnet', 'Mostrar mi carnet', 'primary'))+
    (reading.allowed ? '' : '<p class="notice-bar">'+icon('avisos')+'<span>Algunos beneficios piden la cuota al día. Tu estado actual: <strong>'+escapeHtml(reading.label)+'</strong>.</span></p>')+
    areas.map(area => '<h2 class="section-title">'+escapeHtml(area)+'</h2><div class="grid cards benefit-grid">'+
      benefits.filter(item => item.area === area).map(item => '<section class="panel benefit">'+box('beneficios')+'<div><h3>'+escapeHtml(item.title)+'</h3><p>'+escapeHtml(item.detail)+'</p>'+status(item.tag)+'</div></section>').join('')+
      '</div>').join('');
}

/* Turnos ------------------------------------------------------------------- */

export function courtsPage(state, sport, chosen) {
  const account = current(state);
  const day = today();
  const slots = makeSlots(day);
  const dates = [...new Set(slots.map(slot => slot.date))];
  const date = dates.includes(chosen) ? chosen : dates[0];
  const sports = [...new Set(slots.map(slot => slot.sport))];
  const visible = slots.filter(slot => slot.date === date && (!sport || slot.sport === sport));
  const places = [...new Set(visible.map(slot => slot.facility))];
  const blocked = bookingBlocked(account, day);
  const mine = new Set(account.reservations.map(item => item.id));
  const chips = '<nav class="day-chips" aria-label="Elegí el día">'+dates.map(item => {
    const free = slots.filter(slot => slot.date === item && (!sport || slot.sport === sport) && !isSlotOccupied(state, slot.id) && !findCourtBlock(state, slot)).length;
    return '<a href="#turnos/'+item+'" '+(item === date ? 'aria-current="date"' : '')+'><small>'+weekday.format(new Date(item+'T12:00:00Z'))+'</small><strong>'+
      dayNumber.format(new Date(item+'T12:00:00Z'))+'</strong><span>'+free+' libres</span></a>';
  }).join('')+'</nav>';
  const filter = '<label class="field inline-field">Deporte<select id="facility"><option value="">Todos</option>'+sports.map(item => '<option '+(item === sport ? 'selected' : '')+'>'+item+'</option>').join('')+'</select></label>';
  const grid = places.map(place => {
    const times = visible.filter(slot => slot.facility === place).sort((a, b) => a.time.localeCompare(b.time));
    return '<div class="court"><div class="court-name">'+box('turnos')+'<div><strong>'+escapeHtml(place)+'</strong><small>'+escapeHtml(times[0].sport)+' · 60 minutos</small></div></div><div class="slots">'+
      times.map(slot => {
        if (mine.has(slot.id)) return '<span class="slot mine">'+slot.time+'<small>Tu turno</small></span>';
        const courtBlock = findCourtBlock(state, slot);
        if (courtBlock) return '<span class="slot taken" title="'+escapeHtml(courtBlock.reason)+'">'+slot.time+'<small>Bloqueado</small></span>';
        if (isSlotOccupied(state, slot.id)) {
          const waiting = (state.courtWaitlist || []).some(entry => entry.slotId === slot.id && entry.member === state.memberId && entry.status === 'waiting');
          return waiting
            ? '<button type="button" class="slot taken" data-action="leave-court-wait" data-value="'+escapeHtml(slot.id)+'">'+slot.time+'<small>En espera</small></button>'
            : '<button type="button" class="slot taken" data-action="join-court-wait" data-value="'+escapeHtml(slot.id)+'">'+slot.time+'<small>Ocupado · Esperar</small></button>';
        }
        return '<button type="button" class="slot" data-action="book" data-value="'+escapeHtml(slot.id)+'" '+(blocked ? 'disabled' : '')+'>'+slot.time+'<small>Libre</small></button>';
      }).join('')+'</div></div>';
  }).join('');
  const reservations = account.reservations.filter(item => item.date >= day).sort((a, b) => (a.date+a.time).localeCompare(b.date+b.time));
  return heading('Turnos e invitados', 'Elegí día, deporte y horario. Podés sumar un invitado por reserva.', external('turnos'))+
    (blocked ? '<p class="notice-bar red">'+icon('avisos')+'<span>Tenés cargos vencidos. Para reservar, regularizá tu cuenta. '+link('cuenta', 'Ir a mi cuenta', 'quiet')+'</span></p>' : '')+
    chips+'<div class="grid split"><section class="panel"><div class="panel-head"><h2>'+formatDay(date)+'</h2>'+filter+'</div>'+
    (grid || empty('No hay horarios para ese filtro.'))+'<p class="legend-row"><span class="slot-key"></span> Libre <span class="slot-key taken"></span> Ocupado <span class="slot-key mine"></span> Tu turno</p></section>'+
    card('Mis reservas', reservations.length ? list(reservations.map(item => '<div class="reservation">'+row(escapeHtml(item.facility), formatDay(item.date)+' · '+item.time+' a '+item.end+(item.guest ? ' · Invitado: '+escapeHtml(item.guest) : ''), '', 'turnos')+
      '<div class="actions">'+action('calendar', 'Agregar al calendario', item.id)+(item.date > day ? action('cancel', 'Cancelar turno', item.id, 'quiet') : '')+'</div></div>').join('')) : empty('Todavía no tenés reservas para los próximos días.'))+'</div>';
}

/* Comunicados -------------------------------------------------------------- */

export function bulletinsPage(state, role, draft = {}) {
  const options = segments(state);
  const segment = draft.segment || 'todos';
  const count = audience(state, segment).length;
  const reminder = reminderDraft(state);
  const allowed = permitted(role, 'notice');
  const form = '<form id="bulletin-form" class="bulletin-form">'+
    '<label class="field">Destinatarios<select name="segment" id="bulletin-segment">'+options.map(([key, label]) => '<option value="'+escapeHtml(key)+'" '+(key === segment ? 'selected' : '')+'>'+escapeHtml(label)+'</option>').join('')+'</select></label>'+
    '<p class="audience" id="bulletin-count" aria-live="polite">'+count+(count === 1 ? ' socio recibirá' : ' socios recibirán')+' este comunicado.</p>'+
    '<label class="field">Título<input name="title" maxlength="80" required value="'+escapeHtml(draft.title || '')+'" placeholder="Ej. Cambio de horario de pileta"></label>'+
    '<label class="field">Mensaje<textarea name="body" rows="5" maxlength="600" required placeholder="Escribí el aviso con lenguaje claro y cercano.">'+escapeHtml(draft.body || '')+'</textarea></label>'+
    '<input type="hidden" name="kind" value="'+escapeHtml(draft.kind || 'club')+'">'+
    '<div class="actions"><button class="button primary" '+(allowed ? '' : 'disabled title="Perfil sin permiso"')+'>Enviar comunicado</button>'+
    action('reminder-draft', 'Preparar recordatorio de deuda · '+reminder.count)+'</div></form>';
  const sent = (state.bulletins || []).map(item => {
    const reads = bulletinReads(state, item);
    return row(escapeHtml(item.title), escapeHtml(item.label)+' · '+clockTime(item.at)+' · '+escapeHtml(item.actor || ''),
      '<div class="actions">'+status(item.recipients.length+' enviados')+status(reads+' leídos', reads ? 'green' : '')+'</div>', 'avisos');
  }).join('');
  return heading('Comunicados', 'Avisos segmentados que llegan a la bandeja de cada socio.')+
    '<div class="grid split">'+card('Nuevo comunicado', form)+card('Enviados', sent ? list(sent) : empty('Todavía no se enviaron comunicados.'))+'</div>';
}

/* Control de ingreso ------------------------------------------------------- */

export function accessPage(state, role) {
  const log = state.accessLog || [];
  const last = log[0];
  const person = last && registry(state).find(item => item.id === last.member);
  let result = '<div class="gate-result idle">'+icon('carnet')+'<p>Escaneá el carnet o escribí el número de socio.</p></div>';
  if (last?.kind) {
    result = '<div class="gate-result '+(last.tone || 'warn')+'" role="status"><span class="portrait initials large" aria-hidden="true">'+icon(last.kind === 'invitado' ? 'invitados' : 'eventos')+'</span>'+
      '<div><span class="gate-verdict">'+escapeHtml(last.result)+'</span><h2>'+escapeHtml(last.name)+'</h2><p>'+escapeHtml(last.title || '')+' · '+clockTime(last.at)+'</p>'+
      ((last.reasons || []).length ? '<ul>'+last.reasons.map(text => '<li>'+escapeHtml(text)+'</li>').join('')+'</ul>' : '<p>Sin observaciones.</p>')+'</div></div>';
  } else if (person) {
    const reading = standing(state, person);
    const reasons = accessReasons(state, person);
    result = '<div class="gate-result '+reading.tone+'" role="status">'+portrait(current(state, person.id), person, 'large')+
      '<div><span class="gate-verdict">'+(reading.allowed ? 'Habilitado' : reading.tone === 'late' ? 'No habilitado' : 'Habilitado con observaciones')+'</span>'+
      '<h2>'+escapeHtml(person.name)+'</h2><p>'+escapeHtml(person.number)+' · '+escapeHtml(person.plan)+' · '+clockTime(last.at)+'</p>'+
      (reasons.length ? '<ul>'+reasons.map(text => '<li>'+escapeHtml(text)+'</li>').join('')+'</ul>' : '<p>Sin observaciones.</p>')+'</div></div>';
  }
  const allowed = permitted(role, 'gate');
  const today_ = today();
  const todayLog = log.filter(item => item.day === today_);
  const history = log.slice(0, 12).map(item => row(escapeHtml(item.name), (item.kind ? (item.kind === 'invitado' ? 'Invitado · ' : 'Entrada · ') : '')+escapeHtml(item.number)+' · '+clockTime(item.at),
    status(item.result, item.allowed ? 'green' : 'amber'), item.kind === 'invitado' ? 'invitados' : item.kind ? 'eventos' : 'carnet')).join('');
  return heading('Control de ingreso', 'Compatible con lectores QR USB: el lector escribe el código y confirma solo.')+
    '<div class="grid split"><section class="panel"><form id="access-form" class="search access-search">'+icon('carnet')+
    '<input name="code" aria-label="Código del carnet o número de socio" placeholder="Carnet, pase de invitado, entrada o número (ej. DEMO-1042)" autocomplete="off" required maxlength="60" '+(allowed ? 'autofocus' : 'disabled')+'>'+
    '<button class="button primary" '+(allowed ? '' : 'disabled')+'>Verificar</button></form>'+result+'</section>'+
    '<div class="stack"><div class="figures access-stats">'+
    '<div><small>Ingresos hoy</small><strong>'+todayLog.length+'</strong></div>'+
    '<div><small>Con observaciones</small><strong>'+todayLog.filter(item => !item.allowed).length+'</strong></div>'+
    '<div><small>Invitados y entradas hoy</small><strong>'+todayLog.filter(item => item.kind).length+'</strong></div></div>'+
    card('Últimas lecturas', history ? list(history) : empty('Las lecturas quedarán registradas acá.'))+'</div></div>';
}

/* Gráficos para Comisión --------------------------------------------------- */

const compact = value => value >= 1e6 ? '$ '+(value/1e6).toLocaleString('es-AR', {maximumFractionDigits:1})+' M' : value >= 1e3 ? '$ '+Math.round(value/1e3).toLocaleString('es-AR')+' mil' : currency(value);
const monthName = new Intl.DateTimeFormat('es-AR', {timeZone:'UTC', month:'short'});

function columnChart(points, label) {
  const width = 560, height = 220, top = 26, bottom = 30, left = 8, gap = 18;
  const max = Math.max(...points.map(item => item.value), 1);
  const band = (width - left * 2) / points.length;
  const bar = Math.min(54, band - gap);
  const scale = value => (height - top - bottom) * value / max;
  const marks = points.map((item, index) => {
    const h = Math.max(item.value ? 3 : 0, scale(item.value));
    const x = left + index * band + (band - bar) / 2;
    const y = height - bottom - h;
    const r = Math.min(4, h / 2);
    const shape = h ? '<path class="mark'+(item.current ? ' current' : '')+'" d="M'+x+' '+(height - bottom)+'V'+(y + r)+'q0 -'+r+' '+r+' -'+r+'H'+(x + bar - r)+'q'+r+' 0 '+r+' '+r+'V'+(height - bottom)+'z"/>' : '';
    return '<g class="hit" tabindex="0"><title>'+escapeHtml(item.label+' · '+currency(item.value))+'</title><rect x="'+(left + index * band)+'" y="'+top+'" width="'+band+'" height="'+(height - top - bottom)+'" fill="transparent"/>'+shape+
      '<text class="value" x="'+(x + bar / 2)+'" y="'+(y - 7)+'">'+escapeHtml(compact(item.value))+'</text>'+
      '<text class="tick" x="'+(x + bar / 2)+'" y="'+(height - 10)+'">'+escapeHtml(item.short)+'</text></g>';
  }).join('');
  return '<svg class="chart" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+escapeHtml(label)+'"><line class="baseline" x1="0" x2="'+width+'" y1="'+(height - bottom)+'" y2="'+(height - bottom)+'"/>'+marks+'</svg>';
}

function barList(items) {
  const max = Math.max(...items.map(item => item.amount), 1);
  return '<div class="hbars">'+items.map(item => '<div class="hbar" title="'+escapeHtml(item.label+' · '+currency(item.amount)+' · '+item.count+' socios')+'"><span>'+escapeHtml(item.label)+'<small>'+item.count+(item.count === 1 ? ' socio' : ' socios')+'</small></span>'+
    '<div class="track"><i class="fill-'+Math.round(item.amount * 20 / max)+'"></i></div><strong>'+currency(item.amount)+'</strong></div>').join('')+'</div>';
}

function dataTable(head, rows) {
  return '<details class="table-view"><summary>Ver como tabla</summary><table><thead><tr>'+head.map(item => '<th>'+item+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(cells => '<tr>'+cells.map(item => '<td>'+escapeHtml(item)+'</td>').join('')+'</tr>').join('')+'</tbody></table></details>';
}

export function boardCharts(state) {
  const month = today().slice(0, 7);
  const months = monthlyCollections(state, 6);
  const points = months.map(item => ({value:item.amount, current:item.period === month, short:monthName.format(new Date(item.period+'-15T12:00:00Z')).replace('.', ''), label:item.period}));
  const aging = agingBuckets(state);
  const overdue = aging.reduce((sum, item) => sum + item.amount, 0);
  const rate = collectionRate(state);
  const previous = months.at(-2)?.amount || 0;
  const average = Math.round(months.slice(0, -1).reduce((sum, item) => sum + item.amount, 0) / Math.max(1, months.length - 1));
  return '<div class="grid split board-charts">'+
    card('Recaudación de los últimos 6 meses', '<p class="chart-note">Mes en curso resaltado · Promedio anterior '+currency(average)+'</p>'+columnChart(points, 'Recaudación mensual')+
      dataTable(['Período', 'Recaudado'], months.map(item => [item.period, currency(item.amount)])))+
    card('Deuda vencida por antigüedad', '<p class="chart-note">Total vencido '+currency(overdue)+(rate === null ? '' : ' · Cobrabilidad del mes '+rate+'%')+'</p>'+barList(aging)+
      dataTable(['Antigüedad', 'Importe', 'Socios'], aging.map(item => [item.label, currency(item.amount), String(item.count)]))+
      '<div class="actions">'+link('admin/comunicados', 'Enviar recordatorio a deudores')+'</div>')+
    '</div>'+(previous ? '' : '<p class="chart-note">Para ver la evolución completa, cargá el padrón de ejemplo desde Administración.</p>');
}

export function seedCallout(state, role) {
  if (!permitted(role, 'seed-roster')) return '';
  if (state.sampleRoster && (!state.sampleServices || !state.sampleAdmin)) {
    return '<section class="panel seed-callout"><div><h2>Sumar ejemplos de servicios y gestión</h2><p>Una actividad con lista de espera, solicitudes de alta, consultas, entradas vendidas, egresos de seis meses y gestiones de cobranza.</p></div>'+
      action('seed-services', 'Cargar ejemplos', '', 'primary')+'</section>';
  }
  if (state.sampleRoster) return '';
  return '<section class="panel seed-callout"><div><h2>Probar con un padrón realista</h2><p>Carga 36 socios ficticios en 18 familias, con 6 meses de pagos, morosos, aptos vencidos e inscripciones. Sirve para mostrar el sistema a la Comisión.</p></div>'+
    action('seed-roster', 'Cargar padrón de ejemplo', '', 'primary')+'</section>';
}

