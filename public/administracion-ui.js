import { action, card, empty, escapeHtml, heading, link, list, row, status } from './ui.js';
import { current, currency, formatDay, permitted, registry, shiftDay, today, total } from './domain.js';
import { fitness } from './records.js';
import { servicesSummary } from './servicios.js';
import {
  adjustableCharges, adjustmentKinds, adjustmentLog, collectionChannels, collectionResults, collectionSummary, debitBatches, debitMembers,
  debitRejectReasons, expenseBreakdown, expenseCategories, expenseMethods, filterDebtors, freeDebt, importHeader, lateFeeLabel, lateFeeSettings,
  monthlyResult, previewDebitBatch, previewLateFees, reviewImport
} from './administracion.js';

/* 0.8.0 · Pantallas de las funciones administrativas. */

const auShort = day => day ? day.split('-').reverse().join('/') : '—';
const auMonthName = new Intl.DateTimeFormat('es-AR', {timeZone: 'UTC', month: 'long', year: 'numeric'});
const auMonth = period => auMonthName.format(new Date(period + '-15T12:00:00Z'));
const auMonthShortName = new Intl.DateTimeFormat('es-AR', {timeZone: 'UTC', month: 'short'});
const auMonthShort = period => auMonthShortName.format(new Date(period + '-15T12:00:00Z')).replace('.', '')+' '+period.slice(0, 4);
const auOption = (value, label, selected = false) => '<option value="'+escapeHtml(value)+'"'+(selected ? ' selected' : '')+'>'+escapeHtml(label)+'</option>';
const auField = (label, html) => '<label class="field">'+label+html+'</label>';
const auPlural = (count, one, many) => count.toLocaleString('es-AR')+' '+(count === 1 ? one : many);
const auNote = (text, tone = '') => '<p class="notice-bar'+(tone ? ' '+tone : '')+'">'+text+'</p>';
const auCrest = () => globalThis.document?.querySelector('.brand img')?.getAttribute('src') || './assets/escudo-ccba.png';
const auTone = ['amber', 'amber', 'red', 'red'];

function auFigure(label, value, note = '', route = '') {
  const body = '<small>'+label+'</small><strong>'+value+'</strong>'+(note ? '<small>'+note+'</small>' : '');
  return route ? '<a href="#'+route+'">'+body+'</a>' : '<div>'+body+'</div>';
}

function auTable(head, rows, numeric = []) {
  const cell = (tag, value, index) => '<'+tag+(numeric.includes(index) ? ' class="num"' : '')+'>'+value+'</'+tag+'>';
  return '<div class="data-wrap"><table class="data-table"><thead><tr>'+head.map((item, index) => cell('th', item, index)).join('')+'</tr></thead><tbody>'+
    rows.map(cells => '<tr>'+cells.map((item, index) => cell('td', item, index)).join('')+'</tr>').join('')+'</tbody></table></div>';
}

/* Administración · Cobranza --------------------------------------------------- */

export const collectionsView = {limit: 60};
const auFilters = [['', 'Todos'], ['e1', '1 a 30 días'], ['e2', '31 a 60 días'], ['e3', '61 a 90 días'], ['e4', 'Más de 90 días'],
  ['sin-gestion', 'Sin gestión en 30 días'], ['promesas', 'Promesas vigentes'], ['incumplidas', 'Promesas incumplidas'], ['suspendidos', 'Ingreso suspendido']];

export function collectionsPage(state, role, filter = '') {
  const day = today();
  const data = collectionSummary(state, day);
  const key = auFilters.some(([value]) => value === filter) ? filter : '';
  const shown = filterDebtors(data.list, key, day);
  const page = shown.slice(0, collectionsView.limit);
  const canSuspend = permitted(role, 'suspend');
  const counts = {'': data.list.length, e1: data.stages[0].count, e2: data.stages[1].count, e3: data.stages[2].count, e4: data.stages[3].count,
    'sin-gestion': data.untouched, promesas: data.promises, incumplidas: data.broken, suspendidos: data.blocked};
  const chips = '<nav class="chips" aria-label="Filtrar deudores">'+auFilters.map(([value, label]) =>
    '<a href="#admin/cobranza'+(value ? '/'+value : '')+'" '+(value === key ? 'aria-current="page"' : '')+'>'+label+' · '+counts[value]+'</a>').join('')+'</nav>';
  const rows = page.map(item => {
    const {person} = item;
    const last = item.last;
    const promise = item.promise ? status((item.promise.state === 'vigente' ? 'Promete pagar el ' : 'Promesa incumplida · ')+auShort(item.promise.date)+' · '+currency(item.promise.amount),
      item.promise.state === 'vigente' ? 'amber' : 'red') : '';
    return '<article class="debtor"><div class="debtor-main"><div class="debtor-name"><strong>'+escapeHtml(person.name)+'</strong><small>'+escapeHtml(person.number)+' · '+
      escapeHtml(person.plan)+' · vencido desde el '+auShort(item.oldest)+'</small></div>'+
      '<div class="debtor-flags">'+status(item.days+(item.days === 1 ? ' día' : ' días'), auTone[item.stage])+promise+(item.blocked ? status('Ingreso suspendido', 'red') : '')+'</div>'+
      '<div class="m-amount"><strong>'+currency(item.overdue)+'</strong><small>vencido</small></div></div>'+
      '<p class="debtor-last">'+(last ? 'Última gestión: '+escapeHtml(last.channel)+' · '+escapeHtml(last.result)+' · '+auShort(last.day)+(last.note ? ' · “'+escapeHtml(last.note)+'”' : '') : 'Sin gestiones registradas.')+'</p>'+
      '<div class="actions">'+action('collection-log', 'Registrar gestión', person.id, 'primary')+action('collection-remind', 'Recordatorio', person.id)+action('member-account', 'Ver cuenta', person.id, 'quiet')+
      (canSuspend ? (item.blocked ? action('access-restore', 'Rehabilitar ingreso', person.id, 'quiet') : action('access-suspend', 'Suspender ingreso', person.id, 'quiet')) : '')+'</div></article>';
  }).join('');
  return heading('Cobranza', 'Deudores por antigüedad, gestiones y promesas de pago. Cada gestión queda en la ficha del socio.')+
    (permitted(role, 'collections') ? '' : auNote('Tu perfil puede consultar, pero no registrar gestiones.'))+
    '<div class="figures four">'+auFigure('Deuda vencida', currency(data.overdue), auPlural(data.list.length, 'socio', 'socios'))+
      auFigure('Sin gestión en 30 días', data.untouched, 'para contactar', 'admin/cobranza/sin-gestion')+
      auFigure('Promesas vigentes', data.promises, 'a seguir', 'admin/cobranza/promesas')+
      auFigure('Promesas incumplidas', data.broken, 'volver a llamar', 'admin/cobranza/incumplidas')+'</div>'+
    chips+
    '<div class="section-actions">'+(shown.length ? action('collection-remind-all', 'Recordatorio a '+auPlural(shown.length, 'socio', 'socios'), key, 'primary') : '')+
      action('report', 'Gestiones CSV', 'cobranza')+action('report', 'Morosos CSV', 'morosos')+'</div>'+
    (rows ? '<div class="debtors">'+rows+'</div>' : empty(key ? 'No hay deudores con este filtro.' : 'No hay deuda vencida.'))+
    (shown.length > page.length ? '<div class="section-actions m-more">'+action('collections-all', 'Mostrar todos ('+shown.length+')')+'</div>' : '');
}

export function collectionFields(state, memberId) {
  const day = today();
  const account = current(state, memberId);
  const overdue = total(account.charges.filter(charge => charge.due < day));
  return '<p>Vencido '+currency(overdue)+' · Saldo '+currency(total(account.charges))+'</p>'+
    '<p class="muted">Contacto: '+escapeHtml(account.contact.email || 'sin correo')+' · '+escapeHtml(account.contact.phone || 'sin teléfono')+'</p>'+
    auField('Canal', '<select name="channel">'+collectionChannels.map(item => auOption(item, item)).join('')+'</select>')+
    auField('Resultado', '<select name="result" data-toggle="result">'+collectionResults.map(item => auOption(item, item)).join('')+'</select>')+
    '<div data-when="result" data-value="Promesa de pago" hidden>'+
      auField('Fecha prometida', '<input type="date" name="promiseDate" required min="'+day+'" max="'+shiftDay(day, 60)+'" value="'+shiftDay(day, 7)+'">')+
      auField('Importe prometido', '<input type="number" name="promiseAmount" required min="1" max="'+total(account.charges)+'" value="'+(overdue || total(account.charges))+'">')+'</div>'+
    auField('Observación (opcional)', '<textarea name="note" rows="2" maxlength="300"></textarea>');
}

/* Tesorería · Ajustes y recargos --------------------------------------------- */

export function adjustmentsPage(state, role) {
  const day = today();
  const settings = lateFeeSettings(state);
  const preview = previewLateFees(state, day);
  const runs = state.lateFeeRuns || [];
  const selected = registry(state).find(person => person.id === state.memberId);
  const log = adjustmentLog(state, 40);
  const fees = card('Recargo por mora', '<p><strong>'+lateFeeLabel(settings.rate)+' mensual</strong> con '+auPlural(settings.grace, 'día', 'días')+' de gracia: '+
      'pasado ese plazo, cada cargo vencido suma el '+lateFeeLabel(settings.rate)+' por cada mes o fracción de atraso. Cada mes se recarga una sola vez, '+
      'y nunca sobre otro recargo ni sobre cuotas de planes de pago.</p>'+
    '<div class="actions">'+action('late-fee-settings', 'Configurar')+'</div>'+
    '<h3 class="subhead">Vista previa al '+formatDay(day)+'</h3>'+
    (preview.items.length
      ? '<p>'+auPlural(preview.items.length, 'cargo', 'cargos')+' · Total '+currency(preview.total)+'</p>'+
        auTable(['Socio', 'Cargo', 'Meses', 'Recargo'], preview.items.slice(0, 40).map(item => [
          escapeHtml(item.name)+'<small>'+escapeHtml(item.number)+'</small>', escapeHtml(item.label)+'<small>Venció '+auShort(item.due)+' · '+currency(item.base)+'</small>',
          String(item.months), currency(item.amount)]), [2, 3])+
        (preview.items.length > 40 ? '<p class="muted">Y '+auPlural(preview.items.length - 40, 'cargo más', 'cargos más')+'.</p>' : '')+
        '<div class="actions">'+action('late-fee-apply', 'Aplicar recargos', '', 'primary')+'</div>'
      : empty('No hay cargos para recargar con la configuración actual.'))+
    (runs.length ? '<h3 class="subhead">Aplicaciones anteriores</h3>'+list(runs.slice(0, 6).map(run => row(formatDay(run.day)+' · '+lateFeeLabel(run.rate)+' mensual',
      auPlural(run.count, 'cargo', 'cargos')+' · '+escapeHtml(run.by), '<strong>'+currency(run.total)+'</strong>')).join('')) : ''));
  const adjustments = card('Ajustes de cuenta', '<p>Cargos manuales, bonificaciones y anulaciones, siempre con motivo. También se hacen desde la ficha de cada socio.</p>'+
    '<div class="actions">'+action('adjust', selected ? 'Ajustar la cuenta de '+escapeHtml(selected.name) : 'Ajustar cuenta', state.memberId, 'primary')+link('admin', 'Buscar otro socio')+'</div>'+
    (log.length ? list(log.map(item => row(escapeHtml(item.person.name)+' · '+escapeHtml(adjustmentKinds[item.kind].split(' (')[0]),
      auShort(item.day)+' · '+escapeHtml(item.label)+' · '+escapeHtml(item.reason)+' · '+escapeHtml(item.by),
      '<strong class="'+(item.amount < 0 ? 'credit' : '')+'">'+(item.amount < 0 ? '−'+currency(-item.amount) : currency(item.amount))+'</strong>')).join('')) : empty('Todavía no hay ajustes registrados.'))+
    '<div class="actions">'+action('report', 'Ajustes CSV', 'ajustes', 'quiet')+'</div>');
  return heading('Ajustes y recargos', 'Recargo por mora configurable y ajustes manuales de cuenta con motivo.')+
    (permitted(role, 'late-fees') || permitted(role, 'adjust') ? '' : auNote('Tu perfil puede consultar, pero no aplicar recargos ni ajustes.'))+
    '<div class="grid split">'+fees+adjustments+'</div>';
}

export function lateFeeFields(state) {
  const settings = lateFeeSettings(state);
  return auField('Porcentaje mensual sobre el cargo vencido', '<input name="rate" inputmode="decimal" required maxlength="5" value="'+String(settings.rate).replace('.', ',')+'">')+
    auField('Días de gracia después del vencimiento', '<input type="number" name="grace" required min="0" max="90" value="'+settings.grace+'">')+
    '<p class="muted">Pasados los días de gracia, se cobra el porcentaje por cada mes o fracción de atraso. Cada mes se recarga una sola vez.</p>';
}

export function adjustFields(state, memberId) {
  const day = today();
  const charges = adjustableCharges(current(state, memberId));
  return auField('Tipo de ajuste', '<select name="kind" data-toggle="kind">'+Object.entries(adjustmentKinds).map(([key, label]) => auOption(key, label)).join('')+'</select>')+
    '<div data-when="kind" data-value="cargo">'+auField('Concepto', '<input name="label" required minlength="3" maxlength="80" placeholder="Ej. Reposición de carnet">')+
      auField('Importe en pesos', '<input type="number" name="amount" required min="1" max="99999999">')+
      auField('Vencimiento', '<input type="date" name="due" required min="'+day+'" value="'+shiftDay(day, 10)+'">')+'</div>'+
    '<div data-when="kind" data-value="bonificacion|anulacion" hidden>'+(charges.length
      ? auField('Cargo pendiente', '<select name="charge" required>'+charges.map(item => auOption(item.id, item.label+' · '+currency(item.amount)+' · vence '+auShort(item.due))).join('')+'</select>')
      : '<p class="muted">No hay cargos pendientes que se puedan ajustar (los que están en un pago en proceso o en un plan no se tocan).</p>')+'</div>'+
    '<div data-when="kind" data-value="bonificacion" hidden>'+auField('Importe a bonificar', '<input type="number" name="credit" required min="1" max="99999999">')+'</div>'+
    auField('Motivo (queda en la auditoría)', '<input name="reason" required minlength="5" maxlength="200">');
}

/* Tesorería · Débitos automáticos -------------------------------------------- */

export function debitsPage(state, role) {
  const day = today();
  const preview = previewDebitBatch(state, day);
  const batches = debitBatches(state);
  const open = batches.find(batch => batch.status === 'presentado');
  const members = debitMembers(state);
  const next = card('Próximo lote', '<p>Incluye los cargos vencidos y los que vencen hasta el '+formatDay(preview.limit)+
      ' de los socios adheridos. Mientras el lote está presentado, esos cargos quedan en proceso y no se pueden cobrar dos veces.</p>'+
    (preview.items.length
      ? '<p>'+auPlural(preview.items.length, 'socio', 'socios')+' · Total '+currency(preview.total)+'</p>'+
        auTable(['Socio', 'Cargos', 'Importe'], preview.items.slice(0, 30).map(item => [escapeHtml(item.name)+'<small>'+escapeHtml(item.number)+'</small>',
          String(item.charges.length), currency(item.amount)]), [1, 2])+
        (preview.items.length > 30 ? '<p class="muted">Y '+auPlural(preview.items.length - 30, 'socio más', 'socios más')+'.</p>' : '')
      : empty('No hay socios adheridos con cargos para debitar.'))+
    '<div class="actions">'+(open ? '<p class="muted">Para generar otro, primero registrá la rendición del lote '+escapeHtml(open.id)+'.</p>'
      : preview.items.length ? action('debit-batch', 'Generar y presentar lote', '', 'primary') : '')+'</div>');
  const history = card('Lotes', batches.length ? list(batches.slice(0, 12).map(batch => {
    const paid = batch.items.filter(item => item.result === 'cobrado').length;
    const failed = batch.items.filter(item => item.result === 'rechazado').length;
    return row('Lote '+escapeHtml(batch.id)+' · '+formatDay(batch.day), auPlural(batch.items.length, 'socio', 'socios')+' · '+currency(batch.total)+
      (batch.status === 'rendido' ? ' · '+paid+' cobrados · '+failed+' rechazados' : ''),
      '<div class="actions">'+status(batch.status === 'rendido' ? 'Rendido' : 'Presentado', batch.status === 'rendido' ? 'green' : 'amber')+
      (batch.status === 'presentado' ? action('debit-result', 'Registrar rendición', batch.id, 'primary') : '')+action('debit-csv', 'Planilla CSV', batch.id, 'quiet')+'</div>');
  }).join('')) : empty('Todavía no se presentó ningún lote.'));
  const adhered = card('Socios adheridos · '+members.length, (members.length ? list(members.slice(0, 25).map(person =>
    row(escapeHtml(person.name), escapeHtml(person.number)+' · '+escapeHtml(person.plan), '<strong>'+currency(person.balance)+'</strong>')).join(''))+
    (members.length > 25 ? '<p class="muted">Y '+auPlural(members.length - 25, 'socio más', 'socios más')+'.</p>' : '') : empty('Ningún socio adherido todavía.'))+
    '<p class="muted">Cada socio se adhiere o se da de baja desde su portal: Mi cuenta → Débito automático.</p>');
  return heading('Débitos automáticos', 'Lotes para los socios adheridos, con rendición del banco y aviso de rechazos.')+
    (permitted(role, 'debits') ? '' : auNote('Tu perfil puede consultar, pero no presentar lotes.'))+
    '<div class="figures">'+auFigure('Socios adheridos', members.length)+auFigure('Próximo lote', currency(preview.total), auPlural(preview.items.length, 'socio', 'socios'))+
      auFigure('Lotes presentados', batches.length, open ? 'uno espera rendición' : 'todos rendidos')+'</div>'+
    '<div class="grid split"><div class="stack">'+next+history+'</div>'+adhered+'</div>';
}

export function debitResultFields(batch) {
  return '<p>Marcá solo los débitos que el banco informó como rechazados. El resto se registra como cobrado y genera su comprobante.</p>'+
    '<div class="check-list">'+batch.items.map(item => '<label class="item check"><input type="checkbox" name="rejected" value="'+escapeHtml(item.member)+'">'+
      '<span class="item-label"><strong>'+escapeHtml(item.name)+'</strong><small>'+escapeHtml(item.number)+' · '+currency(item.amount)+'</small></span></label>').join('')+'</div>'+
    auField('Motivo de los rechazos', '<select name="reason">'+debitRejectReasons.map(item => auOption(item, item)).join('')+'</select>');
}

/* Tesorería · Egresos ---------------------------------------------------------- */

export function expensesPage(state, role) {
  const day = today();
  const month = day.slice(0, 7);
  const now = monthlyResult(state, 1, day)[0];
  const breakdown = expenseBreakdown(state, month);
  const items = (state.expenses || []).slice(0, 40);
  const top = Math.max(1, ...breakdown.map(item => item.amount));
  return heading('Egresos', 'Gastos del club por proveedor y categoría. Alimentan el resultado que ve la Comisión.')+
    (permitted(role, 'expenses') ? '' : auNote('Tu perfil puede consultar, pero no registrar egresos.'))+
    '<div class="figures">'+auFigure('Egresos del mes', currency(now.expenses))+auFigure('Cobrado en el mes', currency(now.income))+
      (now.loaded ? auFigure('Resultado del mes', currency(now.result), 'ver en Comisión', 'comision/resultado') : auFigure('Resultado del mes', '—', 'falta cargar los egresos'))+'</div>'+
    '<div class="section-actions">'+action('expense', 'Registrar egreso', '', 'primary')+action('report', 'Egresos CSV', 'egresos')+'</div>'+
    '<div class="grid split">'+card('Últimos egresos', items.length ? list(items.map(item => row((item.annulled ? '<s>' : '')+escapeHtml(item.supplier)+(item.annulled ? '</s>' : ''),
      auShort(item.date)+' · '+escapeHtml(item.category)+' · '+escapeHtml(item.concept)+(item.voucher ? ' · '+escapeHtml(item.voucher) : '')+' · '+escapeHtml(item.method)+
      (item.annulled ? ' · Anulado: '+escapeHtml(item.annulled.reason) : ''),
      '<div class="actions">'+(item.annulled ? status('Anulado', 'red') : '<strong>'+currency(item.amount)+'</strong>'+action('expense-annul', 'Anular', item.id, 'quiet'))+'</div>')).join(''))
      : empty('Todavía no hay egresos cargados.'))+
    card('Por categoría · '+auMonth(month), breakdown.length ? breakdown.map(item => '<div class="plan-bar wide"><span>'+escapeHtml(item.category)+'</span>'+
      '<progress max="'+top+'" value="'+item.amount+'"></progress><strong>'+currency(item.amount)+'</strong></div>').join('') : empty('Sin egresos este mes.'))+'</div>';
}

export function expenseFields() {
  const day = today();
  return auField('Proveedor', '<input name="supplier" required minlength="2" maxlength="80" placeholder="Nombre de ejemplo">')+
    auField('Categoría', '<select name="category">'+expenseCategories.map(item => auOption(item, item)).join('')+'</select>')+
    auField('Concepto', '<input name="concept" required minlength="3" maxlength="120">')+
    auField('Importe en pesos', '<input type="number" name="amount" required min="1" max="999999999">')+
    auField('Fecha', '<input type="date" name="date" required max="'+day+'" min="'+shiftDay(day, -365)+'" value="'+day+'">')+
    auField('Medio de pago', '<select name="method">'+expenseMethods.map(item => auOption(item, item)).join('')+'</select>')+
    auField('N.º de comprobante (opcional)', '<input name="voucher" maxlength="40" placeholder="Ej. FC-A-0001-00001234">');
}

/* Comisión · Resultado ------------------------------------------------------- */

export function resultPage(state) {
  const day = today();
  const months = monthlyResult(state, 6, day);
  const now = months.at(-1);
  const breakdown = expenseBreakdown(state, day.slice(0, 7));
  const loaded = months.filter(item => item.loaded);
  const income = loaded.reduce((sum, item) => sum + item.income, 0);
  const spent = loaded.reduce((sum, item) => sum + item.expenses, 0);
  const top = Math.max(1, ...breakdown.map(item => item.amount));
  const pending = '<span class="muted">Sin cargar</span>';
  return heading('Resultado', 'Lo cobrado contra los egresos registrados, mes a mes.', action('print', 'Imprimir'))+
    '<div class="stack"><div class="figures">'+auFigure('Cobrado en el mes', currency(now.income))+
      (now.loaded ? auFigure('Egresos del mes', currency(now.expenses), 'ver detalle', 'tesoreria/egresos')+auFigure('Resultado del mes', currency(now.result), now.result < 0 ? 'déficit' : 'superávit')
        : auFigure('Egresos del mes', 'Sin cargar', 'cargarlos en Tesorería', 'tesoreria/egresos')+auFigure('Resultado del mes', '—', 'falta cargar los egresos'))+'</div>'+
    card('Últimos 6 meses', auTable(['Mes', 'Cobrado', 'Egresos', 'Resultado'], months.map(item => [auMonthShort(item.period), currency(item.income),
      item.loaded ? currency(item.expenses) : pending, item.loaded ? '<span class="'+(item.result < 0 ? 'negative' : 'positive')+'">'+currency(item.result)+'</span>' : pending])
      .concat(loaded.length ? [['<strong>'+(loaded.length === months.length ? 'Total' : 'Total · '+auPlural(loaded.length, 'mes', 'meses'))+'</strong>', '<strong>'+currency(income)+'</strong>',
        '<strong>'+currency(spent)+'</strong>', '<strong>'+currency(income - spent)+'</strong>']] : []), [1, 2, 3])+
      '<p class="muted">Cobrado: pagos registrados (cuotas, actividades y entradas). Egresos: gastos cargados en Tesorería. Los meses sin egresos cargados no entran en el total. Es una vista de caja, no un balance contable.</p>')+
    card('Egresos por categoría · '+auMonth(day.slice(0, 7)), breakdown.length ? breakdown.map(item => '<div class="plan-bar wide"><span>'+escapeHtml(item.category)+'</span>'+
      '<progress max="'+top+'" value="'+item.amount+'"></progress><strong>'+currency(item.amount)+'</strong></div>').join('') : empty('Sin egresos cargados este mes.'))+'</div>';
}

/* Socio · Certificado de libre deuda ----------------------------------------- */

export function freeDebtPage(state) {
  const day = today();
  const info = freeDebt(state, state.memberId, day);
  const {person} = info;
  if (!info.eligible) {
    return heading('Certificado de libre deuda', escapeHtml(person.name)+' · '+escapeHtml(person.number))+
      '<div class="narrow">'+(person.active
        ? card('Todavía no se puede emitir', '<p>Hay cargos vencidos. Cuando estén pagos, el certificado se emite al instante.</p>'+
          list(info.overdue.map(item => row(escapeHtml(item.label), 'Venció el '+formatDay(item.due), '<strong>'+currency(item.amount)+'</strong>')).join(''))+
          '<div class="actions">'+link('cuenta', 'Pagar desde Mi cuenta', 'primary')+'</div>')
        : card('Socio dado de baja', '<p>El certificado se emite solo para socios activos.</p>'))+'</div>';
  }
  return heading('Certificado de libre deuda', 'Constancia lista para imprimir o guardar como PDF.', action('print', 'Imprimir', '', 'primary'))+
    '<div class="narrow"><article class="certificate"><header><img src="'+escapeHtml(auCrest())+'" alt="" width="44" height="58"><div><strong>Club Ciudad de Buenos Aires</strong><small>Certificado de libre deuda</small></div></header>'+
    '<p>Se deja constancia de que <strong>'+escapeHtml(person.name)+'</strong> (número de socio <strong>'+escapeHtml(person.number)+'</strong>, categoría '+escapeHtml(person.plan)+
    ') <strong>no registra deuda vencida</strong> con el club al '+formatDay(day)+'.</p>'+
    (info.upcoming.length ? '<p class="muted">Cargos todavía no vencidos a la fecha: '+currency(total(info.upcoming))+'.</p>' : '')+
    '<footer><span>Código de verificación <strong>'+escapeHtml(info.code)+'</strong></span><span>Emitido el '+formatDay(day)+'</span></footer>'+
    '<p class="certificate-demo">Documento de demostración con datos ficticios: no tiene validez.</p></article></div>';
}

/* Administración · Importar padrón ------------------------------------------- */

export const importDraft = {name: '', text: ''};

export function importPage(state, role) {
  const allowed = permitted(role, 'import');
  let review = null, problem = '';
  if (importDraft.text) {
    try { review = reviewImport(state, importDraft.text); } catch (error) { problem = error.message; }
  }
  const lines = review ? review.lines.slice().sort((a, b) => b.errors.length - a.errors.length || a.line - b.line).slice(0, 200) : [];
  const result = problem ? auNote(escapeHtml(problem), 'red')
    : review ? '<p>'+escapeHtml(importDraft.name || 'Filas pegadas')+' · <strong>'+auPlural(review.valid, 'fila lista', 'filas listas')+'</strong> · '+
        auPlural(review.invalid, 'con error', 'con errores')+(review.invalid ? ' (no se importan)' : '')+'</p>'+
      auTable(['Fila', 'Nombre', 'Categoría', 'Bonif.', 'Estado'], lines.map(line => [String(line.line), escapeHtml(line.name), escapeHtml(line.plan), String(line.discount),
        line.errors.length ? status(escapeHtml(line.errors.join(' · ')), 'red') : status('Lista', 'green')]), [0, 3])+
      (review.lines.length > lines.length ? '<p class="muted">Se muestran '+lines.length+' de '+review.lines.length+' filas (primero las que tienen errores).</p>' : '')+
      '<div class="actions">'+(review.valid ? action('import-confirm', 'Importar '+auPlural(review.valid, 'socio', 'socios'), '', 'primary') : '')+action('import-clear', 'Descartar', '', 'quiet')+'</div>'
    : empty('Cuando cargues un archivo vas a ver cada fila con su estado antes de importar.');
  return heading('Importar padrón', 'Alta masiva de socios desde una planilla CSV (en Excel o Google Sheets: Descargar como CSV).')+
    auNote('Usá solo datos ficticios: esta demostración guarda todo en este equipo.')+
    (allowed ? '' : auNote('Solo Dirección puede importar el padrón.'))+
    '<div class="grid split"><div class="stack">'+
    card('1. Prepará la planilla', '<p>Columnas, en este orden: '+importHeader.map(escapeHtml).join(' · ')+'. La primera fila puede ser el encabezado.</p>'+
      '<p>Categorías válidas: General, Juvenil e Infantil. Para sumar a alguien a una familia existente, poné el número de socio del titular.</p>'+
      '<div class="actions">'+action('import-template', 'Descargar plantilla CSV')+'</div>')+
    card('2. Cargá el archivo', '<form id="import-form" class="stack-form">'+auField('Archivo CSV', '<input type="file" name="file" accept=".csv,text/csv">')+
      auField('O pegá las filas', '<textarea name="text" rows="5" placeholder="Nombre Ejemplo;General;0;correo@example.test;11 0000-0000;"></textarea>')+
      '<button class="button primary"'+(allowed ? '' : ' disabled')+'>Revisar</button></form>')+'</div>'+
    card('3. Revisá y confirmá', result)+'</div>';
}

/* Resumen · tareas pendientes ------------------------------------------------- */

export function adminTasks(state) {
  const day = today();
  const debts = collectionSummary(state, day);
  const services = servicesSummary(state, day);
  const fees = previewLateFees(state, day).items.length;
  const pendingBatch = debitBatches(state).some(batch => batch.status === 'presentado') ? 1 : 0;
  const fit = registry(state).filter(person => person.active && fitness(current(state, person.id)) !== 'Vigente').length;
  const tasks = [
    ['Deudores sin gestión en 30 días', debts.untouched, 'admin/cobranza/sin-gestion'],
    ['Promesas de pago incumplidas', debts.broken, 'admin/cobranza/incumplidas'],
    ['Solicitudes de alta', services.pendingApplications, 'admin/solicitudes'],
    ['Consultas abiertas', services.requests.open, 'admin/consultas/abierta'],
    ['Cargos para recargo por mora', fees, 'tesoreria/ajustes'],
    ['Lote de débito sin rendición', pendingBatch, 'tesoreria/debitos'],
    ['Aptos médicos a revisar', fit, 'admin']
  ];
  return card('Tareas pendientes', list(tasks.map(([label, count, route]) => row(label, '',
    count ? '<a class="button secondary small" href="#'+route+'">'+count.toLocaleString('es-AR')+' · Ver</a>' : status('Al día', 'green'))).join('')));
}
