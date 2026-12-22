import {
  catalog, categories, csvCell, current, formatDay, memberOverview, normalized, offerNextSeat, referenceId, registry,
  roster, savePerson, shiftDay, today, total, waitlist
} from './domain.js';
import { fitness, holder } from './records.js';

/* 0.7.0 · Servicios al socio: altas online, invitados, eventos,
   consultas y reportes. Todo con datos ficticios y guardado en el estado local. */

const isoDay = value => /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value) &&
  new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value;
const personName = /^[\p{L}][\p{L}\p{M} .’'-]{1,79}$/u;
const cleanText = value => String(value ?? '').trim().replace(/\s+/g, ' ');
const nowStamp = () => new Date().toISOString();
const findPerson = (state, id) => registry(state).find(person => person.id === id);

function notifyMember(state, memberId, notice) {
  const account = current(state, memberId);
  if (!account) return;
  (account.inbox ??= []).unshift({at: nowStamp(), kind: 'cuenta', ...notice});
  account.inbox = account.inbox.slice(0, 80);
}

/* Solicitudes de alta online ------------------------------------------------ */

export function submitApplication(state, values, day = today()) {
  const name = cleanText(values.name);
  const email = cleanText(values.email).toLowerCase();
  const phone = cleanText(values.phone);
  const note = cleanText(values.note).slice(0, 300);
  if (!personName.test(name)) throw new Error('Escribí un nombre de ejemplo de 2 a 80 letras.');
  if (!Object.hasOwn(categories, values.plan)) throw new Error('Elegí una categoría.');
  if (!/^[^\s@<>]{1,64}@[^\s@<>]{1,120}\.[a-z]{2,12}$/.test(email)) throw new Error('Revisá el correo de contacto.');
  if (phone && !/^[0-9 +()-]{6,24}$/.test(phone)) throw new Error('Revisá el teléfono.');
  if (values.activity && !catalog(state).some(item => item.id === values.activity)) throw new Error('Elegí una actividad del listado.');
  const pending = (state.applications || []).filter(item => item.status === 'pendiente');
  if (pending.length >= 60) throw new Error('Hay muchas solicitudes pendientes. Probá más tarde.');
  if (pending.some(item => normalized(item.name) === normalized(name))) throw new Error('Ya hay una solicitud pendiente con ese nombre.');
  const family = values.family === 'on' ? holder(state) : '';
  const application = {id: referenceId('SOL-'), at: nowStamp(), day, name, plan: values.plan, email, phone,
    activity: values.activity || '', family, note, status: 'pendiente'};
  (state.applications ??= []).unshift(application);
  return application;
}

export function approveApplication(state, id, actor, expected) {
  const application = (state.applications || []).find(item => item.id === id);
  if (!application || application.status !== 'pendiente') throw new Error('La solicitud ya fue resuelta.');
  if (expected && JSON.stringify(expected) !== JSON.stringify(application)) throw new Error('La solicitud cambió. Volvé a abrirla.');
  const person = savePerson(state, {name: application.name, plan: application.plan, discount: '0', active: 'on'}, undefined);
  const account = current(state, person.id);
  account.contact = {email: application.email, phone: application.phone};
  account.history = [{at: nowStamp(), who: actor, text: 'Alta por solicitud online ' + application.id + ' · ' + application.plan}];
  const familyHead = application.family && findPerson(state, application.family);
  if (familyHead?.active && holder(state, familyHead.id) === familyHead.id) account.holder = familyHead.id;
  else account.holder = person.id;
  let enrolled = '';
  const activity = catalog(state).find(item => item.id === application.activity);
  if (activity && !activity.paused && (!activity.capacity || roster(state, activity.id).length < activity.capacity)) {
    account.enrollments.push(activity.id);
    enrolled = activity.title;
  }
  notifyMember(state, person.id, {id: 'bienvenida-' + person.id, title: 'Bienvenida al Club Ciudad',
    detail: 'Tu número de socio es ' + person.number + '. Ya podés ver tu carnet digital.', route: 'carnet'});
  Object.assign(application, {status: 'aprobada', decided: nowStamp(), by: actor, memberId: person.id, number: person.number, enrolled});
  return {person, enrolled};
}

export function rejectApplication(state, id, reason, actor) {
  const application = (state.applications || []).find(item => item.id === id);
  if (!application || application.status !== 'pendiente') throw new Error('La solicitud ya fue resuelta.');
  const text = cleanText(reason);
  if (text.length < 5 || text.length > 200) throw new Error('Escribí el motivo en 5 a 200 caracteres.');
  Object.assign(application, {status: 'rechazada', decided: nowStamp(), by: actor, reason: text});
  return application;
}

/* Pases de invitado --------------------------------------------------------- */

export const GUEST_LIMIT = 4;
export const guestToken = pass => 'CCBA-INV|' + pass.id;
export const ticketToken = ticket => 'CCBA-ENT|' + ticket.id;

export function familyGuests(state, memberId = state.memberId) {
  const head = holder(state, memberId);
  return registry(state).filter(person => holder(state, person.id) === head)
    .flatMap(person => (current(state, person.id).guests || []).map(pass => ({...pass, host: person})));
}

export function guestsLeft(state, memberId = state.memberId, day = today()) {
  const month = day.slice(0, 7);
  return Math.max(0, GUEST_LIMIT - familyGuests(state, memberId).filter(pass => pass.date.startsWith(month) && !pass.cancelled).length);
}

export function inviteGuest(state, memberId, values, day = today()) {
  const person = findPerson(state, memberId);
  if (!person?.active) throw new Error('El integrante está inactivo.');
  const account = current(state, memberId);
  if (account.charges.some(item => item.due < day)) throw new Error('Para invitar, regularizá primero la deuda vencida.');
  const name = cleanText(values.name);
  if (!personName.test(name)) throw new Error('Escribí el nombre del invitado (de ejemplo).');
  if (!isoDay(values.date) || values.date < day || values.date > shiftDay(day, 14)) throw new Error('Elegí una fecha dentro de las próximas dos semanas.');
  if (values.date.slice(0, 7) !== day.slice(0, 7) ? false : guestsLeft(state, memberId, day) <= 0) throw new Error('Ya usaste los ' + GUEST_LIMIT + ' pases de invitado del mes.');
  if (values.date.slice(0, 7) !== day.slice(0, 7) && guestsLeft(state, memberId, values.date) <= 0) throw new Error('Ya usaste los pases de invitado de ese mes.');
  const pass = {id: referenceId('INV-'), name, date: values.date, at: nowStamp(), used: null};
  (account.guests ??= []).unshift(pass);
  return pass;
}

export function cancelGuest(state, memberId, id) {
  const pass = (current(state, memberId).guests || []).find(item => item.id === id);
  if (!pass || pass.used || pass.cancelled) throw new Error('El pase ya no se puede cancelar.');
  pass.cancelled = nowStamp();
}

/* Eventos y entradas -------------------------------------------------------- */

export function eventCatalog(state, day = today()) {
  return state.events ?? [
    {id: 'ev-cena', title: 'Cena de fin de temporada', place: 'Salón principal', date: shiftDay(day, 9), time: '21:00', price: 18000, guestPrice: 22000, capacity: 120},
    {id: 'ev-padel', title: 'Torneo interno de pádel', place: 'Canchas de pádel', date: shiftDay(day, 16), time: '09:00', price: 6000, guestPrice: 8000, capacity: 32},
    {id: 'ev-muestra', title: 'Muestra anual de actividades', place: 'Polideportivo', date: shiftDay(day, 23), time: '17:00', price: 0, guestPrice: 0, capacity: 300}
  ];
}

export function eventTickets(state, eventId) {
  return registry(state).flatMap(person => (current(state, person.id).tickets || [])
    .filter(ticket => ticket.event === eventId && !ticket.cancelled).map(ticket => ({...ticket, buyer: person})));
}

export function buyTickets(state, memberId, eventId, values, day = today()) {
  const event = eventCatalog(state, day).find(item => item.id === eventId);
  if (!event) throw new Error('El evento ya no está disponible.');
  if (event.date < day) throw new Error('El evento ya pasó.');
  const person = findPerson(state, memberId);
  if (!person?.active) throw new Error('El integrante está inactivo.');
  const members = Number(values.members || 0);
  const guests = Number(values.guests || 0);
  if (![members, guests].every(Number.isInteger) || members < 0 || guests < 0 || members + guests < 1 || members + guests > 6) {
    throw new Error('Elegí entre 1 y 6 entradas.');
  }
  if (guests && !cleanText(values.guestNames)) throw new Error('Indicá a nombre de quién van las entradas de invitado.');
  if (eventTickets(state, eventId).length + members + guests > event.capacity) throw new Error('No quedan entradas suficientes.');
  state.events ??= eventCatalog(state, day);
  const account = current(state, memberId);
  const group = referenceId('');
  const amount = members * event.price + guests * event.guestPrice;
  const chargeId = amount ? 'evento-' + eventId + '-' + group : '';
  if (amount) account.charges.push({id: chargeId, label: 'Entradas · ' + event.title, amount, due: event.date < shiftDay(day, 8) ? event.date : shiftDay(day, 8)});
  const guestNames = cleanText(values.guestNames).split(/\s*,\s*/).filter(Boolean);
  const issued = [];
  for (let index = 0; index < members + guests; index++) {
    const guest = index >= members;
    issued.push({id: referenceId('ENT-'), event: eventId, kind: guest ? 'Invitado' : 'Socio',
      name: guest ? (guestNames[index - members] || 'Invitado de ' + person.name).slice(0, 80) : person.name,
      at: nowStamp(), used: null, charge: chargeId});
  }
  (account.tickets ??= []).unshift(...issued);
  return {tickets: issued, amount, event};
}

export function saveEvent(state, values, original, day = today()) {
  const items = eventCatalog(state, day);
  const previous = items.find(item => item.id === original?.id);
  if (original && JSON.stringify(original) !== JSON.stringify(previous)) throw new Error('El evento cambió. Volvé a abrirlo.');
  const event = {id: previous?.id || referenceId('ev-'), title: cleanText(values.title), place: cleanText(values.place), date: values.date, time: values.time,
    price: Number(values.price), guestPrice: Number(values.guestPrice), capacity: Number(values.capacity)};
  if (event.title.length < 3 || event.title.length > 70 || event.place.length < 3 || event.place.length > 60) throw new Error('Completá el nombre y el lugar.');
  if (!isoDay(event.date) || (!previous && event.date < day)) throw new Error('Elegí una fecha válida.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time)) throw new Error('Revisá el horario.');
  if (![event.price, event.guestPrice].every(value => Number.isSafeInteger(value) && value >= 0 && value <= 99999999)) throw new Error('Revisá los precios.');
  if (!Number.isSafeInteger(event.capacity) || event.capacity < 1 || event.capacity > 20000) throw new Error('Revisá el cupo.');
  if (previous && eventTickets(state, previous.id).length > event.capacity) throw new Error('El cupo no puede ser menor a las entradas emitidas.');
  state.events = previous ? items.map(item => item.id === previous.id ? event : item) : [...items, event];
  return event;
}

/* Control de ingreso de invitados y entradas ------------------------------- */

export function findPass(state, text) {
  const match = String(text || '').trim().toUpperCase().match(/^CCBA-(INV|ENT)\|([A-Z0-9-]{4,40})$/);
  if (!match) return null;
  const [, type, id] = match;
  for (const person of registry(state)) {
    const account = current(state, person.id);
    const list = type === 'INV' ? account.guests : account.tickets;
    const found = (list || []).find(item => item.id === id);
    if (found) return {type, item: found, host: person};
  }
  throw new Error('El código no corresponde a un pase ni a una entrada emitida.');
}

export function checkPass(state, text, day = today()) {
  const found = findPass(state, text);
  if (!found) return null;
  const {type, item, host} = found;
  const reasons = [];
  let title = '';
  if (type === 'INV') {
    title = 'Invitado de ' + host.name;
    if (item.cancelled) reasons.push('El pase fue cancelado por el socio.');
    if (item.date !== day) reasons.push('El pase es para el ' + formatDay(item.date) + '.');
  } else {
    const event = eventCatalog(state, day).find(entry => entry.id === item.event);
    title = (event?.title || 'Evento') + ' · ' + item.kind;
    if (item.cancelled) reasons.push('La entrada fue anulada.');
    if (event && event.date !== day) reasons.push('La entrada es para el ' + formatDay(event.date) + '.');
    if (item.charge && current(state, host.id).charges.some(charge => charge.id === item.charge)) reasons.push('La entrada figura pendiente de pago.');
  }
  if (item.used) reasons.push('Ya se registró el ingreso con este código.');
  const blocking = item.used || item.cancelled || reasons.some(text => /es para el/.test(text));
  return {kind: type === 'INV' ? 'invitado' : 'entrada', id: item.id, name: item.name, title, host,
    allowed: !reasons.length, tone: blocking ? 'late' : reasons.length ? 'warn' : 'ok',
    result: !reasons.length ? 'Habilitado' : blocking ? 'No habilitado' : 'Con observaciones', reasons};
}

export function admitPass(state, reading, actor, day = today()) {
  const account = current(state, reading.host.id);
  const list = reading.kind === 'invitado' ? account.guests : account.tickets;
  const item = list.find(entry => entry.id === reading.id);
  if (reading.tone !== 'late') item.used = nowStamp();
  state.accessLog ??= [];
  state.accessLog.unshift({at: nowStamp(), day, kind: reading.kind, member: reading.host.id, name: reading.name, number: reading.host.number,
    title: reading.title, reasons: reading.reasons, tone: reading.tone, result: reading.result, allowed: reading.allowed, actor});
  state.accessLog = state.accessLog.slice(0, 300);
}

/* Consultas y reclamos ------------------------------------------------------ */

export const requestTopics = ['Cuenta y pagos', 'Actividades', 'Instalaciones', 'Eventos', 'Sugerencia', 'Otro'];

export function openRequest(state, memberId, values) {
  const text = cleanText(values.text);
  if (!requestTopics.includes(values.topic)) throw new Error('Elegí un tema.');
  if (text.length < 10 || text.length > 600) throw new Error('Contanos tu consulta en 10 a 600 caracteres.');
  const open = (state.requests || []).filter(item => item.member === memberId && item.status !== 'resuelta');
  if (open.length >= 5) throw new Error('Tenés 5 consultas abiertas. Esperá una respuesta antes de sumar otra.');
  const request = {id: referenceId('CON-'), member: memberId, topic: values.topic, text, at: nowStamp(), status: 'abierta', replies: []};
  (state.requests ??= []).unshift(request);
  return request;
}

export function replyRequest(state, id, values, actor) {
  const request = (state.requests || []).find(item => item.id === id);
  if (!request || request.status === 'resuelta') throw new Error('La consulta ya está resuelta.');
  const text = cleanText(values.text);
  if (text.length < 5 || text.length > 600) throw new Error('Escribí la respuesta en 5 a 600 caracteres.');
  request.replies.push({at: nowStamp(), by: actor, text, staff: true});
  request.status = values.close === 'on' ? 'resuelta' : 'respondida';
  request.answered ??= request.replies.at(-1).at;
  notifyMember(state, request.member, {id: 'consulta-' + request.id + '-' + request.replies.length, title: 'Respuesta a tu consulta',
    detail: request.topic + ' · ' + text.slice(0, 140), route: 'consultas'});
  return request;
}

export function followUpRequest(state, memberId, id, values) {
  const request = (state.requests || []).find(item => item.id === id && item.member === memberId);
  if (!request || request.status === 'resuelta') throw new Error('La consulta ya está resuelta.');
  const text = cleanText(values.text);
  if (text.length < 2 || text.length > 600) throw new Error('Escribí tu mensaje.');
  request.replies.push({at: nowStamp(), by: findPerson(state, memberId)?.name || 'Socio', text, staff: false});
  request.status = 'abierta';
  return request;
}

export function requestStats(state) {
  const items = state.requests || [];
  const answered = items.filter(item => item.answered);
  const hours = answered.map(item => (new Date(item.answered) - new Date(item.at)) / 36e5);
  return {open: items.filter(item => item.status === 'abierta').length, total: items.length,
    responseHours: hours.length ? Math.round(hours.reduce((a, b) => a + b, 0) / hours.length) : null};
}

/* Reportes ------------------------------------------------------------------ */

const csv = (head, rows) => '﻿' + [head, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n');

export function rosterCsv(state) {
  return csv(['Socio', 'Nombre', 'Categoría', 'Estado', 'Titular', 'Apto médico', 'Saldo ARS', 'Vencido ARS', 'Actividades'],
    memberOverview(state).map(person => {
      const account = current(state, person.id);
      const head = findPerson(state, holder(state, person.id));
      const titles = catalog(state).filter(item => account.enrollments.includes(item.id)).map(item => item.title).join(' | ');
      return [person.number, person.name, person.plan, person.active ? 'Activo' : 'Baja', head?.name || '', fitness(account), person.balance, person.overdue, titles];
    }));
}

export function debtorsCsv(state, day = today()) {
  const rows = memberOverview(state).filter(person => person.overdue).map(person => {
    const oldest = current(state, person.id).charges.filter(item => item.due < day).map(item => item.due).sort()[0];
    const days = Math.round((new Date(day + 'T12:00:00Z') - new Date(oldest + 'T12:00:00Z')) / 864e5);
    return [person.number, person.name, person.plan, person.overdue, oldest, days, current(state, person.id).contact.email];
  }).sort((a, b) => b[3] - a[3]);
  return csv(['Socio', 'Nombre', 'Categoría', 'Vencido ARS', 'Vencimiento más antiguo', 'Días de atraso', 'Correo'], rows);
}

export function accessCsv(state) {
  return csv(['Fecha y hora', 'Tipo', 'Nombre', 'Socio', 'Resultado', 'Registró'],
    (state.accessLog || []).map(item => [item.at, item.kind || 'socio', item.name, item.number, item.result, item.actor || '']));
}

export function ticketsCsv(state) {
  const rows = eventCatalog(state).flatMap(event => eventTickets(state, event.id)
    .map(ticket => [event.title, event.date, ticket.id, ticket.kind, ticket.name, ticket.buyer.number, ticket.used ? 'Ingresó' : 'Pendiente']));
  return csv(['Evento', 'Fecha', 'Entrada', 'Tipo', 'Nombre', 'Socio comprador', 'Ingreso'], rows);
}

export function applicationsCsv(state) {
  return csv(['Solicitud', 'Fecha', 'Nombre', 'Categoría', 'Estado', 'Socio asignado', 'Motivo'],
    (state.applications || []).map(item => [item.id, item.day, item.name, item.plan, item.status, item.number || '', item.reason || '']));
}

/* Ejemplos para la demo ----------------------------------------------------- */

export function seedServiceSamples(state, day = today()) {
  if (state.sampleServices) throw new Error('Los ejemplos de servicios ya están cargados.');
  let seed = 7120;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const people = registry(state).filter(person => person.active);
  const activities = catalog(state);
  // Una actividad completa con lista de espera.
  const busiest = activities.map(item => ({item, count: roster(state, item.id).length})).sort((a, b) => b.count - a.count)[0];
  if (busiest?.count) {
    state.catalog = activities.map(item => item.id === busiest.item.id ? {...item, capacity: busiest.count} : {...item, capacity: item.capacity ?? Math.max(20, roster(state, item.id).length + 6)});
    const outside = people.filter(person => !current(state, person.id).enrollments.includes(busiest.item.id));
    const waiting = outside.filter(person => person.id === 'leo').concat(outside.filter(person => person.id !== 'leo').slice(-2));
    state.waitlists ??= {};
    state.waitlists[busiest.item.id] = waiting.map((person, index) => ({member: person.id, since: shiftDay(day, -6 + index * 2), offered: null}));
  }
  // Solicitudes de alta pendientes.
  const applicants = [['Lucía Paredes', 'General', 'natacion'], ['Tomás Quiroga', 'Juvenil', 'voley'], ['Emma Villalba', 'Infantil', '']];
  state.applications ??= [];
  applicants.forEach(([name, plan, activity], index) => {
    state.applications.push({id: 'SOL-DEMO-' + (index + 1), at: new Date(Date.parse(day + 'T13:00:00Z') - index * 864e5).toISOString(), day: shiftDay(day, -index),
      name, plan, email: name.split(' ')[0].toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') + '.solicitud@example.test', phone: '11 0000-90' + (10 + index),
      activity: activities.some(item => item.id === activity) ? activity : '', family: '', note: 'Solicitud de ejemplo.', status: 'pendiente'});
  });
  // Consultas de socios.
  const topics = [['Cuenta y pagos', 'No veo reflejado el pago por transferencia que hice la semana pasada.'],
    ['Instalaciones', 'La luz de la cancha de pádel 2 se corta a mitad del turno de la noche.'],
    ['Actividades', '¿Hay horarios de natación para adultos los sábados por la mañana?'],
    ['Sugerencia', 'Estaría bueno poder pagar la cuota de toda la familia en un solo paso.']];
  state.requests ??= [];
  topics.forEach(([topic, text], index) => {
    const person = people[(index * 7 + 3) % people.length];
    const at = new Date(Date.parse(day + 'T12:00:00Z') - (index + 1) * 26 * 36e5).toISOString();
    const replies = index >= 2 ? [{at: new Date(Date.parse(at) + (5 + index) * 36e5).toISOString(), by: 'Secretaría · Martín', staff: true,
      text: index === 2 ? 'Por ahora no, pero lo estamos evaluando para la próxima temporada.' : '¡Gracias por la idea! La sumamos a las mejoras del portal.'}] : [];
    state.requests.push({id: 'CON-DEMO-' + (index + 1), member: person.id, topic, text, at, status: index === 3 ? 'resuelta' : index === 2 ? 'respondida' : 'abierta',
      replies, answered: replies[0]?.at});
  });
  // Entradas vendidas para los eventos.
  state.events ??= eventCatalog(state, day);
  for (const event of state.events) {
    const buyers = people.filter(() => rand() < (event.price ? .22 : .35));
    for (const person of buyers) {
      const account = current(state, person.id);
      const count = 1 + Math.floor(rand() * 3);
      for (let index = 0; index < count && eventTickets(state, event.id).length < event.capacity; index++) {
        (account.tickets ??= []).push({id: 'ENT-DEMO-' + event.id.slice(3).toUpperCase() + '-' + person.number.slice(5) + '-' + index, event: event.id,
          kind: index ? 'Invitado' : 'Socio', name: index ? 'Invitado de ' + person.name : person.name, at: new Date(Date.parse(day + 'T12:00:00Z') - index * 36e5).toISOString(), used: null, charge: ''});
      }
    }
  }
  state.sampleServices = {loaded: day};
  for (const item of activities) if (waitlist(state, item.id).length) offerNextSeat(state, item.id, day);
  return {applications: applicants.length, requests: topics.length};
}

export function servicesSummary(state, day = today()) {
  const month = day.slice(0, 7);
  const upcoming = eventCatalog(state, day).filter(event => event.date >= day);
  const sold = upcoming.reduce((sum, event) => sum + eventTickets(state, event.id).length, 0);
  const revenue = registry(state).flatMap(person => current(state, person.id).charges.concat(current(state, person.id).receipts.flatMap(item => item.items)))
    .filter(item => String(item.id || '').startsWith('evento-')).reduce((sum, item) => sum + item.amount, 0);
  const guests = registry(state).flatMap(person => current(state, person.id).guests || []).filter(pass => pass.date.startsWith(month) && !pass.cancelled).length;
  return {
    pendingApplications: (state.applications || []).filter(item => item.status === 'pendiente').length,
    requests: requestStats(state), sold, revenue, upcoming: upcoming.length, guests,
    waiting: catalog(state).reduce((sum, activity) => sum + waitlist(state, activity.id).length, 0),
    debit: registry(state).filter(person => person.active && current(state, person.id).debit).length
  };
}

