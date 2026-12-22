import { activities, members } from './data.js';

export const STORAGE_KEY = 'ccba-portal-demo-v1';
export const currency = value => new Intl.NumberFormat('es-AR', {
  style:'currency', currency:'ARS', maximumFractionDigits:0
}).format(value);

const localDay = new Intl.DateTimeFormat('en-CA', {
  timeZone:'America/Argentina/Buenos_Aires', year:'numeric', month:'2-digit', day:'2-digit'
});
const displayDay = new Intl.DateTimeFormat('es-AR', {
  timeZone:'UTC', day:'numeric', month:'long', year:'numeric'
});
export const formatDay = day => displayDay.format(new Date(day + 'T12:00:00Z'));
export const today = () => localDay.format(new Date());
export function shiftDay(day, amount) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0,10);
}
export const facilities = [
  {key:'tenis', name:'Cancha de tenis 2', sport:'Tenis', times:[['18:00','19:00'],['08:00','09:00'],['09:00','10:00'],['17:00','18:00'],['19:00','20:00']]},
  {key:'padel', name:'Cancha de pádel 1', sport:'Pádel', times:[['19:30','20:30'],['10:00','11:00'],['18:30','19:30'],['20:30','21:30']]},
  {key:'tenis1', name:'Cancha de tenis 1', sport:'Tenis', times:[['08:00','09:00'],['10:00','11:00'],['18:00','19:00'],['19:00','20:00']]},
  {key:'padel2', name:'Cancha de pádel 2', sport:'Pádel', times:[['17:30','18:30'],['19:30','20:30'],['21:30','22:30']]},
  {key:'futbol5', name:'Fútbol 5 · Cancha A', sport:'Fútbol', times:[['19:00','20:00'],['20:00','21:00'],['21:00','22:00']]}
];
export function makeSlots(day = today(), days = 7) {
  return Array.from({length:days}, (_, index) => {
    const date = shiftDay(day, index + 1);
    return facilities.flatMap(place => place.times.map(([time,end], order) => ({
      id: date + '-' + place.key + (order ? '-' + time.replace(':','') : ''), date, facility:place.name, sport:place.sport, time, end
    })));
  }).flat();
}
export function makeDemo(day = today()) {
  const due = shiftDay(day, 8);
  return {
    version:1, memberId:'ana',
    accounts:{
      ana:{
        contact:{email:'ana@example.test', phone:'11 0000-1042'},
        charges:[{id:'ana-cuota', label:'Cuota social', amount:24500, due}, {id:activityChargeId('tenis',day),label:'Tenis recreativo',amount:16000,due}],
        receipts:[{id:'DEMO-H1042', date:shiftDay(day,-24), items:[{label:'Cuota social del período anterior',amount:24500}]}],
        enrollments:['tenis'], reservations:[], debit:false, read:[], saved:[], preferences:{news:true, account:true}
      },
      leo:{
        contact:{email:'familia@example.test', phone:'11 0000-1043'},
        charges:[{id:'leo-cuota',label:'Cuota juvenil',amount:14500,due}],
        receipts:[], enrollments:['voley'], reservations:[], debit:false, read:[], saved:[], preferences:{news:true, account:true}
      }
    }
  };
}
export function readStored(storage) {
  try {
    const state = JSON.parse(storage.getItem(STORAGE_KEY));
    if (state?.version === 1 && registry(state).some(member => member.id === state.memberId) &&
      registry(state).every(({id}) => {
        const account = state.accounts?.[id];
        return account && ['charges','receipts','enrollments','reservations','read','saved'].every(field => Array.isArray(account[field]))
          && (account.paymentOrders === undefined || Array.isArray(account.paymentOrders))
          && typeof account.contact?.email === 'string' && typeof account.contact?.phone === 'string'
          && typeof account.preferences?.news === 'boolean' && typeof account.preferences?.account === 'boolean';
      })) return state;
  } catch { /* Storage can be absent or blocked. */ }
  return null;
}

export const total = entries => entries.reduce((sum, entry) => sum + entry.amount, 0);
export const current = (state, id = state.memberId) => state.accounts[id];

export const referenceId = prefix => prefix + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(6)),
  byte => byte.toString(16).padStart(2,'0')).join('').toUpperCase();

function selectCharges(account, chargeIds) {
  const ids = new Set(chargeIds);
  const items = account.charges.filter(item => ids.has(item.id));
  if (!ids.size || items.length !== ids.size) throw new Error('La selección cambió. Revisá los cargos pendientes.');
  return items;
}

export const paymentOrders = account => account.paymentOrders ?? [];

export function chargesInPayment(account) {
  return new Set(paymentOrders(account)
    .filter(order => order.status === 'pending')
    .flatMap(order => order.items.map(item => item.id)));
}

export function startPaymentDemo(state, memberId, chargeIds, {day = today(), reference} = {}) {
  const account = current(state, memberId);
  const items = selectCharges(account,chargeIds);
  const locked = chargesInPayment(account);
  if (items.some(item => locked.has(item.id))) throw new Error('Ya hay un pago pendiente para alguno de esos cargos.');
  const order = {id:reference || referenceId('ORD-DEMO-'),date:day,status:'pending',items:structuredClone(items)};
  account.paymentOrders = [order,...paymentOrders(account)];
  return order;
}

export function finishPaymentDemo(state, memberId, orderId, outcome, {day = today(), receiptReference} = {}) {
  if (!['approved','rejected','cancelled'].includes(outcome)) throw new Error('Resultado de pago desconocido.');
  const account = current(state,memberId);
  const order = paymentOrders(account).find(item => item.id === orderId);
  if (!order) throw new Error('La operación no está disponible para este integrante.');
  if (order.status === outcome) return order;
  if (order.status !== 'pending') throw new Error('La operación ya está cerrada.');
  if (outcome === 'approved') {
    const items = selectCharges(account,order.items.map(item => item.id));
    if (items.some(item => !order.items.some(original => original.id === item.id && original.amount === item.amount))) {
      throw new Error('El importe cambió. Cancelá esta operación y volvé a elegir los cargos.');
    }
    order.receiptId = recordPayment(account,items,day,receiptReference).id;
  }
  order.status = outcome;
  return order;
}

function recordPayment(account, items, day, reference) {
  const receipt = {id:reference || referenceId('DEMO-'),date:day,items};
  const ids = new Set(items.map(item => item.id));
  account.charges = account.charges.filter(item => !ids.has(item.id));
  account.receipts.unshift(receipt);
  return receipt;
}

export function payDemo(state, memberId, chargeIds, {day = today(), reference} = {}) {
  const account = current(state,memberId);
  const items = selectCharges(account,chargeIds);
  const locked = chargesInPayment(account);
  if (items.some(item => locked.has(item.id))) throw new Error('Ya hay un pago pendiente para alguno de esos cargos.');
  return recordPayment(account,items,day,reference);
}

export function isSlotOccupied(state, slotId) {
  return Object.values(state.accounts).some(account => account.reservations.some(booking => booking.id === slotId));
}
export function reserveDemo(state, memberId, slotId, guest, day = today()) {
  if (!registry(state).some(item=>item.id===memberId && item.active)) throw new Error('El integrante está inactivo.');
  const slot = makeSlots(day).find(item => item.id === slotId);
  if (!slot || isSlotOccupied(state, slotId)) throw new Error('Ese turno ya no está disponible.');
  const block = (state.courtBlocks || []).find(item =>
    item.active && item.facility === slot.facility && item.date === slot.date && item.start < slot.end && slot.time < item.end
  );
  if (block) throw new Error('La cancha está bloqueada: ' + block.reason + '.');
  const account = current(state, memberId);
  if (account.charges.some(item => item.due < day)) throw new Error('Para reservar, regularizá primero la deuda vencida.');
  if (account.reservations.some(item => item.date === slot.date && item.time < slot.end && slot.time < item.end)) {
    throw new Error('Ese horario coincide con un turno que ya tenés.');
  }
  const reservation = {...slot, guest:String(guest || '').trim().slice(0,60)};
  account.reservations.push(reservation);
  return reservation;
}
export function cancelReservation(state, memberId, slotId, day = today()) {
  const account = current(state, memberId);
  const found = account.reservations.find(item => item.id === slotId && item.date > day);
  if (!found) throw new Error('Ese turno ya no admite cancelación.');
  account.reservations = account.reservations.filter(item => item.id !== slotId);
}

const activityChargeId = (id, day) => 'actividad-' + id + '-' + day.slice(0,7);

export function activityPaymentStatus(account, id, day = today()) {
  const key = activityChargeId(id,day);
  if (account.charges.some(charge => charge.id === key)) return 'pending';
  if (account.plans?.some(plan => plan.source.some(item => item.id === key))) return 'financed';
  if (account.receipts.some(receipt => receipt.items.some(item => item.id === key))) return 'paid';
  return 'new';
}

export function addActivityCharge(account, id, day = today(), items = activities) {
  const activity = items.find(item => item.id === id);
  if (!activity || !account.enrollments.includes(id)) throw new Error('La actividad requiere una inscripción activa.');
  if (activityPaymentStatus(account,id,day) !== 'new') throw new Error('El arancel ya está registrado para este período.');
  account.charges.push({id:activityChargeId(id,day),label:activity.title,amount:activity.fee,due:shiftDay(day,8)});
}

export function toggleEnrollment(account, id, items = activities) {
  if (!items.some(activity => activity.id === id)) throw new Error('Actividad no disponible.');
  if (account.enrollments.includes(id)) {
    account.enrollments = account.enrollments.filter(value => value !== id);
    return false;
  }
  account.enrollments.push(id);
  return true;
}

export function normalized(text) {
  return String(text).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('es-AR').trim();
}
export function matches(query, ...fields) {
  return normalized(query).split(/\s+/).every(word => normalized(fields.join(' ')).includes(word));
}
export function csvCell(value) {
  const text = String(value ?? '').replaceAll('"','""');
  return '"' + (typeof value === 'string' && /^[=+@-]/.test(text) ? "'" : '') + text + '"';
}
export function receiptCsv(receipts) {
  return '\ufeff' + [['Comprobante','Fecha','Concepto','Importe ARS'],
    ...receipts.flatMap(receipt => receipt.items.map(item => [receipt.id,receipt.date,item.label,item.amount]))
  ].map(row => row.map(csvCell).join(';')).join('\r\n');
}
export function calendarFile(booking, now = new Date()) {
  const moment = (date, time) => new Date(date + 'T' + time + ':00-03:00').toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Club Ciudad//Portal Demo//ES',
    'BEGIN:VEVENT','UID:' + booking.id + '@demo.clubciudad',
    'DTSTAMP:' + now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),
    'DTSTART:' + moment(booking.date,booking.time),
    'DTEND:' + moment(booking.date,booking.end),
    'SUMMARY:Turno demo · ' + booking.facility,
    'LOCATION:Club Ciudad de Buenos Aires',
    'DESCRIPTION:Evento de demostración.',
    'END:VEVENT','END:VCALENDAR',''
  ].join('\r\n');
}

export const catalog = state => state.catalog ?? activities;
export const roster = (state,id) => registry(state).filter(member => current(state,member.id).enrollments.includes(id));

export function saveActivity(state,values,original) {
  const items = catalog(state);
  const id = original?.id || referenceId('act-');
  const previous = items.find(item => item.id === id);
  if (JSON.stringify(original) !== JSON.stringify(previous)) throw new Error('La actividad cambió. Revisá la ficha actualizada.');
  const item = {id,title:values.title.trim(),category:values.category.trim(),schedule:values.schedule.trim(),
    fee:Number(values.fee),capacity:Number(values.capacity),paused:values.paused === 'on'};
  if (!item.title || !item.category || !item.schedule || item.title.length > 65 || item.category.length > 40 || item.schedule.length > 100) {
    throw new Error('Completá el nombre, la categoría y el horario.');
  }
  if (!Number.isSafeInteger(item.fee) || item.fee < 1 || item.fee > 99999999 ||
      !Number.isSafeInteger(item.capacity) || item.capacity < 1 || item.capacity > 9999) throw new Error('Revisá arancel y cupo.');
  if (roster(state,id).length + heldSeats(state,id,'') > item.capacity) throw new Error('El cupo debe incluir a todos los inscriptos actuales.');
  if (items.some(other => other.id !== id && normalized(other.title) === normalized(item.title))) throw new Error('Ya existe una actividad con ese nombre.');
  state.catalog = previous ? items.map(other => other.id === id ? item : other) : [...items,item];
  offerNextSeat(state,id);
  return item;
}

export function enrollMember(state,memberId,id,expected,charge=false) {
  const account = current(state,memberId);
  const activity = catalog(state).find(item=>item.id === id);
  if (!activity || account.enrollments.includes(id) !== expected) throw new Error('La inscripción cambió. Revisá la ficha.');
  if (!expected && !registry(state).some(item=>item.id===memberId && item.active)) throw new Error('El integrante está inactivo.');
  if (!expected && (activity.paused || seatsLeft(state,id,memberId) <= 0)) throw new Error('Inscripción cerrada o sin vacantes.');
  const enrolled = toggleEnrollment(account,id,catalog(state));
  if (enrolled && charge && activityPaymentStatus(account,id) === 'new') addActivityCharge(account,id,today(),catalog(state));
  if (enrolled && state.waitlists?.[id]) state.waitlists[id] = state.waitlists[id].filter(entry=>entry.member!==memberId);
  if (!enrolled) offerNextSeat(state,id);
  return enrolled;
}

/* Lista de espera: la vacante liberada se ofrece por 48 horas al primero de la fila */
export const waitlist = (state,id) => state.waitlists?.[id] ?? [];
const heldSeats = (state,id,memberId) => waitlist(state,id).filter(entry=>entry.offered && entry.member!==memberId).length;
export function seatsLeft(state,id,memberId = '') {
  const activity = catalog(state).find(item=>item.id===id);
  if (!activity) return 0;
  if (!activity.capacity) return Infinity;
  return Math.max(0,activity.capacity - roster(state,id).length - heldSeats(state,id,memberId));
}
export function joinWaitlist(state,memberId,id,day = today()) {
  const activity = catalog(state).find(item=>item.id===id);
  if (!activity) throw new Error('Actividad no disponible.');
  if (!registry(state).some(person=>person.id===memberId && person.active)) throw new Error('El integrante está inactivo.');
  if (current(state,memberId).enrollments.includes(id)) throw new Error('Ya figura inscripto en la actividad.');
  if (waitlist(state,id).some(entry=>entry.member===memberId)) throw new Error('Ya está anotado en la lista de espera.');
  if (!activity.paused && seatsLeft(state,id,memberId) > 0) throw new Error('Hay vacantes: podés inscribirte directamente.');
  state.waitlists ??= {};
  (state.waitlists[id] ??= []).push({member:memberId,since:day,offered:null});
  return state.waitlists[id].length;
}
export function leaveWaitlist(state,memberId,id,day = today()) {
  if (!waitlist(state,id).some(entry=>entry.member===memberId)) throw new Error('No figura en la lista de espera.');
  state.waitlists[id] = waitlist(state,id).filter(entry=>entry.member!==memberId);
  offerNextSeat(state,id,day);
}
export function offerNextSeat(state,id,day = today()) {
  const activity = catalog(state).find(item=>item.id===id);
  const offered = [];
  if (!activity || activity.paused || !state.waitlists?.[id]) return offered;
  state.waitlists[id] = state.waitlists[id].filter(entry=>!entry.offered || entry.offered >= shiftDay(day,-2));
  for (const entry of state.waitlists[id]) {
    if (seatsLeft(state,id) <= 0) break;
    if (entry.offered || !registry(state).some(person=>person.id===entry.member && person.active)) continue;
    entry.offered = day;
    const account = current(state,entry.member);
    (account.inbox ??= []).unshift({id:'vacante-'+id+'-'+day,title:'Se liberó un lugar en '+activity.title,
      detail:'Confirmalo desde Actividades hasta el '+formatDay(shiftDay(day,2))+'.',at:new Date().toISOString(),kind:'cuenta',route:'actividades'});
    offered.push(entry.member);
  }
  return offered;
}

export function registerCounterPayment(state,memberId,ids,method,reference,amount,shiftId = state.shift?.id) {
  if (!state.shift || state.shift.id !== shiftId) throw new Error('Abrí la caja o revisá el turno actual.');
  if (!['Efectivo','Transferencia','Tarjeta en caja'].includes(method)) throw new Error('Elegí el medio de pago.');
  const code = reference.trim().toUpperCase();
  if (method !== 'Efectivo' && !code) throw new Error('Falta la referencia de la operación.');
  if (code && !/^[A-Z0-9][A-Z0-9._/-]{0,49}$/.test(code)) throw new Error('Revisá la referencia de la operación.');
  if (code && Object.values(state.accounts).some(account=>account.receipts.some(receipt=>receipt.counter?.reference === code && receipt.counter.method === method))) {
    throw new Error('La referencia ya fue registrada para ese medio de pago.');
  }
  const items = selectCharges(current(state,memberId),ids);
  if (total(items) !== amount) throw new Error('El importe cambió. Revisá los cargos.');
  const receipt = payDemo(state,memberId,ids);
  receipt.counter = {method,reference:code,shiftId,operator:state.shift.operator};
  return receipt;
}

export function openCounter(state,operator,float) {
  if (state.shift) throw new Error('Ya hay una caja abierta.');
  if (!operator.trim() || operator.length > 45) throw new Error('Indicá el responsable del turno.');
  if (!Number.isSafeInteger(float) || float < 0 || float > 999999999) throw new Error('Revisá el fondo inicial.');
  state.shift = {id:referenceId('CAJA-'),operator:operator.trim(),float,opened:new Date().toISOString()};
}

export function counterTotals(state) {
  const shift = state.shift;
  if (!shift) return null;
  const receipts = Object.values(state.accounts).flatMap(account=>account.receipts)
    .filter(receipt=>receipt.counter?.shiftId === shift.id);
  const byMethod = method => receipts.filter(item=>item.counter.method === method)
    .reduce((sum,item)=>sum+total(item.items),0);
  const cash = byMethod('Efectivo');
  const bank = byMethod('Transferencia');
  const card = byMethod('Tarjeta en caja');
  return {...shift,cash,bank,card,expected:shift.float+cash,gross:cash+bank+card,count:receipts.length};
}

export function closeCounter(state,preview,counted,note) {
  const snapshot = counterTotals(state);
  if (!snapshot || JSON.stringify(snapshot)!==JSON.stringify(preview)) throw new Error('El turno cambió. Volvé a revisar la caja.');
  if (!Number.isSafeInteger(counted) || counted < 0) throw new Error('Revisá el efectivo contado.');
  const difference = counted - snapshot.expected;
  if (difference && !note.trim()) throw new Error('Explicá la diferencia para registrar el cierre.');
  state.shiftHistory ??= [];
  state.shiftHistory.unshift({...snapshot,counted,difference,note:note.trim().slice(0,180),closed:new Date().toISOString()});
  state.shift = null;
}

export function memberOverview(state) {
  return registry(state).map(member=>{
    const account = current(state,member.id);
    const due = account.charges.map(charge=>charge.due).sort()[0];
    const balance = total(account.charges);
    return {...member,balance,due,overdue:account.charges.filter(charge=>charge.due < today())
      .reduce((sum,item)=>sum+item.amount,0),enrolled:account.enrollments.length};
  });
}

export function balancesCsv(state) {
  const rows = memberOverview(state).map(person=>[
    csvCell(person.number),
    csvCell(person.name),
    person.balance,
    person.overdue,
    csvCell(person.due || ''),
    person.enrolled
  ]);
  return '\ufeffSocio;Nombre;Saldo ARS;Vencido ARS;Primer vencimiento;Inscripciones\r\n'+rows.map(row=>row.join(';')).join('\r\n');
}

export const categories = {General:24500,Juvenil:14500,Infantil:9500};
/* Próximo número de socio libre: sigue al más alto, aunque haya importaciones o padrones de ejemplo */
export function nextMemberNumber(people) {
  return people.reduce((top,person)=>Math.max(top,Number(/^DEMO-(\d+)$/.exec(person.number)?.[1] || 0)),1041+people.length)+1;
}
export function registry(state) {
  return state.registry ?? members.map(member=>({...member,plan:member.id==='ana'?'General':'Juvenil',discount:0,active:true}));
}

export function savePerson(state,values,previous) {
  const people = registry(state);
  const existing = people.find(person=>person.id===previous?.id);
  if (JSON.stringify(existing)!==JSON.stringify(previous)) throw new Error('La ficha cambió. Volvé a abrirla.');
  const name = values.name.trim().replace(/\s+/g,' ');
  const discount = Number(values.discount);
  if (!/^[\p{L}][\p{L}\p{M} .’'-]{1,79}$/u.test(name)) throw new Error('Usá un nombre de ejemplo de 2 a 80 caracteres.');
  if (!Object.hasOwn(categories,values.plan) || !Number.isInteger(discount) || discount<0 || discount>100) throw new Error('Revisá la categoría y el porcentaje.');
  const active = values.active==='on';
  if (!active && (!existing || (current(state,existing.id).holder || 'ana') === existing.id)) {
    throw new Error('Los titulares y las altas nuevas deben estar activos.');
  }
  const person = {id:existing?.id || referenceId('socio-'),name,plan:values.plan,category:values.plan,
    number:existing?.number || 'DEMO-'+nextMemberNumber(people),discount,active};
  if (existing) {
    if (!active && existing.active) {
      const account = current(state,person.id);
      if (account.enrollments.length || account.reservations.some(slot=>slot.date>=today()) || chargesInPayment(account).size) {
        throw new Error('Antes de dar de baja, resolvé las inscripciones, reservas y pagos en proceso.');
      }
    }
    state.registry = people.map(item=>item.id===person.id?person:item);
  } else {
    state.registry = [...people,person];
    state.accounts[person.id] = {contact:{email:'',phone:''},charges:[],receipts:[],enrollments:[],reservations:[],
      debit:false,read:[],saved:[],preferences:{news:true,account:true}};
  }
  return person;
}

export const employees = {
  direccion:'Dirección · Sofía',
  secretaria:'Secretaría · Martín',
  caja:'Caja · Valentina',
  tesoreria:'Tesorería · Pablo',
  consulta:'Consulta · Elena'
};
export function configureStaff(state) {
  for (const key of Object.keys(employees)) if (key.startsWith('emp-')) { delete employees[key]; delete rights[key]; }
  for (const [key, profile] of Object.entries(state.staff || {})) {
    if (/^emp-[a-f0-9-]+$/.test(key) && !profile.disabled) {
      employees[key] = profile.name;
      rights[key] = profile.rights;
    }
  }
}
const rights = {
  secretaria:['notice','record','gate','person','edit-activity','staff-add','staff-remove','staff-charge','applications','requests','events','reports','collections'],
  caja:['start-shift','end-shift','counter-payment'],
  tesoreria:['plan','review','close-batch','issue-dues','ledger-csv','balances','reports','collections','late-fees','adjust','debits','expenses'],
  consulta:[]
};
export function permitted(role,operation) {
  return role==='direccion' || rights[role]?.includes(operation) === true;
}

export function auditChange(state,role,operation,description) {
  if (!permitted(role,operation)) throw new Error('Tu perfil de demostración no permite esta operación.');
  state.audit ??= [];
  state.audit.unshift({at:new Date().toISOString(),actor:employees[role] || role,operation,description});
}
