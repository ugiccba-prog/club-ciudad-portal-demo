import { openLedger, pendingCount, previewDues } from './treasury.js';
import { legacyBase, news, notices, official } from './data.js';
import { categories, seatsLeft, waitlist, registry, counterTotals, memberOverview, catalog, roster, activityPaymentStatus, chargesInPayment, current, currency, formatDay, isSlotOccupied, makeSlots, matches, paymentOrders, permitted, today, total } from './domain.js';
import { family, fitness, holder } from './records.js';
import { accessPage, benefitsPage, boardCharts, bulletinsPage, carnetPage, courtsPage, seedCallout } from './extras.js';
import { applicationPage, applicationsAdminPage, eventsAdminPage, eventsPage, guestsPage, reportsPage, requestsAdminPage, requestsPage, servicesBoard, waitlistControls } from './servicios-ui.js';
import { adjustmentsPage, adminTasks, collectionsPage, debitsPage, expensesPage, freeDebtPage, importPage, resultPage } from './administracion-ui.js';
import { medicalCertCard, operacionAdminPage } from './operacion-ui.js';

const paths = {
  inicio:'<path d="m3 10 9-7 9 7v10H3zM9 20v-6h6v6"/>',
  cuenta:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h3"/>',
  actividades:'<path d="M3 9v6m4-9v12m10-12v12m4-9v6M7 12h10"/>',
  turnos:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h3m3 0h3"/>',
  noticias:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8m-8 4h8m-8 4h5"/>',
  perfil:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  avisos:'<path d="M18 8a6 6 0 1 0-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9m-8 12a2 2 0 0 0 4 0"/>',
  buscar:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  debito:'<path d="M5 9a7 7 0 0 1 13-2l2 3M20 5v5h-5m4 5a7 7 0 0 1-13 2l-2-3m0 5v-5h5"/>',
  comprobantes:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6m-6 4h6"/>',
  carnet:'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="11" r="2"/><path d="M6 16a3 3 0 0 1 6 0m3-6h3m-3 3h3"/>',
  beneficios:'<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-4-6-3-5 0m5 0c2-4 6-3 5 0"/>',
  comunicados:'<path d="M4 10v4h3l6 4V6l-6 4zM17 9a4 4 0 0 1 0 6"/>',
  ingreso:'<path d="M14 4h5v16h-5M10 8l4 4-4 4m4-4H4"/>',
  eventos:'<path d="M4 8a2 2 0 0 0 0 4v6h16v-6a2 2 0 0 0 0-4V5H4zM14 5v13"/>',
  invitados:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M17 8v6m-3-3h6"/>',
  consultas:'<path d="M4 5h16v11H9l-5 4zM8 9h8m-8 3h5"/>',
  asociarse:'<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.3 6.8 19l1-5.8L3.5 9.2l5.9-.9z"/>',
  reportes:'<path d="M5 20V10m5 10V4m5 16v-7m5 7V8M3 20h18"/>',
  cobranza:'<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.4c-.6-.8-1.6-1.2-2.6-1.2-1.5 0-2.6.8-2.6 1.9 0 2.6 5.4 1.3 5.4 3.9 0 1.1-1.2 1.9-2.8 1.9-1.1 0-2.2-.5-2.8-1.3M12 6.6v1.6m0 7.6v1.6"/>',
  ajustes:'<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  egresos:'<path d="M12 20V8m-5 5 5-5 5 5M5 4h14"/>',
  resultado:'<path d="M12 4v16m-5 0h10M5 7h14M6 7l-3 7a3 3 0 0 0 6 0zm12 0-3 7a3 3 0 0 0 6 0z"/>',
  importar:'<path d="M12 4v11m-4-4 4 4 4-4M4 15v5h16v-5"/>',
  solicitudes:'<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7m-7 4h5"/>'
};
export const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[name] + '</svg>';
export const escapeHtml = input => String(input ?? '').replace(/[&<>"']/g, letter => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[letter]);
const nav = [['inicio','Inicio'],['cuenta','Mi cuenta'],['carnet','Carnet'],['turnos','Turnos'],['actividades','Actividades'],['noticias','Noticias'],['perfil','Mi perfil']];
const parent = {comprobantes:'cuenta',pagos:'cuenta',debito:'cuenta',libredeuda:'cuenta',inscripciones:'actividades',avisos:'perfil',buscar:'inicio',beneficios:'carnet',invitados:'carnet',eventos:'inicio',consultas:'perfil',asociarse:'inicio'};
const backLabels = {inicio:'Inicio',cuenta:'Mi cuenta',actividades:'Actividades',carnet:'Mi carnet',comprobantes:'Comprobantes',noticias:'Noticias',pagos:'Pagos',
  'admin/panel':'Resumen',admin:'Socios','admin/turno':'Turno y arqueo','admin/recibos':'Cobros',tesoreria:'Tesorería','tesoreria/cierres':'Cierres',comision:'Indicadores'};
/* Cada pantalla vuelve a la portada de su vista; solo las portadas (Inicio, Resumen,
   Turno y arqueo, Tesorería e Indicadores) no muestran el botón. */
const backParent = {comprobantes:'cuenta',pagos:'cuenta',debito:'cuenta',libredeuda:'cuenta',inscripciones:'actividades',beneficios:'carnet',invitados:'carnet'};
const treasurySections = ['conciliar','cuotas','cierres','debitos','ajustes','egresos'];
export function backTarget(page, id = '') {
  if (page === 'inicio') return '';
  if (page === 'admin') {
    if (id === 'panel' || id === 'turno') return '';
    if (id.startsWith('recibos/')) return 'admin/recibos';
    if (id === 'caja' || id === 'recibos') return 'admin/turno';
    if (id === 'importar') return 'admin';
    return 'admin/panel';
  }
  if (page === 'tesoreria') return !id ? '' : treasurySections.includes(id) ? 'tesoreria' : 'tesoreria/cierres';
  if (page === 'comision') return id ? 'comision' : '';
  if (id && ['comprobantes','noticias','pagos'].includes(page)) return page;
  return backParent[page] || 'inicio';
}
export function backLink(page, id = '') {
  const target = backTarget(page, id);
  return target ? '<a class="back-link" href="#'+target+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Volver a '+(backLabels[target] || 'la sección anterior')+'</a>' : '';
}
export const navLinks = (page, mobile = false) => nav.slice(0,mobile ? 5 : nav.length).map(([id,label]) =>
  '<a href="#'+id+'" '+((parent[page] || page) === id ? 'aria-current="page"' : '')+'>'+icon(id)+'<span>'+label+'</span></a>'
).join('');
export const link = (page, label, kind = 'secondary') => '<a class="button '+kind+'" href="#'+page+'">'+label+'</a>';
export function external(route = 'inicio', label = 'Abrir en el portal oficial') {
  return '<a class="button secondary" href="'+legacyBase+official[route]+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
}
export const box = name => '<span class="iconbox">'+icon(name)+'</span>';
export const action = (name, label, value = '', kind = 'secondary') => '<button class="button '+kind+'" data-action="'+name+'" data-value="'+escapeHtml(value)+'" type="button">'+label+'</button>';
export const heading = (title, detail, actions = '') => '<header class="page-heading"><div><h1>'+title+'</h1><p>'+detail+'</p></div>'+actions+'</header>';
export const empty = text => '<p class="empty">'+text+'</p>';
export const status = (text, kind = '') => '<span class="badge '+kind+'">'+text+'</span>';
export const row = (label, detail, right = '', symbol = '') => '<div class="item">'+(symbol ? box(symbol) : '')+'<div class="item-label"><strong>'+label+'</strong><p>'+detail+'</p></div>'+right+'</div>';
export const list = rows => '<div class="list">'+rows+'</div>';
export const card = (title, body) => '<section class="panel"><h2>'+title+'</h2>'+body+'</section>';

function home(state) {
  const account = current(state);
  const firstName = registry(state).find(member => member.id === state.memberId).name.split(' ')[0];
  const pending = paymentOrders(account).filter(order => order.status === 'pending').length;
  const due = account.charges.map(charge => charge.due).sort()[0];
  const upcoming = account.reservations.filter(booking => booking.date >= today()).sort((a,b) => a.id.localeCompare(b.id))[0];
  return '<section class="hero"><span class="hero-rings" aria-hidden="true"></span><div><span class="eyebrow">Portal de socios</span><h1>Hola, '+firstName+'</h1><p>Organizá tu cuenta y tus actividades del club.</p></div><form id="search-form" class="search">'+icon('buscar')+'<input name="q" aria-label="Buscar en el portal" placeholder="Buscar actividades, turnos o noticias" required maxlength="80"><button class="button primary">Buscar</button></form></section>'+
    '<div class="grid split"><div>'+
    card('Mi cuenta','<div class="balance"><div><p class="muted">Saldo pendiente</p><strong class="amount">'+currency(total(account.charges))+'</strong><p class="muted">'+(due ? 'Próximo vencimiento · '+formatDay(due) : 'Tu cuenta demo está al día.')+'</p></div>'+
      status(due ? 'Saldo pendiente' : 'Al día',due ? 'amber' : 'green')+'</div><div class="actions">'+link('cuenta','Ver cuenta','primary')+link('comprobantes','Comprobantes')+(pending ? link('pagos', pending === 1 ? '1 pago en proceso' : pending+' pagos en proceso') : '')+'</div>')+
    '<section class="shortcuts"><h2>Accesos rápidos</h2><div class="tiles">'+[['carnet','carnet','Mi carnet digital'],['turnos','turnos','Reservar turno'],['actividades','actividades','Actividades'],['eventos','eventos','Eventos y entradas'],['invitados','invitados','Invitar a alguien'],['beneficios','beneficios','Beneficios'],['consultas','consultas','Consultas'],['debito','debito','Débito automático']].map(([page,symbol,label])=>'<a href="#'+page+'">'+box(symbol)+label+'</a>').join('')+'</div></section></div>'+
    '<div class="stack">'+card('Próximo turno',upcoming ? list(row(upcoming.facility,formatDay(upcoming.date)+' · '+upcoming.time,link('turnos','Ver turnos'),'turnos')) : empty('Todavía no tenés reservas.')+link('turnos','Ver disponibilidad'))+
    card('Novedades del club',list(news.slice(0,2).map(item => row(item.title,item.category,link('noticias/'+item.id,'Leer'),'noticias')).join(''))+link('noticias','Ver todas las novedades'))+'</div></div>';
}

function account(state) {
  const data = current(state);
  const locked = chargesInPayment(data);
  const available = data.charges.filter(charge => !locked.has(charge.id));
  const rows = data.charges.map(charge => {
    const processing = locked.has(charge.id);
    return '<label class="item check"><input type="checkbox" name="charge" value="'+escapeHtml(charge.id)+'" '+(processing ? 'disabled' : 'checked')+'><span class="item-label"><strong>'+
      escapeHtml(charge.label)+'</strong><small>'+(processing ? 'Pago en proceso · consultá Pagos online' : 'Vence el '+formatDay(charge.due))+'</small></span><strong>'+currency(charge.amount)+'</strong></label>';
  }).join('');
  return heading('Mi cuenta','Consultá vencimientos, pagos y comprobantes.',external('cuenta'))+
    '<div class="grid split">'+card('Cargos pendientes',data.charges.length ?
      '<form id="pay-form"><div class="list">'+rows+'</div><div class="pay-summary"><span>Total seleccionado</span><strong id="selection-total">'+currency(total(available))+'</strong></div>'+
      (available.length ? '<button class="button primary">Simular pago</button>' : link('pagos','Ver pagos en proceso','primary'))+'</form>' :
      empty('No hay cargos pendientes para este integrante.'))+
    card('Gestiones de cuenta',list(row('Comprobantes','Detalle de pagos registrados.',link('comprobantes','Abrir'),'comprobantes')+
      row('Pagos online','Consultá movimientos y estados.',link('pagos','Abrir'),'cuenta')+
      row('Débito automático','Consultá el estado de adhesión.',link('debito','Abrir'),'debito')+
      row('Libre deuda','Certificado para imprimir o guardar en PDF.',link('libredeuda','Abrir'),'comprobantes')))+'</div>';
}

const paymentStatus = {
  pending:['Pendiente de confirmación','amber'], approved:['Aprobado','green'],
  rejected:['Rechazado','red'], cancelled:['Cancelado','']
};

function payments(data, id) {
  const orders = paymentOrders(data);
  if (id) {
    const order = orders.find(item => item.id === id);
    if (!order) return heading('Operación no disponible','Consultá las operaciones del integrante seleccionado.');
    const labels = paymentStatus[order.status];
    const confirmation = order.status === 'pending' && order.debit
      ? '<p>Débito automático presentado al banco (lote '+escapeHtml(order.debit)+'). El resultado lo registra Tesorería con la rendición.</p>'
      : order.status === 'pending'
      ? '<div class="payment-simulation"><h3>Simular respuesta del proveedor</h3><p>Elegí un resultado para ver cómo quedan el saldo y el comprobante.</p><div class="actions">'+
        action('approve-payment','Aprobar pago demo',order.id,'primary')+action('reject-payment','Rechazar pago demo',order.id)+action('cancel-payment','Cancelar intento',order.id,'quiet')+'</div></div>'
      : '<div class="actions">'+(order.receiptId ? link('comprobantes/'+encodeURIComponent(order.receiptId),'Ver comprobante','primary') : link('cuenta','Volver a los cargos','primary'))+'</div>';
    return heading('Detalle del pago','Operación demo · '+escapeHtml(order.id))+
      '<div class="narrow">'+card('Estado de la operación',status(...labels)+list(order.items.map(item=>row(escapeHtml(item.label),'','<strong>'+currency(item.amount)+'</strong>')).join(''))+
      '<div class="pay-summary"><span>Importe</span><strong>'+currency(total(order.items))+'</strong></div>'+confirmation)+'</div>';
  }
  const linkedReceipts = new Set(orders.map(order => order.receiptId));
  const older = data.receipts.filter(item => !item.counter && !linkedReceipts.has(item.id));
  const rows = orders.map(order => row(escapeHtml(order.id),formatDay(order.date)+' · '+currency(total(order.items)),
    '<div class="actions">'+status(...paymentStatus[order.status])+link('pagos/'+encodeURIComponent(order.id),'Ver operación')+'</div>','cuenta'))
    .concat(older.map(item => row(escapeHtml(item.id),formatDay(item.date)+' · '+currency(total(item.items)),
      '<div class="actions">'+status('Registrado','green')+link('comprobantes/'+encodeURIComponent(item.id),'Ver comprobante')+'</div>','comprobantes')));
  return heading('Pagos online','Seguí el estado de cada intento y consultá tus comprobantes.',external('pagos'))+
    card('Operaciones demo',rows.length ? list(rows.join('')) : empty('Todavía no hay operaciones.'))+
    '<div class="section-actions payment-link">'+link('cuenta','Ir a mi cuenta')+'</div>';
}

function receipts(state, id = '') {
  const receiptList = current(state).receipts;
  if (id) {
    const receipt = receiptList.find(item => item.id === id);
    if (!receipt) return heading('Comprobante no disponible','Consultá los comprobantes del integrante seleccionado.');
    return heading('Comprobante '+escapeHtml(receipt.id),'Emisión demo · '+formatDay(receipt.date))+
      '<div class="narrow">'+card('Detalle del pago', (receipt.counter ? '<p>Caja · '+escapeHtml(receipt.counter.method)+' '+escapeHtml(receipt.counter.reference)+'</p>' : '')+list(receipt.items.map(item=>row(escapeHtml(item.label),'', '<strong>'+currency(item.amount)+'</strong>')).join(''))+
      '<div class="pay-summary"><span>Total</span><strong>'+currency(total(receipt.items))+'</strong></div><div class="actions">'+action('print','Imprimir comprobante')+'</div>')+'</div>';
  }
  return heading('Comprobantes','Historial del integrante seleccionado.',external('comprobantes'))+
    card('Pagos registrados',receiptList.length ? list(receiptList.map(receipt => row(escapeHtml(receipt.id),formatDay(receipt.date)+' · '+currency(total(receipt.items)),link('comprobantes/'+encodeURIComponent(receipt.id),'Ver detalle'),'comprobantes')).join(''))+action('csv','Descargar historial CSV') : empty('Todavía no hay comprobantes.'));
}

function activityPage(state, enrolledOnly) {
  const data = current(state);
  const {enrollments} = data;
  const activities = catalog(state);
  const visible = enrolledOnly ? activities.filter(item => enrollments.includes(item.id)) : activities;
  return heading(enrolledOnly ? 'Mis inscripciones' : 'Actividades',enrolledOnly ? 'Disciplinas registradas para este integrante.' : 'Consultá horarios, aranceles y disciplinas.',external(enrolledOnly ? 'inscripciones' : 'actividades'))+
    '<div class="section-actions">'+link(enrolledOnly ? 'actividades' : 'inscripciones',enrolledOnly ? 'Ver todas las actividades' : 'Mis inscripciones')+'</div>'+
    (visible.length ? '<div class="grid cards">'+visible.map(item => {
      const enrolled = enrollments.includes(item.id);
      const payment = activityPaymentStatus(data,item.id);
      const paymentLink = {financed:link('cuenta','Plan de pago'),pending:link('cuenta','Ver cargo'),paid:status('Arancel del mes pagado','green'),new:action('activity-charge','Preparar pago demo',item.id)};
      const full = seatsLeft(state,item.id,state.memberId) <= 0;
      return card(escapeHtml(item.title),status(escapeHtml(item.category))+'<p>'+escapeHtml(item.schedule)+'</p><p class="fee">'+currency(item.fee)+'</p><div class="actions">'+
        ( !enrolled && (full || item.paused) ? waitlistControls(state,item) : action('enrollment',enrolled ? 'Quitar inscripción demo' : 'Inscribirme en demo',item.id,enrolled ? 'secondary' : 'primary'))+
        (enrolled ? paymentLink[payment] : '')+'</div>');
    }).join('')+'</div>' : empty('Todavía no hay inscripciones para este integrante.'));
}

function newsPage(state, id, savedOnly) {
  const {saved} = current(state);
  const article = news.find(item => item.id === id);
  if (id && !article) return heading('Novedad no disponible','Esta noticia ya no está en la demostración.');
  if (article) return heading(article.title,article.category)+
    '<div class="narrow">'+card('Detalle','<p>'+article.body+'</p><div class="actions">'+action('save-article',saved.includes(id) ? 'Quitar de guardados' : 'Guardar noticia',id)+
    (id==='contacto' ? '<a class="button secondary" href="https://clubciudad.org.ar/" target="_blank" rel="noopener noreferrer">Sitio institucional</a>' : '')+'</div>')+'</div>';
  const visible = savedOnly ? news.filter(item => saved.includes(item.id)) : news;
  return heading('Noticias','Novedades, actividades y servicios del club.',external('noticias'))+
    '<div class="section-actions">'+link(savedOnly ? 'noticias' : 'noticias/guardadas',savedOnly ? 'Ver todas' : 'Ver guardadas')+'</div>'+
    (visible.length ? '<div class="grid cards">'+visible.map(item => card(item.title,status(item.category)+'<p>'+item.summary+'</p><div class="actions">'+link('noticias/'+item.id,'Leer noticia')+
      action('save-article',saved.includes(item.id) ? 'Quitar de guardados' : 'Guardar noticia',item.id,'quiet')+'</div>')).join('')+'</div>' : empty('Todavía no guardaste ninguna noticia.'));
}

function profile(state) {
  const account = current(state);
  const member = registry(state).find(item => item.id === state.memberId);
  return heading('Mi perfil',member.category+' · '+member.number,external('perfil'))+
    '<div class="grid split">'+card('Datos de contacto','<form id="profile-form"><label class="field">Correo de ejemplo<input name="email" type="email" value="'+escapeHtml(account.contact.email)+'" required maxlength="100"></label>'+
      '<label class="field">Teléfono de ejemplo<input name="phone" type="tel" value="'+escapeHtml(account.contact.phone)+'" required maxlength="28" pattern="[+0-9 ()-]{6,28}"></label>'+
      '<button class="button primary">Guardar en la demo</button></form>')+
    '<div class="stack">'+card('Preferencias de avisos','<form id="preferences-form"><label class="option"><input name="account" type="checkbox" '+(account.preferences.account?'checked':'')+'> Avisos de cuenta</label>'+
      '<label class="option"><input name="news" type="checkbox" '+(account.preferences.news?'checked':'')+'> Novedades del club</label><button class="button primary">Guardar preferencias</button></form>')+
      card('Acceso al club','<div class="actions">'+external('clave','Cambiar contraseña')+external('inicio','Ingresar al portal oficial')+'</div>')+
      medicalCertCard(state)+'</div></div>';
}

export function activeNotices(account) {
  const inbox = (account.inbox || []).filter(item => item.kind === 'cuenta' ? account.preferences.account : true);
  return inbox.concat(notices.filter(item => item.id === 'cuota' ? account.preferences.account : account.preferences.news));
}

function searchPage(query,state) {
  const entries = [
    ...nav.map(([route,title])=>({route,title,summary:'Sección del portal'})),
    ...catalog(state).map(item=>({route:'actividades',title:item.title,summary:'Actividad · '+item.category})),
    ...news.map(item=>({route:'noticias/'+item.id,title:item.title,summary:item.summary})),
    {route:'comprobantes',title:'Comprobantes de pago',summary:'Mi cuenta'},
    {route:'debito',title:'Débito automático',summary:'Mi cuenta'}
  ].filter(item => query && matches(query,item.title,item.summary));
  return heading('Buscar en el portal','Encontrá secciones, actividades o novedades.')+
    '<div class="narrow">'+card('Resultados','<form id="search-form" class="search">'+icon('buscar')+'<input name="q" aria-label="Buscar en el portal" value="'+escapeHtml(query)+'" maxlength="80" required><button class="button primary">Buscar</button></form>'+
    (entries.length ? list(entries.map(item => row(escapeHtml(item.title),escapeHtml(item.summary),link(item.route,'Abrir'))).join('')) : empty(query ? 'No encontramos resultados para esa búsqueda.' : 'Ingresá una palabra para buscar.')))+'</div>';
}

export function pageHtml(page, id, state, facility, role = 'direccion') {
  const data = current(state);
  switch (page) {
    case 'familia': return familyPage(state);
    case 'tesoreria': return treasuryPage(state,id,role);
    case 'inicio': return home(state);
    case 'cuenta': return account(state);
    case 'comprobantes': return receipts(state,id);
    case 'actividades': return activityPage(state,false);
    case 'inscripciones': return activityPage(state,true);
    case 'turnos': return courtsPage(state,facility,id);
    case 'carnet': return carnetPage(state);
    case 'beneficios': return benefitsPage(state);
    case 'eventos': return eventsPage(state);
    case 'invitados': return guestsPage(state);
    case 'consultas': return requestsPage(state);
    case 'asociarse': return applicationPage(state);
    case 'libredeuda': return freeDebtPage(state);
    case 'noticias': return newsPage(state,id==='guardadas'?'':id,id==='guardadas');
    case 'perfil': return profile(state);
    case 'comision': return boardPage(state,id);
    case 'admin': return adminPage(state,id,role);
    case 'buscar': return searchPage(id,state);
    case 'pagos': return payments(data,id);
    case 'debito': return heading('Débito automático','Consultá la adhesión del integrante seleccionado.',external('debito'))+
      '<div class="narrow">'+card('Estado de adhesión',status(data.debit?'Activo en demo':'Sin adhesión',data.debit?'green':'')+
      '<p>La adhesión real se gestiona desde el portal oficial.</p><div class="actions">'+action('debit',data.debit?'Simular baja':'Simular adhesión','','primary')+'</div>')+'</div>';
    case 'avisos': {
      const inbox = activeNotices(data);
      return heading('Notificaciones','Avisos y comunicados del integrante seleccionado.',external('avisos'))+
      card('Bandeja',inbox.length ? '<div class="section-actions">'+action('all-read','Marcar todo como leído')+'</div>'+
      list(inbox.map(item => row((data.read.includes(item.id)?'':'<span class="dot" aria-label="Sin leer"></span>')+escapeHtml(item.title),escapeHtml(item.detail)+(item.at ? ' · '+localTime(item.at) : ''),'<div class="actions">'+(item.route ? link(item.route,'Ver') : '')+
      (data.read.includes(item.id)?status('Leído'):action('read','Marcar leído',item.id,'quiet'))+'</div>',item.kind === 'cuenta' ? 'cuenta' : item.at ? 'comunicados' : 'avisos')).join('')) : empty('No hay avisos con tus preferencias actuales.'));
    }
    default: return heading('Página no disponible','Volvé al inicio para elegir otra sección.');
  }
}

function familyPage(state) {
  const group = family(state);
  const debt = group.reduce((sum,member) => sum + total(current(state,member.id).charges),0);
  const people = group.map(member => {
    const account = current(state,member.id);
    const activitiesText = catalog(state).filter(activity => account.enrollments.includes(activity.id)).map(activity=>activity.title).join(' · ');
    const dates = account.charges.map(item => item.due).sort();
    const due = dates[0];
    return card(escapeHtml(member.name),status(escapeHtml(member.category))+'<p>'+escapeHtml(member.number)+'</p>'+
      '<div class="balance"><div><small>Saldo pendiente</small><strong class="amount">'+currency(total(account.charges))+'</strong></div>'+
      (due ? status(due < today() ? 'Vencido' : 'A pagar','amber') : status('Al día','green'))+'</div>'+
      (due ? '<p>Primer vencimiento · '+formatDay(due)+'</p>' : '')+
      '<p>'+escapeHtml(activitiesText || 'Sin actividades')+'</p>'+
      '<div class="actions">'+action('member-account','Ver cuenta',member.id,'primary')+action('member-turns','Ver turnos',member.id)+'</div>');
  }).join('');
  return heading('Mi familia','Saldo total pendiente · '+currency(debt))+
    '<div class="grid cards">'+people+'</div>';
}

function ledgerSummary(entries) {
  const gross = entries.reduce((sum,item)=>sum+item.gross,0);
  const net = entries.reduce((sum,item)=>sum+(item.net || 0),0);
  const fees = entries.reduce((sum,item)=>sum+(item.fee || 0),0);
  return '<div class="figures">'+[['Cobros brutos',gross],['Descuentos informados',fees],['Neto informado',net]].map(([label,value])=>
    '<div><small>'+label+'</small><strong>'+currency(value)+'</strong></div>').join('')+'</div>';
}

function treasuryPage(state,id,role) {
  if (id === 'debitos') return debitsPage(state,role);
  if (id === 'ajustes') return adjustmentsPage(state,role);
  if (id === 'egresos') return expensesPage(state,role);
  const section=['conciliar','cierres','cuotas'].includes(id)?id:'';
  if(section)id='';
  const batches = state.closings || [];
  const batch = batches.find(item => String(item.id) === id);
  if (id && !batch) return heading('Cierre no disponible','Consultá el historial de este navegador.');
  const entries = batch ? batch.entries : openLedger(state);
  const outstanding = entries.filter(item=>item.difference !== 0).length;
  const rows = entries.map(item => {
    const origin = item.origin || (item.method ? 'Caja' : 'Online');
    const originTag = status(origin, origin === 'Caja' ? '' : 'amber') + (item.shiftOpen ? ' ' + status('Turno abierto','amber') : '');
    const detail = item.difference == null ? 'Ingresá el neto y los descuentos' :
      'Neto '+currency(item.net)+' · Descuentos '+currency(item.fee)+(item.difference ? ' · Diferencia '+currency(item.difference) : '');
    return '<div class="ledger-row"><div><strong>'+escapeHtml(item.member)+' · '+currency(item.gross)+'</strong><p>'+formatDay(item.date)+' · '+escapeHtml(item.receipt)+(item.method ? ' · '+escapeHtml(item.method)+' '+escapeHtml(item.reference || '') : '')+'</p><p>'+originTag+' '+detail+'</p></div>'+
      '<div class="actions">'+status(item.status,item.difference === 0 ? 'green' : item.difference == null ? 'amber' : 'red')+
      (batch ? '' : action('review','Revisar',item.key))+'</div></div>';
  }).join('');
  const titles = {conciliar:'Conciliación de cobros',cuotas:'Emisión de cuotas',cierres:'Cierres de tesorería'};
  const title = batch ? 'Cierre '+batch.id : (titles[section] || 'Tesorería');
  const subtitle = batch ? 'Lote cerrado el '+formatDay(batch.date) : 'Simulación local · '+pendingCount(state)+' órdenes pendientes de confirmación';
  const topAction = batch || section ? ''
    : (entries.length ? link('tesoreria/conciliar','Ir a conciliación') : link('tesoreria/cuotas','Emitir cuotas'));
  const header = heading(title,subtitle,topAction);
  const table = card(batch ? 'Cobros incluidos' : 'Cobros por conciliar',
    (rows || empty('El próximo pago aprobado aparecerá acá.'))+
    '<div class="actions">'+(entries.length ? action('ledger-csv','Descargar CSV',id) : '')+
    (!batch && entries.length && !outstanding ? action('close-batch','Cerrar lote','','primary') : '')+
    (batch ? action('print','Imprimir cierre') : '')+'</div>'+
    (outstanding ? '<p>Para cerrar, faltan revisar o corregir '+outstanding+' movimientos.</p>' : ''));
  const history = batches.map(item=>row('Cierre '+item.id,formatDay(item.date)+' · '+item.entries.length+' cobros',link('tesoreria/'+item.id,'Ver cierre'))).join('');
  const dues = previewDues(state);
  const billing = card('Cuotas del padrón','<p>Próximo período · '+dues.period+'</p><p>'+dues.items.length+' integrantes activos · '+currency(total(dues.items))+'</p>'+action('issue-dues','Revisar liquidación',dues.period));
  if(section==='cuotas')return header+billing;
  if(section==='conciliar')return header+'<div class="stack">'+ledgerSummary(entries)+table+'</div>';
  if(section==='cierres')return header+card('Historial de cierres',history||empty('Todavía no hay cierres.'));
  return header+'<div class="stack">'+ledgerSummary(entries)+table+
    (batch ? '' : '<div class="grid cards">'+billing+card('Historial de cierres',history || empty('Todavía no hay cierres.'))+'</div>')+'</div>';
}

export function activityFields(item) {
  const field = (label,name,max) => '<label class="field">'+label+'<input name="'+name+'" required maxlength="'+max+'" value="'+escapeHtml(item?.[name])+'"></label>';
  return field('Nombre de la actividad','title',65)+field('Categoría','category',40)+field('Días, horario y lugar','schedule',100)+
    '<label class="field">Arancel mensual en pesos<input type="number" name="fee" required min="1" max="99999999" value="'+(item?.fee ?? '')+'"></label>'+
    '<label class="field">Cupo total<input type="number" name="capacity" required min="1" max="9999" value="'+(item?.capacity ?? 20)+'"></label>'+
    '<label class="option"><input type="checkbox" name="paused" '+(item?.paused?'checked':'')+'> Pausar nuevas inscripciones</label>'+
    '<p>Los nuevos aranceles se aplican a cargos futuros.</p>';
}

function adminPage(state,id,role='direccion') {
  const tabs = [['panel','Resumen'],['','Socios'],['comunicados','Comunicados'],['ingreso','Control de ingreso'],['auditoria','Auditoría'],['turno','Turno de caja'],['actividades','Actividades'],['caja','Caja'],['recibos','Cobros en caja']];
  const sectionKey = id.startsWith('recibos/') ? 'recibos' : id;
  const top=heading(tabs.find(([key])=>key===sectionKey)?.[1]||'Socios','Operaciones de prueba');
  if (id === 'auditoria') {
    const rows = (state.audit || []).map(event=>row(escapeHtml(event.description),escapeHtml(event.actor)+' · '+localTime(event.at))).join('');
    return top+card('Movimientos de empleados',rows || empty('Los movimientos nuevos quedarán registrados acá.'));
  }
  if (id === 'panel') return top+seedCallout(state,role)+managementPage(state);
  if (id === 'operacion') return operacionAdminPage(state,role);
  if (id === 'comunicados') return bulletinsPage(state,role);
  if (id === 'ingreso') return accessPage(state,role);
  if (id === 'solicitudes') return applicationsAdminPage(state,role);
  if (id === 'consultas' || id.startsWith('consultas/')) return requestsAdminPage(state,role,id.split('/')[1] || '');
  if (id === 'eventos') return eventsAdminPage(state,role);
  if (id === 'cobranza' || id.startsWith('cobranza/')) return collectionsPage(state,role,id.split('/')[1] || '');
  if (id === 'importar') return importPage(state,role);
  if (id === 'reportes') return reportsPage(state,role);
  if (id === 'turno') return top+shiftView(state);
  if (id === 'actividades') {
    return top+'<div class="section-actions">'+action('edit-activity','Crear actividad','','primary')+'</div><div class="grid cards">'+catalog(state).map(item=>{
      const people = roster(state,item.id);
      return card(escapeHtml(item.title),status(item.paused?'Inscripción pausada':'Publicada',item.paused?'amber':'green')+
        '<p>'+escapeHtml(item.schedule)+'</p><p>'+currency(item.fee)+' por mes · '+people.length+' inscriptos'+(item.capacity?' de '+item.capacity:'')+'</p>'+
        '<p>'+people.map(member=>escapeHtml(member.name)).join(' · ')+'</p>'+
        (waitlist(state,item.id).length ? '<p>'+status('Lista de espera · '+waitlist(state,item.id).length,'amber')+' '+waitlist(state,item.id).map(entry=>escapeHtml(registry(state).find(person=>person.id===entry.member)?.name || '')+(entry.offered?' (vacante ofrecida)':'')).join(' · ')+'</p>' : '')+
        '<div class="actions">'+action('edit-activity','Editar actividad',item.id)+'</div>');
    }).join('')+'</div>';
  }
  if (id.startsWith('recibos/')) {
    const [,memberId,receiptId] = id.split('/');
    const member = registry(state).find(person=>person.id===memberId);
    const receipt = member ? current(state,member.id).receipts.find(item=>item.id===receiptId) : null;
    if (!receipt) return heading('Comprobante no disponible','Consultá los cobros registrados en caja.');
    return heading('Comprobante '+escapeHtml(receipt.id),escapeHtml(member.name)+' · '+formatDay(receipt.date))+
      '<div class="narrow">'+card('Detalle del cobro',
        (receipt.counter ? '<p>Caja · '+escapeHtml(receipt.counter.operator || 'Turno anterior')+' · '+escapeHtml(receipt.counter.method)+(receipt.counter.reference ? ' '+escapeHtml(receipt.counter.reference) : '')+'</p>' : '')+
        list(receipt.items.map(item=>row(escapeHtml(item.label),'','<strong>'+currency(item.amount)+'</strong>')).join(''))+
        '<div class="pay-summary"><span>Total</span><strong>'+currency(total(receipt.items))+'</strong></div>'+
        '<div class="actions">'+action('print','Imprimir comprobante')+link('admin/caja','Nuevo cobro','primary')+'</div>')+'</div>';
  }
  if (id === 'recibos') {
    const entries = registry(state).flatMap(member=>current(state,member.id).receipts
      .filter(item=>item.counter)
      .map((item,order)=>({member,item,order})))
      .sort((a,b)=>b.item.date.localeCompare(a.item.date) || a.order - b.order);
    return top+card('Cobros registrados en mostrador',(!entries.length ? empty('Todavía no hay cobros en caja.') : list(entries.map(({member,item})=>row(escapeHtml(member.name)+' · '+currency(total(item.items)),
      formatDay(item.date)+' · '+escapeHtml(item.counter.operator || 'Turno anterior')+' · '+escapeHtml(item.counter.method)+' · '+escapeHtml(item.counter.reference || item.id),
      link('admin/recibos/'+encodeURIComponent(member.id)+'/'+encodeURIComponent(item.id),'Ver comprobante'))).join(''))));
  }
  if (id === 'caja') {
    if (!state.shift) return top+card('Abrí la caja para cobrar','<p>Registrá el responsable y el fondo inicial del turno.</p>'+action('start-shift','Abrir caja','','primary'));
    const account = current(state);
    const locked = chargesInPayment(account);
    const available = account.charges.filter(charge=>!locked.has(charge.id));
    const people = memberOverview(state);
    const member = people.find(person=>person.id===state.memberId);
    const memberPicker = '<label class="field">Socio a cobrar<select id="counter-member">'+people.map(p=>
      '<option value="'+escapeHtml(p.id)+'" '+(p.id===member.id?'selected':'')+'>'+escapeHtml(p.name)+' · '+escapeHtml(p.number)+' · '+currency(p.balance)+'</option>').join('')+'</select></label>';
    const fields = account.charges.map(charge=>'<label class="item check"><input type="checkbox" name="charge" value="'+escapeHtml(charge.id)+'" '+(locked.has(charge.id)?'disabled':'checked')+'><span class="item-label"><strong>'+
      escapeHtml(charge.label)+'</strong><small>'+(locked.has(charge.id)?'En pago online':'Vence el '+formatDay(charge.due))+'</small></span>'+currency(charge.amount)+'</label>').join('');
    return top+'<div class="narrow">'+card(escapeHtml(member.name)+' · '+escapeHtml(member.number),
      '<p>Caja abierta · '+escapeHtml(state.shift.operator)+'</p>'+memberPicker+'<form id="counter-form">'+fields+
      (available.length ? '<div class="pay-summary">Total a cobrar<strong id="selection-total">'+currency(total(available))+'</strong></div>'+
        '<label class="field">Medio de pago<select name="method"><option>Efectivo</option><option>Transferencia</option><option>Tarjeta en caja</option></select></label>'+
        '<label class="field">Referencia ficticia (opcional en efectivo)<input name="reference" maxlength="50" placeholder="Ej. TR-1024"></label><button class="button primary">Revisar cobro demo</button>' :
        empty('Sin cargos disponibles para cobrar en caja.'))+'</form>')+'</div>';
  }
  const view = directoryView;
  const option = (value,label,current) => '<option value="'+value+'" '+(value===current?'selected':'')+'>'+label+'</option>';
  const tools = '<div class="member-tools directory-tools"><input type="search" id="find-member" aria-label="Buscar socio" placeholder="Buscar por nombre, número, categoría, actividad o correo" value="'+escapeHtml(view.query)+'">'+
    '<select id="find-status" aria-label="Filtrar socios">'+[['','Todos los socios'],['active','Activos'],['due','Con saldo'],['late','Con deuda vencida'],['paid','Al día'],['fit','Apto a revisar'],['inactive','Bajas']].map(([value,label])=>option(value,label,view.filter)).join('')+'</select>'+
    '<select id="find-order" aria-label="Ordenar">'+[['name','Ordenar por nombre'],['number','Por número de socio'],['overdue','Mayor deuda vencida'],['balance','Mayor saldo']].map(([value,label])=>option(value,label,view.sort)).join('')+'</select>'+
    action('balances','Exportar saldos CSV')+'</div>';
  return top+'<div class="section-actions">'+action('person','Agregar integrante','','primary')+link('admin/importar','Importar padrón')+link('admin/reportes','Más reportes')+'</div>'+tools+
    '<div id="member-list">'+memberDirectory(state,role)+'</div>';
}

/* Padrón en lista: pensado para miles de socios (filtra en memoria y muestra de a 50) */
export const directoryView = {query:'',filter:'',sort:'name',limit:50};
const initials = name => name.split(/\s+/).slice(0,2).map(part=>part[0] || '').join('').toUpperCase();
export function memberDirectory(state, role = 'direccion', view = directoryView) {
  const day = today();
  const people = memberOverview(state).map(person => {
    const account = current(state,person.id);
    const items = catalog(state).filter(activity=>account.enrollments.includes(activity.id));
    return {...person, account, items, fit:fitness(account)};
  });
  const shown = people.filter(person => {
    if (view.query && !matches(view.query,person.name,person.number,person.plan,person.account.contact.email,...person.items.map(item=>item.title))) return false;
    switch (view.filter) {
      case 'active': return person.active;
      case 'inactive': return !person.active;
      case 'due': return person.balance > 0;
      case 'late': return person.overdue > 0;
      case 'paid': return !person.balance;
      case 'fit': return person.active && person.fit !== 'Vigente';
      default: return true;
    }
  });
  const order = {
    name:(a,b)=>a.name.localeCompare(b.name,'es'),
    number:(a,b)=>a.number.localeCompare(b.number,'es',{numeric:true}),
    overdue:(a,b)=>b.overdue-a.overdue || a.name.localeCompare(b.name,'es'),
    balance:(a,b)=>b.balance-a.balance || a.name.localeCompare(b.name,'es')
  }[view.sort] || ((a,b)=>a.name.localeCompare(b.name,'es'));
  shown.sort(order);
  const page = shown.slice(0,view.limit);
  const canCharge = permitted(role,'counter-payment');
  const rows = page.map(person => {
    const {account,items} = person;
    const locked = chargesInPayment(account);
    const available = account.charges.filter(charge=>!locked.has(charge.id));
    const key = escapeHtml(person.id);
    const head = registry(state).find(item=>item.id===holder(state,person.id));
    const flags = (person.active ? '' : status('Baja','red'))+(person.overdue ? status('Vencido '+currency(person.overdue),'red') : person.balance ? status('Saldo pendiente','amber') : status('Al día','green'))+
      (person.active && person.fit !== 'Vigente' ? status('Apto: '+person.fit.toLowerCase(),'amber') : '');
    const pay = '<button class="button primary small" data-action="counter" data-value="'+key+'" type="button"'+(canCharge && available.length ? '' : ' disabled title="Sin saldo disponible o sin permiso de caja"')+'>Cobrar</button>';
    const detail = '<div class="m-detail" id="md-'+key+'" hidden><div class="m-facts">'+
      '<div><small>Titular</small><strong>'+escapeHtml(head?.name || person.name)+'</strong></div>'+
      '<div><small>Contacto</small><strong>'+escapeHtml(account.contact.email || 'Sin correo')+'</strong><span>'+escapeHtml(account.contact.phone || '')+'</span></div>'+
      '<div><small>Apto médico</small><strong>'+escapeHtml(person.fit)+'</strong></div>'+
      '<div><small>Bonificación</small><strong>'+person.discount+'%</strong></div>'+
      '<div><small>Primer vencimiento</small><strong>'+(person.due ? formatDay(person.due) : '—')+'</strong></div>'+
      '<div><small>Débito automático</small><strong>'+(account.debit ? 'Adherido' : 'No')+'</strong></div></div>'+
      (items.length ? '<div class="m-activities">'+items.map(item=>'<div class="m-activity"><span><strong>'+escapeHtml(item.title)+'</strong><small>'+escapeHtml(item.schedule)+'</small></span><span class="actions">'+
        (activityPaymentStatus(account,item.id)==='new'?action('staff-charge','Cargar arancel',person.id+'/'+item.id):'')+action('staff-remove','Dar de baja',person.id+'/'+item.id,'quiet')+'</span></div>').join('')+'</div>' : '<p class="muted">Sin actividades.</p>')+
      '<div class="actions">'+action('person','Editar ficha',person.id)+(person.active?action('staff-add','Inscribir en actividad',person.id):'')+action('member-account','Ver cuenta',person.id)+action('member-turns','Ver turnos',person.id)+'</div>'+
      '<div class="actions">'+action('adjust','Ajustar cuenta',person.id,'quiet')+(person.overdue?action('collection-log','Registrar gestión de cobro',person.id,'quiet'):'')+action('free-debt','Libre deuda',person.id,'quiet')+'</div></div>';
    return '<article class="m-row'+(person.active?'':' inactive')+'"><div class="m-main">'+
      '<button class="m-toggle" type="button" data-expand="md-'+key+'" aria-expanded="false" aria-controls="md-'+key+'" aria-label="Ver detalle de '+escapeHtml(person.name)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>'+
      '<span class="m-avatar" aria-hidden="true">'+escapeHtml(initials(person.name))+'</span>'+
      '<div class="m-name"><strong>'+escapeHtml(person.name)+'</strong><small>'+escapeHtml(person.number)+' · '+escapeHtml(person.plan)+(items.length ? ' · '+items.map(item=>escapeHtml(item.title)).join(', ') : '')+'</small></div>'+
      '<div class="m-flags">'+flags+'</div>'+
      '<div class="m-amount"><strong>'+currency(person.balance)+'</strong><small>saldo</small></div>'+
      '<div class="m-actions">'+pay+action('member-account','Cuenta',person.id)+'</div></div>'+detail+'</article>';
  }).join('');
  const sum = shown.reduce((total_,person)=>total_+person.balance,0);
  const late = shown.reduce((total_,person)=>total_+person.overdue,0);
  return '<p class="directory-count" aria-live="polite">'+(shown.length===people.length ? people.length+' socios' : shown.length+' de '+people.length+' socios')+
    ' · Saldo '+currency(sum)+' · Vencido '+currency(late)+(shown.length>page.length ? ' · Mostrando '+page.length : '')+'</p>'+
    (rows ? '<div class="m-list"><div class="m-head" aria-hidden="true"><span></span><span></span><span>Socio</span><span>Estado</span><span class="m-amount">Saldo</span><span></span></div>'+rows+'</div>' : '<p class="empty">Sin coincidencias. Probá otro nombre o filtro.</p>')+
    (shown.length>page.length ? '<div class="section-actions m-more">'+action('member-more','Mostrar '+Math.min(50,shown.length-page.length)+' más')+action('member-all','Mostrar todos ('+shown.length+')','','quiet')+'</div>' : '');
}

const localTime = timestamp => new Date(timestamp).toLocaleString('es-AR',{
  timeZone:'America/Argentina/Buenos_Aires',dateStyle:'short',timeStyle:'short'
});

function metric(label,value,route) {
  const body = '<small>'+label+'</small><strong>'+value+'</strong>';
  return route ? '<a href="#'+route+'">'+body+'</a>' : '<div>'+body+'</div>';
}

function shiftView(state) {
  const active = counterTotals(state);
  const history = state.shiftHistory || [];
  const summary = active ? '<div class="figures">'+metric('Fondo inicial',currency(active.float))+
    metric('Cobros del turno',currency(active.gross))+metric('Efectivo esperado',currency(active.expected))+'</div>'+
    card('Caja abierta · '+escapeHtml(active.operator),'<p>Desde '+localTime(active.opened)+' · '+active.count+' cobros</p>'+
      list(row('Efectivo','',currency(active.cash))+row('Transferencias','',currency(active.bank))+row('Tarjetas','',currency(active.card)))+
      '<div class="actions">'+link('admin/caja','Registrar cobro','primary')+action('end-shift','Hacer arqueo')+'</div>') :
    card('Caja cerrada','<p>Indicá quién atiende y cuánto efectivo hay al empezar el turno.</p>'+action('start-shift','Abrir caja','','primary'));
  const details = history.map(item=>'<details class="shift-history"><summary>'+escapeHtml(item.operator)+' · '+localTime(item.closed)+' · '+currency(item.gross)+'</summary>'+
    '<p>Apertura '+localTime(item.opened)+' · '+item.count+' cobros</p>'+
    '<p>Fondo inicial '+currency(item.float)+' · Efectivo cobrado '+currency(item.cash)+'</p>'+
    '<p>Transferencias '+currency(item.bank)+' · Tarjetas '+currency(item.card)+'</p>'+
    '<p>Esperado '+currency(item.expected)+' · Contado '+currency(item.counted)+'</p>'+
    status(item.difference ? 'Diferencia '+currency(item.difference) : 'Caja cuadrada',item.difference?'red':'green')+
    '<p>'+escapeHtml(item.note)+'</p></details>').join('');
  return '<div class="stack">'+summary+card('Historial de arqueos',details || empty('Todavía no hay turnos cerrados.'))+'</div>';
}

export function managementCards(state, includeBalancesAction = true) {
  const people = memberOverview(state);
  const vacancies = catalog(state).map(activity=>{
    const count = roster(state,activity.id).length;
    const limit = activity.capacity;
    const available = limit ? limit-count : null;
    return row(escapeHtml(activity.title),count+' inscriptos'+(limit?' de '+limit:' · Sin cupo definido'),
      status(activity.paused?'Pausada':available===null?'Abierta':available===0?'Completa':available+' vacantes',
        activity.paused || available===0?'amber':'green'));
  }).join('');
  return '<div class="grid split">'+card('Ocupación de actividades',list(vacancies)+link('admin/actividades','Gestionar actividades'))+
    '<div class="stack">'+adminTasks(state)+card('Seguimiento del día',list(row('Caja',state.shift?'Abierta · '+escapeHtml(state.shift.operator):'Cerrada',link('admin/turno','Ver turno'))+
      row('Pagos online',pendingCount(state)+' pendientes de confirmación',link('tesoreria','Ver resumen'))+
      row('Cuentas con saldo',people.filter(person=>person.balance>0).length+' de '+people.length,link('admin','Ver socios')))+
      (includeBalancesAction ? action('balances','Exportar saldos CSV') : ''))+'</div></div>';
}

export function managementPage(state) {
  const people = memberOverview(state);
  const gross = people.reduce((sum,item)=>sum+item.balance,0);
  const overdue = people.reduce((sum,item)=>sum+item.overdue,0);
  const entries = openLedger(state);
  const unresolved = entries.filter(entry=>entry.difference !== 0).length;
  return '<div class="stack"><div class="figures">'+metric('Saldo de socios',currency(gross),'admin')+
    metric('Deuda vencida',currency(overdue),'admin')+metric('Cobros por revisar',unresolved,'tesoreria')+'</div>'+
    managementCards(state,true)+'</div>';
}

export function personFields(person, state = null) {
  const options = Object.entries(categories).map(([name,price])=>
    '<option value="'+name+'" '+(person?.plan===name?'selected':'')+'>'+name+' · '+currency(price)+'</option>').join('');
  const isTitular = !person || person.id === 'ana' || (state && holder(state, person.id) === person.id);
  const activeField = isTitular
    ? '<input name="active" type="hidden" value="on">' + (person ? '<p>Titular activo del grupo familiar.</p>' : '')
    : '<label class="option"><input name="active" type="checkbox" '+(person.active?'checked':'')+'> Integrante activo</label>';
  return '<label class="field">Nombre completo ficticio<input name="name" maxlength="80" required value="'+escapeHtml(person?.name)+'"></label>'+
    '<label class="field">Categoría y cuota mensual<select name="plan">'+options+'</select></label>'+
    '<label class="field">Bonificación sobre la cuota social (%)<input name="discount" type="number" min="0" max="100" required value="'+(person?.discount??0)+'"></label>'+
    activeField+
    '<p>Los cambios rigen desde la próxima liquidación. Se conservan saldos y comprobantes anteriores.</p>';
}

function boardPage(state,id) {
  const people = memberOverview(state);
  const active = people.filter(person=>person.active);
  const dues = previewDues(state);
  const savings = dues.items.reduce((sum,item)=>sum+categories[item.member.plan]-item.amount,0);
  const gross = people.reduce((sum,person)=>sum+person.balance,0);
  const overdue = people.reduce((sum,person)=>sum+person.overdue,0);
  const receipts = Object.values(state.accounts).flatMap(account=>account.receipts);
  const month = today().slice(0,7);
  const cash = receipts.filter(receipt=>receipt.date.startsWith(month)).reduce((sum,receipt)=>sum+total(receipt.items),0);
  const plans = Object.keys(categories).map(plan=>{
    const count = active.filter(person=>person.plan===plan).length;
    return '<div class="plan-bar"><span>'+plan+'</span><progress max="'+Math.max(active.length,1)+'" value="'+count+'"></progress><strong>'+count+'</strong></div>';
  }).join('');
  if (id === 'resultado') return resultPage(state);
  const tabs=['categorias','proyeccion','saldos','deportes'];
  const show=(index,html)=>!tabs.includes(id)||tabs[index]===id?html:'';
  return heading('Comisión Directiva','Indicadores del padrón · '+formatDay(today()),action('print','Imprimir informe'))+
    '<div class="stack"><div class="figures">'+metric('Socios activos',active.length+' de '+people.length)+
    metric('Cobrado este mes',currency(cash))+metric('Deuda vencida',currency(overdue))+'</div>'+
    (tabs.includes(id) ? '' : boardCharts(state)+servicesBoard(state))+
    '<div class="grid cards">'+show(0,card('Categorías activas',plans))+
    show(1,card('Proyección · '+dues.period,list(row('Cuotas brutas','',currency(total(dues.items)+savings))+
      row('Bonificaciones','',currency(savings))+row('Cuotas a emitir','',currency(total(dues.items))))))+
    show(2,card('Seguimiento de saldos',list(row('Total pendiente','',currency(gross))+row('Pagos en proceso','',String(pendingCount(state)))+
      row('Cobros por revisar','',String(openLedger(state).filter(entry=>entry.difference!==0).length)))))+
    show(3,card('Participación deportiva',list(catalog(state).map(activity=>row(escapeHtml(activity.title),'Inscriptos',String(roster(state,activity.id).length))).join(''))))+
    '</div></div>';
}
