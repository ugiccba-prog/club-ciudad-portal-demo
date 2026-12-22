import { setupViews } from './views.js';
import { closeBatch, issueDues, ledgerCsv, openLedger, previewDues, reviewReceipt } from './treasury.js';
import { news, notices } from './data.js';
import {
  STORAGE_KEY, auditChange, joinWaitlist, leaveWaitlist, configureStaff, employees, permitted, registry, savePerson, balancesCsv, closeCounter, counterTotals, matches, openCounter, addActivityCharge, calendarFile, cancelReservation, current, currency, formatDay, makeDemo, makeSlots,
  finishPaymentDemo, readStored, receiptCsv, reserveDemo, startPaymentDemo, catalog, enrollMember, registerCounterPayment, roster, saveActivity, today, total
} from './domain.js';
import { holder } from './records.js';
import { checkAccess, recordAccess, reminderDraft, seedSampleRoster, sendBulletin, audience } from './club.js';
import {
  accessCsv, admitPass, applicationsCsv, approveApplication, buyTickets, cancelGuest, checkPass, debtorsCsv, eventCatalog,
  followUpRequest, inviteGuest, openRequest, rejectApplication, replyRequest, rosterCsv, saveEvent, seedServiceSamples,
  submitApplication, ticketsCsv
} from './servicios.js';
import { buyTicketsFields, eventFields } from './servicios-ui.js';
import {
  adjustAccount, adjustmentsCsv, annulExpense, applyLateFees, collectionSummary, collectionsCsv, createDebitBatch, debitBatchCsv, debitBatches, expensesCsv,
  filterDebtors, importMembers, importTemplate, lateFeeLabel, logCollection, previewDebitBatch, previewLateFees, restoreAccess, saveExpense,
  saveLateFeeSettings, seedAdminSamples, sendPaymentReminders, settleDebitBatch, suspendAccess
} from './administracion.js';
import { adjustFields, collectionFields, collectionsView, debitResultFields, expenseFields, importDraft, lateFeeFields } from './administracion-ui.js';
import {
  approveMedicalCert, blockCourtSlot, joinCourtWaitlist, leaveCourtWaitlist, notifyNextCourtWait, rejectMedicalCert,
  removeCourtBlock, saveScholarship, submitMedicalCert, whatsappCollectionMessage
} from './operacion.js';
import {
  createStorage, renderPage, afterRender, extraActions, personModalExtras, onPersonSaved, onMemberEvent, onDuesIssued
} from './platform.js';
import { personFields, activityFields, activeNotices, backLink, directoryView, memberDirectory, escapeHtml, external, icon, navLinks, pageHtml } from './ui.js';

const main = document.querySelector('#contenido');
const memberSelect = document.querySelector('#member');
const desktop = document.querySelector('#desktop');
const mobile = document.querySelector('#mobile');
const bell = document.querySelector('#bell');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const store = createStorage(STORAGE_KEY, readStored, makeDemo);
let state = store.initialState;
let facility = '';
let installPrompt;
let modalSubmit;
let toastTimer;

let role = 'direccion';
try { role = sessionStorage.getItem('profile') || 'direccion'; } catch {}
let operation = '';
const staffActions = new Set(['team','gate','plan','record','person','staff-add','staff-remove','staff-charge','edit-activity','start-shift','end-shift',
  'counter-payment','issue-dues','review','close-batch','balances','ledger-csv','notice','seed-roster','applications','requests','events','reports','collections','suspend','late-fees','adjust','debits','expenses','import']);
const actionRights = {'application-approve':'applications','application-reject':'applications','request-reply':'requests','edit-event':'events','seed-services':'seed-roster',
  'collection-log':'collections','collection-remind':'collections','collection-remind-all':'collections','access-suspend':'suspend','access-restore':'suspend',
  'late-fee-settings':'late-fees','late-fee-apply':'late-fees','debit-batch':'debits','debit-result':'debits','debit-csv':'debits',
  'expense':'expenses','expense-annul':'expenses','import-confirm':'import'};
const staffName = actor => employees[actor] || actor;
const rightFor = key => actionRights[key] || key;
const memberLabel = memberSelect.closest('label');
memberLabel.querySelector('span').textContent = 'Ver cuenta de';
const owner = document.createElement('div');
owner.className = 'owner';
memberLabel.before(owner);

document.querySelector('#footer').innerHTML = '<p>Demostración con datos ficticios.</p><div class="actions"><a href="#perfil" class="button quiet">Mi perfil</a><button type="button" class="button quiet" data-action="install">Instalar app</button>'+external('inicio','Portal oficial')+'</div>';
document.querySelector('#portal-note').innerHTML = '<div class="portal-note"><strong>Modo demostración</strong><p>Los cambios quedan en este navegador.</p>'+external('inicio','Portal oficial')+'</div>';

function route() {
  const parts = location.hash.slice(1).split('/');
  const page = parts[0];
  const id = parts.slice(1).join('/');
  try { return [page === 'contenido' || !page ? 'inicio' : page, decodeURIComponent(id)]; }
  catch { return ['inicio','']; }
}

function render(focus = false) {
  const [page,id] = route();
  const people = registry(state);
  configureStaff(state);
  if (!employees[role]) role = 'consulta';
  const selected = people.find(item=>item.id===state.memberId) || people[0];
  state.memberId = selected.id;
  const familyHolder = people.find(item=>item.id===holder(state,selected.id)) || people[0];
  owner.innerHTML = '<small>Titular</small><strong>'+escapeHtml(familyHolder.name)+'</strong>';
  memberSelect.innerHTML = people.map(member => '<option value="'+escapeHtml(member.id)+'">'+escapeHtml(member.name)+'</option>').join('');
  memberSelect.value = selected.id;
  memberSelect.title = selected.name;
  memberLabel.querySelector('span').textContent = selected.id===familyHolder.id ? 'Ver cuenta de' : 'Cuenta de '+selected.name;
  desktop.innerHTML = navLinks(page);
  mobile.innerHTML = navLinks(page,true);
  const unread = activeNotices(current(state)).filter(item => !current(state).read.includes(item.id)).length;
  bell.innerHTML = icon('avisos') + (unread ? '<span class="count" aria-hidden="true">'+unread+'</span>' : '');
  bell.setAttribute('aria-label','Notificaciones'+(unread ? ', '+unread+' sin leer' : ''));
  const section = ['familia','admin','tesoreria','comision'].includes(page) ? page : 'inicio';
  const tabs = [['inicio','Socio'],['familia','Mi familia'],['admin','Administración'],['tesoreria','Tesorería'],['comision','Comisión']];
  main.innerHTML = '<nav class="demo-nav" aria-label="Vistas de la demo">'+tabs.map(([key,title]) =>
    '<a href="#'+key+'" '+(section === key ? 'aria-current="page"' : '')+'>'+title+'</a>').join('')+'</nav>'+
    backLink(page,id)+renderPage(page,id,state,role,()=>pageHtml(page,id,state,facility,role));
  afterRender(memberId => {
    if (memberId && registry(state).some(item => item.id === memberId) && state.memberId !== memberId) {
      update(draft => { draft.memberId = memberId; }).catch(() => {});
    }
  });
  if (['admin','tesoreria','comision'].includes(page)) foldablePanels(page+'/'+id.split('/')[0]);
  if (['admin','tesoreria'].includes(page)) {
    const roles = Object.entries(employees).map(([key,label])=>'<option value="'+escapeHtml(key)+'" '+(key===role?'selected':'')+'>'+escapeHtml(label)+'</option>').join('');
    main.querySelector('.demo-nav').insertAdjacentHTML('afterend','<label class="staff-role">Perfil de prueba<select id="staff-role">'+roles+'</select></label>');
    for (const button of main.querySelectorAll('[data-action],#counter-form button')) {
      const key = rightFor(button.dataset.action || 'counter-payment');
      if (staffActions.has(key) && !permitted(role,key)) {
        button.disabled = true;
        button.title = 'Acción no habilitada para este perfil';
      }
    }
  }
  const title = main.querySelector('h1')?.textContent || 'Portal de socios';
  document.title = title + ' · Club Ciudad';
  if (focus) {
    main.focus({preventScroll:true});
    window.scrollTo({top:0});
  }
}

/* Cuadros plegables en las vistas de gestión: el título pasa a ser un botón que
   despliega o achica el cuadro, y el estado se recuerda en este equipo. */
const FOLD_KEY = 'ccba-plegados';
function foldedPanels() {
  try { return new Set(JSON.parse(localStorage.getItem(FOLD_KEY) || '[]')); } catch { return new Set(); }
}
function foldablePanels(scope) {
  const folded = foldedPanels();
  main.querySelectorAll('section.panel').forEach((panel, index) => {
    const title = panel.firstElementChild;
    if (!title || title.tagName !== 'H2' || title.querySelector('a,button,input,select') || !title.nextSibling) return;
    const key = scope+'|'+title.textContent.split(' · ')[0].trim();
    const body = document.createElement('div');
    body.className = 'panel-body';
    body.id = 'panel-body-'+index;
    while (title.nextSibling) body.append(title.nextSibling);
    panel.append(body);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'panel-toggle';
    toggle.dataset.fold = key;
    toggle.setAttribute('aria-controls',body.id);
    toggle.innerHTML = '<span>'+title.innerHTML+'</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    title.replaceChildren(toggle);
    setFolded(panel,folded.has(key));
  });
}
function setFolded(panel, closed) {
  const toggle = panel.querySelector('.panel-toggle');
  panel.classList.toggle('collapsed',closed);
  panel.querySelector('.panel-body').hidden = closed;
  toggle.setAttribute('aria-expanded',String(!closed));
  toggle.title = closed ? 'Desplegar cuadro' : 'Achicar cuadro';
}
document.addEventListener('click', event => {
  const toggle = event.target.closest('.panel-toggle');
  if (!toggle) return;
  const panel = toggle.closest('section.panel');
  const closed = !panel.classList.contains('collapsed');
  setFolded(panel,closed);
  const folded = foldedPanels();
  if (closed) folded.add(toggle.dataset.fold); else folded.delete(toggle.dataset.fold);
  try { localStorage.setItem(FOLD_KEY,JSON.stringify([...folded].slice(-200))); } catch {}
});

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => {toast.hidden = true;}, 5800);
}

async function update(change) {
  const commit = () => {
    const durable = store.read();
    if (store.strictPersistence && !durable) throw new Error('No se pudo leer la base.');
    const draft = store.strictPersistence ? durable : structuredClone(durable || state);
    draft.memberId = state.memberId;
    const result = change(draft);
    store.write(draft);
    state = draft;
    return result;
  };
  return navigator.locks ? navigator.locks.request(STORAGE_KEY, commit) : commit();
}

function modal(title, markup, onSubmit, label = 'Confirmar', memberId = state.memberId) {
  dialog.innerHTML = '<form id="modal-form"><h2 id="dialog-title">'+escapeHtml(title)+'</h2>'+markup+
    (onSubmit ? '<p data-modal-error role="alert" hidden></p>' : '')+
    '<div class="actions"><button class="button secondary" type="button" data-action="close-dialog">'+(onSubmit?'Volver':'Cerrar')+'</button>'+
    (onSubmit ? '<button class="button primary">'+escapeHtml(label)+'</button>' : '')+'</div></form>';
  wireToggles(dialog);
  const key = operation;
  const actor = role;
  modalSubmit = onSubmit ? values => update(draft => {
    if (staffActions.has(key) && !permitted(actor,key)) throw new Error('Perfil sin permiso para esta operación.');
    const result = onSubmit(draft,memberId,values,actor);
    if (staffActions.has(key)) {
      const person = registry(draft).find(item=>item.id===memberId);
      const needsSubject = ['staff-charge','staff-remove','staff-add','counter-payment'].includes(key);
      const subject = needsSubject && person && !title.includes(person.name) ? ' · '+person.name : '';
      const detail = typeof result === 'string' ? result : (result.auditDetail || result.message);
      if (needsSubject) onMemberEvent(draft,memberId,actor,title+' · '+detail);
      auditChange(draft,actor,key,title+subject+' · '+detail);
    }
    return result;
  }) : null;
  dialog.showModal();
}

/* Campos que dependen de una opción (por ejemplo, la promesa de pago o el tipo de ajuste). */
function wireToggles(root) {
  for (const select of root.querySelectorAll('[data-toggle]')) {
    const sync = () => root.querySelectorAll('[data-when="'+select.dataset.toggle+'"]').forEach(box => {
      const show = box.dataset.value.split('|').includes(select.value);
      box.hidden = !show;
      box.querySelectorAll('input,select,textarea').forEach(input => { input.disabled = !show; });
    });
    select.addEventListener('change',sync);
    sync();
  }
}

function download(filename, mime, contents) {
  const url = URL.createObjectURL(new Blob([contents],{type:mime}));
  const element = document.createElement('a');
  element.href = url;
  element.download = filename;
  document.body.append(element);
  element.click();
  element.remove();
  setTimeout(() => URL.revokeObjectURL(url),3000);
}

function paymentResult(id,outcome) {
  const options = {
    approved:['Aprobar pago demo','Los cargos quedarán pagados y se generará un comprobante de ejemplo.','Aprobar'],
    rejected:['Rechazar pago demo','Los cargos volverán a estar disponibles para pagar.','Rechazar'],
    cancelled:['Cancelar intento','Los cargos volverán a estar disponibles para pagar.','Confirmar cancelación']
  };
  const [title,detail,label] = options[outcome];
  modal(title,'<p>'+detail+'</p>',(draft,memberId)=>{
    const order = finishPaymentDemo(draft,memberId,id,outcome);
    return order.receiptId ? 'Pago demo aprobado. Ya podés ver el comprobante.' : 'El intento se cerró. El saldo sigue pendiente.';
  },label);
}

async function openMember(id,page) {
  if (!registry(state).some(member=>member.id === id)) return;
  await update(draft=>{draft.memberId = id;});
  location.hash = '#'+page;
}

function staffChange(value,remove) {
  const [memberId,id] = value.split('/');
  const member = registry(state).find(person=>person.id===memberId);
  const item = catalog(state).find(activity=>activity.id===id);
  modal(remove?'Dar de baja':'Cargar arancel','<p>'+escapeHtml(member.name)+' · '+escapeHtml(item.title)+'</p><p>'+
    (remove?'Los cargos ya emitidos se conservan.':'Se sumarán '+currency(item.fee)+' a la cuenta.')+'</p>',
    (draft,selected)=>{
      if (remove) {
        enrollMember(draft,selected,id,true);
        return {message:'Baja registrada.',auditDetail:item.title+' · Baja registrada'};
      }
      if (catalog(draft).find(activity=>activity.id===id)?.fee !== item.fee) throw new Error('Cambió el importe.');
      addActivityCharge(current(draft,selected),id,today(),catalog(draft));
      return {message:'Arancel registrado.',auditDetail:item.title+' · '+currency(item.fee)};
    },'Confirmar',memberId);
}

const actions = {
  ...extraActions(()=>[state,role],modal,notify),
  person: id => {
    const original = registry(state).find(item=>item.id===id);
    modal(original?'Editar ficha':'Nueva ficha',personModalExtras(state,original)+personFields(original,state),(draft,memberId,values,actor)=>{
      const saved = savePerson(draft,Object.fromEntries(values),original);
      onPersonSaved(draft,saved,original,values,actor);
      return saved.number+' · '+saved.name+' · '+saved.plan+' · '+saved.discount+'% · '+(saved.active?'Activo':'Baja');
    },'Guardar ficha');
  },
  balances: async () => {
    const csv = balancesCsv(state);
    const count = registry(state).length;
    await update(draft => {
      auditChange(draft,role,'balances','Exportar saldos CSV · '+count+' socios');
    });
    download('saldos-demo.csv','text/csv;charset=utf-8',csv);
    render();
    notify('Saldos exportados en CSV.');
  },
  'start-shift': () => modal('Abrir caja demo',
    '<label class="field">Responsable de ejemplo<input name="operator" required maxlength="45" placeholder="Ej. Mostrador 1"></label>'+
    '<label class="field">Fondo inicial en pesos<input name="float" type="number" required min="0" max="999999999" value="0"></label>',
    (draft,member,values)=>{
      const operator = values.get('operator').trim();
      const float = Number(values.get('float'));
      openCounter(draft,operator,float);
      return {message:'Caja abierta.',auditDetail:'Responsable '+operator+' · Fondo inicial '+currency(float)};
    },'Abrir turno'),
  'end-shift': () => {
    const snapshot = counterTotals(state);
    if (!snapshot) return notify('La caja ya está cerrada.');
    modal('Arqueo de caja','<p>Efectivo esperado · '+currency(snapshot.expected)+'</p>'+
      '<label class="field">Efectivo contado en pesos<input name="counted" type="number" min="0" required></label>'+
      '<p id="difference" aria-live="polite"></p>'+
      '<label class="field">Observación del cierre<input name="note" maxlength="180" placeholder="Obligatoria si hay diferencia"></label>',
      (draft,member,values)=>{
        const counted = Number(values.get('counted'));
        const note = values.get('note').trim();
        closeCounter(draft,snapshot,counted,note);
        const diff = counted - snapshot.expected;
        return {
          message:'Turno cerrado y guardado en el historial.',
          auditDetail:snapshot.operator+' · Esperado '+currency(snapshot.expected)+' · Contado '+currency(counted)+' · Diferencia '+currency(diff)+(note?' · '+note:'')
        };
      },'Cerrar turno');
    const counter = dialog.querySelector('[name=counted]');
    counter.addEventListener('input',()=>{
      dialog.querySelector('#difference').textContent = counter.value ? 'Diferencia · '+currency(Number(counter.value)-snapshot.expected) : '';
    });
  },

  counter: id => openMember(id,'admin/caja'),
  'open-receipt': value => {
    const [member,id] = value.split('/');
    return openMember(member,'admin/recibos/'+encodeURIComponent(member)+'/'+encodeURIComponent(id));
  },
  'edit-activity': id => {
    const item = catalog(state).find(activity=>activity.id===id);
    modal(item?'Editar actividad':'Crear actividad',activityFields(item),(draft,memberId,values)=>{
      const saved = saveActivity(draft,Object.fromEntries(values),item);
      return {
        message:'Catálogo actualizado para socios y empleados.',
        auditDetail:saved.title+' · '+saved.category+' · '+currency(saved.fee)+' · Cupo '+saved.capacity+(saved.paused?' · Pausada':'')
      };
    },'Guardar actividad');
  },
  'staff-add': memberId => {
    const available = catalog(state).filter(item => !item.paused && !current(state,memberId).enrollments.includes(item.id) &&
      !(roster(state,item.id).length >= item.capacity));
    if (!available.length) return notify('No hay actividades con vacantes para este socio.');
    modal('Inscribir a '+registry(state).find(person=>person.id===memberId).name,
      '<label class="field">Actividad<select name="activity">'+available.map(item=>'<option value="'+escapeHtml(item.id)+'">'+escapeHtml(item.title)+' · '+currency(item.fee)+'</option>').join('')+'</select></label>'+
      '<label class="option"><input type="checkbox" name="bill" checked> Cargar el arancel del mes si falta</label>',
      (draft,selected,values)=>{
        const id = values.get('activity');
        const chosen = available.find(item=>item.id===id);
        if (JSON.stringify(chosen) !== JSON.stringify(catalog(draft).find(item=>item.id===id))) throw new Error('Cambió la actividad. Revisá el importe.');
        enrollMember(draft,selected,id,false,values.has('bill'));
        return {
          message:'Inscripción registrada.',
          auditDetail:chosen.title+' ('+currency(chosen.fee)+')'+(values.has('bill')?' · Con arancel':'')
        };
      },'Confirmar inscripción',memberId);
  },
  'staff-remove': value => staffChange(value,true),
  'staff-charge': value => staffChange(value,false),

  'member-account': id => openMember(id,'cuenta'),
  'member-turns': id => openMember(id,'turnos'),
  'ledger-csv': async id => {
    const batch = id ? state.closings?.find(item => String(item.id) === id) : null;
    const entries = batch ? batch.entries : openLedger(state);
    const csv = ledgerCsv(entries);
    const scopeLabel = batch ? 'Cierre '+batch.id : 'Lote abierto';
    await update(draft => {
      auditChange(draft,role,'ledger-csv','Exportar libro CSV · '+scopeLabel+' ('+entries.length+' cobros)');
    });
    download('tesoreria-demo-'+(id || 'abierto')+'.csv','text/csv;charset=utf-8',csv);
    render();
    notify('Libro de tesorería exportado en CSV.');
  },
  review: key => {
    const entry = openLedger(state).find(item => item.key === key);
    if (!entry) return notify('El movimiento ya está cerrado.');
    const previous = state.reviews?.[key];
    modal('Conciliar cobro demo','<p>'+escapeHtml(entry.member)+' · '+escapeHtml(entry.receipt)+' · Bruto '+currency(entry.gross)+'</p>'+
      (entry.shiftOpen ? '<p>Aviso: este cobro pertenece a un turno de caja todavía abierto.</p>' : '')+
      '<p>Ingresá los importes del resumen simulado en pesos enteros. La diferencia es el bruto menos los descuentos y el neto.</p>'+
      '<label class="field">Descuentos y comisiones<input name="fee" type="number" required min="0" max="'+entry.gross+'" value="'+(entry.fee ?? 0)+'"></label>'+
      '<label class="field">Neto acreditado<input name="net" type="number" required min="0" max="999999999" value="'+(entry.net ?? '')+'"></label>',
      (draft,memberId,values) => {
        const fee = Number(values.get('fee'));
        const net = Number(values.get('net'));
        const balanced = reviewReceipt(draft,key,fee,net,previous);
        const diff = entry.gross - fee - net;
        return {
          message:balanced ? 'Cobro conciliado.' : 'Diferencia registrada. Revisá los importes antes del cierre.',
          auditDetail:entry.receipt+' ('+entry.member+') · Bruto '+currency(entry.gross)+' · Descuentos '+currency(fee)+' · Neto '+currency(net)+(diff ? ' · Diferencia '+currency(diff) : ' · Conciliado')
        };
      },'Guardar revisión');
  },
  'close-batch': () => {
    const entries = openLedger(state);
    modal('Cerrar lote demo','<p>Se archivarán '+entries.length+' cobros conciliados. El detalle quedará disponible en el historial.</p>',
      draft => {
        const batch = closeBatch(draft,entries);
        const gross = entries.reduce((sum,item)=>sum+item.gross,0);
        return {
          message:'Cierre '+batch.id+' registrado.',
          auditDetail:'Cierre '+batch.id+' · '+entries.length+' cobros · Bruto '+currency(gross)
        };
      },'Confirmar cierre');
  },
  'issue-dues': period => {
    const dues = previewDues(state);
    const grouped = registry(state).filter(p=>holder(state,p.id)===p.id).map(p=>{
      const items = dues.items.filter(i=>holder(state,i.member.id)===p.id);
      if (!items.length) return '';
      return '<strong>'+escapeHtml(p.name)+' · '+currency(total(items))+'</strong>'+items.map(i=>'<p>'+escapeHtml(i.member.name)+' · '+currency(i.amount)+'</p>').join('');
    }).join('');
    modal('Liquidación demo · '+period,'<p>Total del padrón · '+currency(total(dues.items))+'</p>'+grouped+
      '<p>Vencimiento · '+formatDay(period+'-10')+'</p><p>Los importes de ejemplo se sumarán a las cuentas del padrón.</p>',
      (draft,memberId,values,actor) => {
        if (JSON.stringify(previewDues(draft)) !== JSON.stringify(dues)) throw new Error('Cambió la liquidación. Revisá los importes.');
        issueDues(draft,period);
        onDuesIssued(draft,dues,period,actor,currency);
        return {
          message:'Cuotas generadas para el período '+period+'.',
          auditDetail:'Período '+period+' · '+dues.items.length+' socios · Total '+currency(total(dues.items)),
          route:'tesoreria/cuotas'
        };
      },'Generar cuotas demo');
  },

  'switch-member': async id => {
    if (!registry(state).some(member => member.id === id)) return;
    await update(draft => { draft.memberId = id; });
    render();
  },
  'reminder-draft': () => {
    const form = document.querySelector('#bulletin-form');
    if (!form) return;
    const draft = reminderDraft(state);
    form.segment.value = draft.segment;
    form.title.value = draft.title;
    form.body.value = draft.body;
    form.kind.value = 'recordatorio';
    form.segment.dispatchEvent(new Event('change',{bubbles:true}));
    form.title.focus();
    notify('Recordatorio preparado para '+draft.count+(draft.count===1?' socio':' socios')+'. Revisalo antes de enviar.');
  },
  'seed-roster': () => modal('Cargar padrón de ejemplo','<p>Se suman 36 socios ficticios en 18 familias, con seis meses de pagos, deudas de distinta antigüedad, aptos médicos e inscripciones.</p><p>Los pagos históricos quedan conciliados en un cierre aparte. Los datos de Ana y Leo no cambian.</p>',
    draft => {
      const count = seedSampleRoster(draft);
      if (!draft.sampleServices) seedServiceSamples(draft);
      if (!draft.sampleAdmin) seedAdminSamples(draft);
      return {message:'Padrón de ejemplo cargado: '+count+' socios, con eventos, solicitudes, consultas, egresos y gestiones de cobranza.',auditDetail:count+' socios ficticios',route:'admin'};
    },'Cargar padrón'),
  'seed-services': () => modal('Cargar ejemplos de servicios y gestión','<p>Se suman una actividad completa con lista de espera, solicitudes de alta, consultas de socios, entradas vendidas, egresos de los últimos seis meses y gestiones de cobranza. Todo ficticio.</p>',
    draft => {
      const services = draft.sampleServices ? null : seedServiceSamples(draft);
      const admin = draft.sampleAdmin ? null : seedAdminSamples(draft);
      return {message:'Ejemplos cargados'+(services ? ': '+services.applications+' solicitudes y '+services.requests+' consultas' : '')+(admin ? (services ? ', ' : ': ')+admin.expenses+' egresos' : '')+'.',
        auditDetail:'Ejemplos de servicios y gestión',route:'admin/panel'};
    },'Cargar ejemplos'),
  'buy-tickets': id => {
    const event = eventCatalog(state).find(item => item.id === id);
    if (!event) return notify('El evento ya no está disponible.');
    modal(event.price ? 'Comprar entradas · '+event.title : 'Reservar lugar · '+event.title,buyTicketsFields(event),(draft,memberId,values)=>{
      const result = buyTickets(draft,memberId,id,Object.fromEntries(values));
      const count = result.tickets.length;
      return {message:count+(count===1?' entrada emitida':' entradas emitidas')+(result.amount?' · '+currency(result.amount)+' sumados a la cuenta':'')+'.',route:'eventos'};
    },'Confirmar');
  },
  'guest-cancel': value => {
    const [hostId,id] = value.split('/');
    modal('Cancelar pase de invitado','<p>El código QR deja de servir y el pase vuelve a estar disponible en el mes.</p>',
      draft => { cancelGuest(draft,hostId,id); return 'Pase cancelado.'; },'Cancelar pase');
  },
  'waitlist-join': id => {
    const item = catalog(state).find(activity => activity.id === id);
    modal('Lista de espera · '+item.title,'<p>Cuando se libere un lugar te avisamos en Notificaciones y tenés 48 horas para confirmarlo.</p>',
      (draft,memberId) => 'Quedaste en el puesto '+joinWaitlist(draft,memberId,id)+' de la lista de espera.','Anotarme');
  },
  'waitlist-leave': id => modal('Salir de la lista de espera','<p>Si tenías una vacante ofrecida, pasa a la siguiente persona.</p>',
    (draft,memberId) => { leaveWaitlist(draft,memberId,id); return 'Saliste de la lista de espera.'; },'Salir'),
  'waitlist-accept': id => {
    const item = catalog(state).find(activity => activity.id === id);
    modal('Confirmar vacante · '+item.title,'<p>'+escapeHtml(item.schedule)+'</p><p>Se suma el arancel del mes ('+currency(item.fee)+') a tu cuenta.</p>',
      (draft,memberId) => { enrollMember(draft,memberId,id,false,true); return 'Vacante confirmada. ¡Te esperamos!'; },'Confirmar inscripción');
  },
  'request-followup': id => modal('Agregar un mensaje','<label class="field">Mensaje<textarea name="text" required maxlength="600" rows="4"></textarea></label>',
    (draft,memberId,values) => { followUpRequest(draft,memberId,id,Object.fromEntries(values)); return 'Mensaje enviado al club.'; },'Enviar'),
  'application-approve': id => {
    const item = (state.applications || []).find(entry => entry.id === id);
    if (!item) return;
    modal('Aprobar alta · '+item.name,'<p>Se crea la ficha como '+escapeHtml(item.plan)+', con los datos de contacto de la solicitud.</p>'+
      (item.activity ? '<p>Si hay vacante, queda inscripto en la actividad elegida.</p>' : '')+'<p>El nuevo socio recibe un aviso de bienvenida con su número.</p>',
      (draft,memberId,values,actor) => {
        const {person,enrolled} = approveApplication(draft,id,employees[actor] || actor,item);
        return {message:'Alta aprobada: '+person.number+' · '+person.name+'.',auditDetail:item.id+' · '+person.number+' · '+person.plan+(enrolled?' · '+enrolled:'')};
      },'Aprobar alta');
  },
  'application-reject': id => {
    const item = (state.applications || []).find(entry => entry.id === id);
    if (!item) return;
    modal('Rechazar solicitud · '+item.name,'<label class="field">Motivo (queda registrado)<input name="reason" required minlength="5" maxlength="200"></label>',
      (draft,memberId,values,actor) => {
        const result = rejectApplication(draft,id,values.get('reason'),employees[actor] || actor);
        return {message:'Solicitud rechazada.',auditDetail:item.id+' · '+item.name+' · '+result.reason};
      },'Rechazar');
  },
  'request-reply': id => {
    const item = (state.requests || []).find(entry => entry.id === id);
    if (!item) return;
    modal('Responder · '+item.topic,'<p class="muted">'+escapeHtml(item.text)+'</p><label class="field">Respuesta<textarea name="text" required minlength="5" maxlength="600" rows="5"></textarea></label>'+
      '<label class="option"><input type="checkbox" name="close"> Marcar como resuelta</label>',
      (draft,memberId,values,actor) => {
        const result = replyRequest(draft,id,Object.fromEntries(values),employees[actor] || actor);
        return {message:'Respuesta enviada a la bandeja del socio.',auditDetail:item.id+' · '+item.topic+' · '+result.status};
      },'Enviar respuesta');
  },
  'edit-event': id => {
    const item = id ? eventCatalog(state).find(entry => entry.id === id) : null;
    modal(item ? 'Editar evento' : 'Crear evento',eventFields(item),(draft,memberId,values) => {
      const saved = saveEvent(draft,Object.fromEntries(values),item);
      return {message:'Evento guardado.',auditDetail:saved.title+' · '+saved.date+' · Cupo '+saved.capacity+' · '+currency(saved.price)};
    },'Guardar evento');
  },
  'collection-log': id => {
    const person = registry(state).find(item => item.id === id);
    if (!person) return;
    modal('Gestión de cobro · '+person.name,collectionFields(state,id),(draft,memberId,values,actor) => {
      const entry = logCollection(draft,memberId,Object.fromEntries(values),staffName(actor));
      return {message:'Gestión registrada.',auditDetail:entry.channel+' · '+entry.result+(entry.promise ? ' · Promesa '+entry.promise.date+' por '+currency(entry.promise.amount) : '')};
    },'Guardar gestión',id);
  },
  'collection-remind': id => {
    const person = registry(state).find(item => item.id === id);
    if (!person) return;
    modal('Recordatorio de pago · '+person.name,'<p>Le llega un aviso a su bandeja del portal con el importe vencido y cómo pagarlo. Queda registrado como gestión.</p>',
      (draft,memberId,values,actor) => {
        if (!sendPaymentReminders(draft,[memberId],staffName(actor)).sent) throw new Error('Ya recibió un recordatorio hoy o no tiene deuda vencida.');
        return {message:'Recordatorio enviado.',auditDetail:'Aviso en el portal'};
      },'Enviar recordatorio',id);
  },
  'collection-remind-all': filter => {
    const ids = filterDebtors(collectionSummary(state).list,filter).map(item => item.person.id);
    if (!ids.length) return notify('No hay deudores en este filtro.');
    modal('Recordatorio de pago a '+ids.length+(ids.length === 1 ? ' socio' : ' socios'),'<p>Cada uno recibe un aviso en su bandeja con su importe vencido. A quien ya le llegó uno hoy no se le repite.</p>',
      (draft,memberId,values,actor) => {
        const result = sendPaymentReminders(draft,ids,staffName(actor));
        return {message:'Recordatorios enviados: '+result.sent+(result.skipped ? ' ('+result.skipped+' ya lo tenían hoy o pagaron)' : '')+'.',auditDetail:result.sent+' enviados · '+result.skipped+' omitidos'};
      },'Enviar a todos');
  },
  'access-suspend': id => {
    const person = registry(state).find(item => item.id === id);
    if (!person) return;
    modal('Suspender ingreso · '+person.name,'<p>El carnet queda observado en el control de ingreso hasta que se rehabilite. El socio recibe un aviso.</p>'+
      '<label class="field">Motivo<input name="reason" required minlength="5" maxlength="200"></label>',
      (draft,memberId,values,actor) => {
        suspendAccess(draft,memberId,values.get('reason'),staffName(actor));
        return {message:'Ingreso suspendido.',auditDetail:String(values.get('reason')).trim()};
      },'Suspender',id);
  },
  'access-restore': id => {
    const person = registry(state).find(item => item.id === id);
    if (!person) return;
    modal('Rehabilitar ingreso · '+person.name,'<p>El carnet vuelve a habilitar el ingreso si no hay otras observaciones (apto, documentación o deuda).</p>',
      (draft,memberId,values,actor) => { restoreAccess(draft,memberId,staffName(actor)); return 'Ingreso rehabilitado.'; },'Rehabilitar',id);
  },
  'collections-all': () => { collectionsView.limit = Infinity; render(); },
  'late-fee-settings': () => modal('Recargo por mora',lateFeeFields(state),(draft,memberId,values) => {
    const saved = saveLateFeeSettings(draft,Object.fromEntries(values));
    return {message:'Configuración guardada.',auditDetail:lateFeeLabel(saved.rate)+' mensual · '+saved.grace+' días de gracia'};
  },'Guardar'),
  'late-fee-apply': () => {
    const preview = previewLateFees(state);
    if (!preview.items.length) return notify('No hay cargos para recargar.');
    modal('Aplicar recargos por mora','<p>'+preview.items.length+(preview.items.length === 1 ? ' cargo' : ' cargos')+' · '+lateFeeLabel(preview.rate)+' mensual · Total '+currency(preview.total)+'</p>'+
      '<p>Cada recargo se suma a la cuenta del socio con vencimiento en 7 días. Si corresponde, se anula desde Ajustes de cuenta.</p>',
      (draft,memberId,values,actor) => {
        const result = applyLateFees(draft,preview,staffName(actor));
        return {message:'Recargos aplicados: '+result.count+' por '+currency(result.total)+'.',auditDetail:result.count+' cargos · '+lateFeeLabel(preview.rate)+' mensual · '+currency(result.total)};
      },'Aplicar recargos');
  },
  adjust: id => {
    const memberId = id || state.memberId;
    const person = registry(state).find(item => item.id === memberId);
    if (!person) return;
    modal('Ajustar cuenta · '+person.name,adjustFields(state,memberId),(draft,selected,values,actor) => {
      const data = Object.fromEntries(values);
      const entry = adjustAccount(draft,selected,{...data,amount:data.kind === 'bonificacion' ? data.credit : data.amount},staffName(actor));
      return {message:'Ajuste registrado.',auditDetail:entry.label+' · '+currency(entry.amount)+' · '+entry.reason};
    },'Registrar ajuste',memberId);
  },
  'free-debt': id => openMember(id,'libredeuda'),
  'debit-batch': () => {
    const preview = previewDebitBatch(state);
    if (!preview.items.length) return notify('No hay socios adheridos con cargos para debitar.');
    modal('Presentar lote de débito','<p>'+preview.items.length+(preview.items.length === 1 ? ' socio' : ' socios')+' · Total '+currency(preview.total)+'</p>'+
      '<p>Los cargos quedan en proceso hasta registrar la rendición del banco.</p>',
      (draft,memberId,values,actor) => {
        const batch = createDebitBatch(draft,preview,staffName(actor));
        return {message:'Lote '+batch.id+' presentado.',auditDetail:batch.id+' · '+batch.items.length+' socios · '+currency(batch.total)};
      },'Presentar lote');
  },
  'debit-result': id => {
    const batch = debitBatches(state).find(item => item.id === id);
    if (!batch || batch.status !== 'presentado') return notify('El lote ya tiene la rendición registrada.');
    modal('Rendición del lote '+batch.id,debitResultFields(batch),(draft,memberId,values,actor) => {
      const result = settleDebitBatch(draft,id,values.getAll('rejected'),values.get('reason'),staffName(actor));
      return {message:'Rendición registrada: '+result.approved+' cobrados'+(result.rejected ? ' y '+result.rejected+' rechazados' : '')+'.',
        auditDetail:id+' · '+result.approved+' cobrados por '+currency(result.amount)+' · '+result.rejected+' rechazados'};
    },'Registrar rendición');
  },
  'debit-csv': async id => {
    const csv = debitBatchCsv(state,id);
    await update(draft => { auditChange(draft,role,'debits','Exportar planilla del lote '+id); });
    download('lote-'+id.toLowerCase()+'-demo.csv','text/csv;charset=utf-8',csv);
    render();
    notify('Planilla del lote descargada.');
  },
  expense: () => modal('Registrar egreso',expenseFields(),(draft,memberId,values,actor) => {
    const entry = saveExpense(draft,Object.fromEntries(values),staffName(actor));
    return {message:'Egreso '+entry.id+' registrado.',auditDetail:entry.id+' · '+entry.supplier+' · '+entry.category+' · '+currency(entry.amount)};
  },'Guardar egreso'),
  'expense-annul': id => {
    const item = (state.expenses || []).find(entry => entry.id === id);
    if (!item) return;
    modal('Anular egreso '+item.id,'<p>'+escapeHtml(item.supplier)+' · '+escapeHtml(item.concept)+' · '+currency(item.amount)+'</p><p>No se borra: queda anulado con el motivo.</p>'+
      '<label class="field">Motivo<input name="reason" required minlength="5" maxlength="200"></label>',
      (draft,memberId,values,actor) => {
        annulExpense(draft,id,values.get('reason'),staffName(actor));
        return {message:'Egreso anulado.',auditDetail:id+' · '+String(values.get('reason')).trim()};
      },'Anular egreso');
  },
  'import-template': () => download('plantilla-padron-demo.csv','text/csv;charset=utf-8',importTemplate()),
  'import-clear': () => { importDraft.text = ''; importDraft.name = ''; render(); },
  'import-confirm': () => {
    const text = importDraft.text;
    if (!text) return;
    modal('Importar padrón','<p>Se crean las fichas de las filas listas, con número de socio correlativo. Las filas con error no se importan.</p>',
      (draft,memberId,values,actor) => {
        const result = importMembers(draft,text,staffName(actor));
        return {message:'Importación lista: '+result.count+' socios ('+result.first+' a '+result.last+').',
          auditDetail:result.count+' socios · '+result.skipped+' filas con error',route:'admin',
          afterSave: () => { importDraft.text = ''; importDraft.name = ''; }};
      },'Importar');
  },
  report: async key => {
    const builders = {padron:rosterCsv,morosos:debtorsCsv,accesos:accessCsv,entradas:ticketsCsv,solicitudes:applicationsCsv,cobranza:collectionsCsv,egresos:expensesCsv,ajustes:adjustmentsCsv};
    if (!builders[key]) return;
    if (!permitted(role,'reports')) return notify('Este perfil no puede exportar reportes.');
    const csv = builders[key](state);
    await update(draft => { auditChange(draft,role,'reports','Exportar reporte CSV · '+key); });
    download(key+'-demo.csv','text/csv;charset=utf-8',csv);
    render();
    notify('Reporte descargado.');
  },
  'member-more': () => { directoryView.limit += 50; refreshDirectory(); },
  'member-all': () => { directoryView.limit = Infinity; refreshDirectory(); },
  'close-dialog': () => dialog.close(),
  install: () => installApp(),
  print: () => window.print(),
  'approve-payment': id => paymentResult(id,'approved'),
  'reject-payment': id => paymentResult(id,'rejected'),
  'cancel-payment': id => paymentResult(id,'cancelled'),
  csv: () => download('comprobantes-demo.csv','text/csv;charset=utf-8',receiptCsv(current(state).receipts)),
  calendar: id => {
    const booking = current(state).reservations.find(item => item.id === id);
    if (booking) download('turno-club-ciudad-demo.ics','text/calendar;charset=utf-8',calendarFile(booking));
  },
  book: id => {
    const slot = makeSlots().find(item => item.id === id);
    if (!slot) return notify('Volvé a consultar la disponibilidad.');
    modal('Reservar turno demo','<p>'+slot.facility+' · '+formatDay(slot.date)+' · '+slot.time+'</p>'+
      '<label class="field">Nombre de invitado de ejemplo (opcional)<input name="guest" maxlength="60"></label>',
    (draft,memberId,values) => {
      reserveDemo(draft,memberId,id,values.get('guest'));
      return 'Reserva demo confirmada.';
    },'Confirmar reserva');
  },
  cancel: id => modal('Cancelar reserva demo','<p>El turno volverá a estar disponible en la demostración.</p>',
    (draft,memberId) => {
      cancelReservation(draft,memberId,id);
      return 'Reserva demo cancelada.';
    },'Cancelar turno'),
  enrollment: id => {
    const enrolled = current(state).enrollments.includes(id);
    modal(enrolled?'Dar de baja':'Confirmar inscripción',enrolled?'<p>Los cargos emitidos se conservan.</p>':'<p>Podés preparar el pago desde Mis inscripciones.</p>',
      (draft,memberId)=>enrollMember(draft,memberId,id,enrolled) ? 'Inscripción registrada.' : 'Baja registrada.');
  },
  'activity-charge': id => modal('Preparar pago de actividad','<p>Se agregará el arancel del mes al saldo de la cuenta demo.</p>',(draft,memberId)=>{
    addActivityCharge(current(draft,memberId),id,today(),catalog(draft));
    return {message:'Arancel demo agregado.',route:'cuenta'};
  },'Agregar a mi cuenta'),
  debit: () => modal('Débito automático','<p>La simulación usa la cuenta de ejemplo.</p>',(draft,memberId)=>{
    const account = current(draft,memberId);
    account.debit = !account.debit;
    return account.debit ? 'Adhesión demo activada.' : 'Adhesión demo dada de baja.';
  }),
  'save-article': async id => {
    if (!news.some(item => item.id === id)) return;
    const selected = state.memberId;
    const saved = await update(draft => {
      const account = current(draft,selected);
      const exists = account.saved.includes(id);
      account.saved = exists ? account.saved.filter(item=>item!==id) : [...account.saved,id];
      return !exists;
    });
    render();
    notify(saved ? 'Noticia guardada.' : 'Noticia quitada de guardados.');
  },
  read: async id => {
    if (!activeNotices(current(state)).some(item => item.id === id)) return;
    const selected = state.memberId;
    await update(draft => {
      const account = current(draft,selected);
      account.read = [...new Set([...account.read,id])];
    });
    render();
    notify('Aviso marcado como leído.');
  },
  'all-read': async () => {
    const selected = state.memberId;
    await update(draft => {
      const account = current(draft,selected);
      account.read = [...new Set([...account.read,...activeNotices(account).map(item => item.id)])];
    });
    render();
    notify('Bandeja marcada como leída.');
  },
  'approve-medical': async id => {
    if (!permitted(role,'record')) return notify('Este perfil no puede aprobar aptos médicos.');
    await update(draft => approveMedicalCert(draft, id, employees[role] || role));
    render();
    notify('Apto médico aprobado y legajo actualizado.');
  },
  'reject-medical': id => {
    if (!permitted(role,'record')) return notify('Este perfil no puede rechazar aptos médicos.');
    modal('Rechazar apto médico','<label class="field">Motivo del rechazo<textarea name="reason" required minlength="5" maxlength="180" placeholder="Ej. Falta firma o sello del profesional"></textarea></label>',
      (draft,_memberId,formValues,actor)=>{
        rejectMedicalCert(draft, id, String(formValues.get('reason') || ''), employees[actor] || actor);
        return {message:'Apto médico observado. Se avisó al socio.'};
      },'Rechazar');
  },
  'remove-court-block': async id => {
    if (!permitted(role,'edit-activity')) return notify('Este perfil no puede liberar bloqueos de cancha.');
    await update(draft => removeCourtBlock(draft, id, employees[role] || role));
    render();
    notify('Bloqueo de cancha liberado.');
  },
  'join-court-wait': async slotId => {
    const selected = state.memberId;
    await update(draft => joinCourtWaitlist(draft, selected, slotId));
    render();
    notify('Te anotaste en la lista de espera de ese horario.');
  },
  'leave-court-wait': async slotId => {
    const selected = state.memberId;
    await update(draft => leaveCourtWaitlist(draft, selected, slotId));
    render();
    notify('Saliste de la lista de espera.');
  },
  'copy-wa': async memberId => {
    const msg = whatsappCollectionMessage(state, memberId);
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(msg);
    notify('Mensaje de WhatsApp copiado al portapapeles.');
  }
};

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button || !actions[button.dataset.action]) return;
  const key = button.dataset.action;
  if (staffActions.has(rightFor(key)) && !permitted(role,rightFor(key))) return notify('Este perfil no tiene permiso.');
  operation = rightFor(key);
  try { await actions[key](button.dataset.value); }
  catch (error) { notify(error.message); }
  finally { operation = ""; }
});

document.addEventListener('submit', async event => {
  const form = event.target;
  const values = new FormData(form);
  const selected = state.memberId;
  event.preventDefault();
  try {
    if (form.id === 'search-form') {
      const query = String(values.get('q') || '').trim();
      if (query) location.hash = '#buscar/'+encodeURIComponent(query);
    }
    if (form.id === 'medical-cert-form') {
      const payload = Object.fromEntries(values);
      await update(draft => submitMedicalCert(draft, selected, payload));
      render();
      notify('Renovación de apto médico enviada para verificación.');
    }
    if (form.id === 'court-block-form') {
      if (!permitted(role,'edit-activity')) return notify('Este perfil no puede bloquear canchas.');
      const payload = Object.fromEntries(values);
      await update(draft => blockCourtSlot(draft, payload, employees[role] || role));
      render();
      notify('Franja bloqueada en la agenda de turnos.');
    }
    if (form.id === 'scholarship-form') {
      if (!permitted(role,'person')) return notify('Este perfil no puede modificar becas.');
      const payload = Object.fromEntries(values);
      await update(draft => saveScholarship(draft, payload.memberId, payload, employees[role] || role));
      render();
      notify('Beca o descuento actualizado en la ficha.');
    }
    if (form.id === 'counter-form') {
      if (!permitted(role,'counter-payment')) return notify('Este perfil no puede cobrar.');
      if (!state.shift) return notify('Abrí la caja o revisá el turno actual.');
      const ids = values.getAll('charge');
      const items = current(state).charges.filter(charge=>ids.includes(charge.id));
      if (!items.length) return notify('Seleccioná al menos un cargo.');
      const shiftId = state.shift.id;
      const method = values.get('method');
      const reference = values.get('reference').trim();
      if (!reference && method !== 'Efectivo') return notify('Ingresá una referencia ficticia para identificar el cobro.');
      const member = registry(state).find(person=>person.id===selected);
      operation = 'counter-payment';
      modal('Confirmar cobro demo','<p>'+escapeHtml(member.name)+' · '+escapeHtml(method)+' '+escapeHtml(reference)+'</p>'+
        items.map(item=>'<p>'+escapeHtml(item.label)+' · '+currency(item.amount)+'</p>').join('')+
        '<strong>Total '+currency(total(items))+'</strong>',(draft,memberId)=>{
          const receipt = registerCounterPayment(draft,memberId,ids,method,reference,total(items),shiftId);
          return {
            message:'Cobro registrado en Caja y Tesorería.',
            auditDetail:receipt.id+' · '+method+(reference?' '+reference:'')+' · '+currency(total(items)),
            route:'admin/recibos/'+encodeURIComponent(memberId)+'/'+encodeURIComponent(receipt.id)
          };
        },'Registrar cobro');
      operation = '';
    }
    if (form.id === 'bulletin-form') {
      if (!permitted(role,'notice')) return notify('Este perfil no puede enviar comunicados.');
      const payload = Object.fromEntries(values);
      const people = audience(state,payload.segment);
      operation = 'notice';
      modal('Enviar comunicado','<p><strong>'+escapeHtml(payload.title)+'</strong></p><p>'+escapeHtml(payload.body)+'</p><p>Lo recibirán '+people.length+(people.length===1?' socio':' socios')+' en su bandeja de avisos.</p>',
        (draft,memberId,v,actor)=>{
          const sent = sendBulletin(draft,payload,employees[actor] || actor);
          return {message:'Comunicado enviado a '+sent.count+' socios.',auditDetail:payload.title+' · '+sent.label+' · '+sent.count+' destinatarios'};
        },'Enviar ahora');
      operation = '';
    }
    if (form.id === 'access-form' && checkPass(state,String(values.get('code') || ''))) {
      if (!permitted(role,'gate')) return notify('Este perfil no registra ingresos.');
      const code = String(values.get('code') || '');
      const reading = await update(draft => {
        const result = checkPass(draft,code);
        admitPass(draft,result,employees[role] || role);
        auditChange(draft,role,'gate','Control de ingreso · '+result.kind+' · '+result.name+' · '+result.result);
        return result;
      });
      render();
      document.querySelector('#access-form input')?.focus();
      notify(reading.name+' · '+reading.result);
    } else if (form.id === 'access-form') {
      if (!permitted(role,'gate')) return notify('Este perfil no registra ingresos.');
      const code = String(values.get('code') || '');
      const reading = await update(draft => {
        const result = checkAccess(draft,code);
        recordAccess(draft,result,employees[role] || role);
        auditChange(draft,role,'gate','Control de ingreso · '+result.person.name+' · '+result.result);
        return result;
      });
      render();
      document.querySelector('#access-form input')?.focus();
      notify(reading.person.name+' · '+reading.label+(reading.stale ? ' · Código de otro día: pedí el carnet actualizado.' : ''));
    }
    if (form.id === 'guest-form') {
      const pass = await update(draft => inviteGuest(draft,selected,Object.fromEntries(values)));
      render();
      notify('Pase generado para '+pass.name+'. Compartile el código QR.');
    }
    if (form.id === 'request-form') {
      await update(draft => openRequest(draft,selected,Object.fromEntries(values)));
      render();
      notify('Consulta enviada. Te avisamos cuando haya respuesta.');
    }
    if (form.id === 'application-form') {
      const application = await update(draft => submitApplication(draft,Object.fromEntries(values)));
      render();
      notify('Solicitud '+application.id+' enviada. Secretaría la revisa y te avisa.');
    }
    if (form.id === 'import-form') {
      if (!permitted(role,'import')) return notify('Solo Dirección puede importar el padrón.');
      const file = values.get('file');
      let text = String(values.get('text') || '');
      let name = '';
      if (file && file.size) {
        if (file.size > 3e6) return notify('El archivo supera los 3 MB de esta demostración.');
        text = await file.text();
        name = file.name;
      }
      if (!text.trim()) return notify('Elegí un archivo CSV o pegá las filas.');
      importDraft.text = text;
      importDraft.name = name;
      render();
      notify('Revisá el resultado en el paso 3 antes de importar.');
    }
    if (form.id === 'pay-form') {
      const ids = values.getAll('charge');
      const selectedCharges = current(state).charges.filter(item => ids.includes(item.id));
      if (!selectedCharges.length) return notify('Seleccioná al menos un cargo.');
      modal('Revisar pago demo','<p><strong>'+currency(total(selectedCharges))+'</strong> por '+selectedCharges.length+
        (selectedCharges.length === 1 ? ' cargo seleccionado' : ' cargos seleccionados')+
        '.</p><p>Se generará una orden pendiente de confirmación en la demo.</p>',(draft,memberId)=>{
          const order = startPaymentDemo(draft,memberId,ids);
          return {message:'Orden demo creada.',route:'pagos/'+encodeURIComponent(order.id)};
        },'Iniciar pago demo');
    }
    if (form.id === 'modal-form' && modalSubmit) {
      if (form.dataset.pending) return;
      form.dataset.pending = 'true';
      const feedback = form.querySelector('[data-modal-error]');
      feedback.hidden = true;
      try {
        const result = await modalSubmit(values);
        result?.afterSave?.();
        dialog.close();
        if (result?.route && selected === state.memberId && location.hash !== '#'+result.route) location.hash = '#'+result.route;
        else render();
        notify(result?.message || result);
      } catch (error) {
        feedback.textContent = error.message;
        feedback.hidden = false;
      } finally {
        delete form.dataset.pending;
      }
    }
    if (form.id === 'profile-form') {
      await update(draft=> {
        current(draft,selected).contact = {
          email:String(values.get('email')).trim(),
          phone:String(values.get('phone')).trim()
        };
      });
      render();
      notify('Datos de ejemplo guardados.');
    }
    if (form.id === 'preferences-form') {
      await update(draft=> {
        current(draft,selected).preferences = {news:values.has('news'),account:values.has('account')};
      });
      render();
      notify('Preferencias guardadas.');
    }
  } catch (error) {
    if (dialog.open) {
      let alert = form.querySelector('[role=alert]');
      if (!alert) {
        alert = document.createElement('p');
        alert.setAttribute('role','alert');
        form.querySelector('.actions').before(alert);
      }
      alert.textContent = error.message;
      return;
    }
    notify(error.message);
  }
});

let directoryTimer;
function refreshDirectory() {
  const box = document.querySelector('#member-list');
  if (box) box.innerHTML = memberDirectory(state,role);
}
document.addEventListener('input',event=>{
  if (!['find-member','find-status','find-order'].includes(event.target.id)) return;
  directoryView.query = document.querySelector('#find-member').value.trim();
  directoryView.filter = document.querySelector('#find-status').value;
  directoryView.sort = document.querySelector('#find-order').value;
  directoryView.limit = 50;
  clearTimeout(directoryTimer);
  directoryTimer = setTimeout(refreshDirectory, event.target.id === 'find-member' ? 140 : 0);
});

document.addEventListener('click', event => {
  const toggle = event.target.closest('[data-expand]');
  if (!toggle) return;
  const panel = document.getElementById(toggle.dataset.expand);
  if (!panel) return;
  const open = panel.hidden;
  panel.hidden = !open;
  toggle.setAttribute('aria-expanded',String(open));
  toggle.closest('.m-row')?.classList.toggle('open',open);
});

document.addEventListener('change', async event => {
  if (event.target.id === 'staff-role') {
    role = event.target.value;
    try { sessionStorage.setItem('profile',role); } catch {}
    render();
    notify('Perfil demo · '+(employees[role] || role));
  }
  if (event.target === memberSelect || event.target.id === 'counter-member') {
    const id = event.target.value;
    try {
      if (registry(state).some(member => member.id === id)) await update(draft => {draft.memberId = id;});
    } catch (error) {
      event.target.value = state.memberId;
      return notify(error.message);
    }
    if (dialog.open) dialog.close();
    const [page,detailId] = route();
    if (event.target === memberSelect && detailId && ['comprobantes','pagos'].includes(page)) location.hash = '#'+page;
    else render();
  }
  if (event.target.id === 'bulletin-segment') {
    const count = audience(state,event.target.value).length;
    document.querySelector('#bulletin-count').textContent = count+(count===1?' socio recibirá':' socios recibirán')+' este comunicado.';
  }
  if (event.target.id === 'facility') {
    facility = event.target.value;
    render();
    document.querySelector('#facility')?.focus();
  }
  if (event.target.name === 'charge') {
    const form = event.target.form;
    const ids = new FormData(form).getAll('charge');
    document.querySelector('#selection-total').textContent = currency(total(current(state).charges.filter(item=>ids.includes(item.id))));
  }
});

window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close();
  render(true);
});
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY) return;
  const previousMember = state.memberId;
  state = store.read() || makeDemo();
  if (registry(state).some(member => member.id === previousMember)) state.memberId = previousMember;
  if (dialog.open) dialog.close();
  render();
});
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
async function installApp() {
  if (installPrompt) {
    await installPrompt.prompt();
    installPrompt = null;
  } else if (document.documentElement.dataset.portable) {
    modal('Instalar Club Ciudad','<p>Para instalar la app, abrí la versión servida desde el proyecto en localhost o en un sitio HTTPS.</p>');
  } else if (matchMedia('(display-mode: standalone)').matches) {
    notify('El portal ya está abierto como aplicación.');
  } else {
    modal('Instalar Club Ciudad','<p>En iPhone, abrí Compartir en Safari y elegí Agregar a inicio. En Android o computadora, buscá Instalar aplicación en el menú del navegador.</p>');
  }
}
document.querySelector('#install').addEventListener('click', installApp);
setupViews(()=>registry(state),id=>openMember(id,'cuenta'));
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
if (!document.documentElement.dataset.portable && 'serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Modo sin conexión no disponible',error));
}
render();
