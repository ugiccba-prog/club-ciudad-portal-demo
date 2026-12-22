import { categories, catalog, current, makeSlots, registry, shiftDay, today, total } from './domain.js';
import { gate, fitness } from './records.js';
import { qrcode } from './qr.js';

/* Carnet digital ------------------------------------------------------------ */

export function memberToken(person, day = today()) {
  return 'CCBA|' + person.number + '|' + day;
}

export function parseMemberCode(text) {
  const value = String(text || '').trim().toUpperCase();
  const token = value.match(/^CCBA\|([A-Z0-9-]{3,24})\|(20\d\d-\d\d-\d\d)$/);
  if (token) return {number: token[1], issued: token[2]};
  if (/^[A-Z0-9-]{3,24}$/.test(value)) return {number: value, issued: null};
  return null;
}

export function qrSvg(text, label = 'Código QR del carnet') {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let path = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) if (code.isDark(r, c)) path += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
  }
  const box = size + 8;
  return '<svg class="qr" viewBox="0 0 ' + box + ' ' + box + '" role="img" aria-label="' + label + '" shape-rendering="crispEdges">' +
    '<rect width="' + box + '" height="' + box + '" fill="#fff"/><path fill="#0c2441" d="' + path + '"/></svg>';
}

const standingLabels = {
  'Habilitado': ['Al día · Habilitado', 'ok'],
  'Revisar deuda': ['Con deuda vencida', 'late'],
  'Revisar apto': ['Apto médico a revisar', 'warn'],
  'Documentación pendiente': ['Documentación pendiente', 'warn'],
  'Bloqueo administrativo': ['Ingreso bloqueado', 'late'],
  'Baja': ['Socio dado de baja', 'late']
};

export function standing(state, person, day = today()) {
  const result = gate(state, person, day);
  const [label, tone] = standingLabels[result] || [result, 'warn'];
  return {result, label, tone, allowed: result === 'Habilitado'};
}

export function checkAccess(state, text, day = today()) {
  const parsed = parseMemberCode(text);
  if (!parsed) throw new Error('Ingresá un número de socio o leé el código del carnet.');
  const person = registry(state).find(item => item.number.toUpperCase() === parsed.number);
  if (!person) throw new Error('No encontramos un socio con ese número.');
  const reading = standing(state, person, day);
  const stale = parsed.issued && parsed.issued !== day;
  return {person, ...reading, stale, reasons: accessReasons(state, person, day)};
}

export function accessReasons(state, person, day = today()) {
  const account = current(state, person.id);
  const reasons = [];
  if (!person.active) reasons.push('El socio figura dado de baja.');
  if (account.blocked) reasons.push('Tiene un bloqueo administrativo vigente.');
  if (!account.docs) reasons.push('Falta verificar la documentación.');
  const fit = fitness(account, day);
  if (fit !== 'Vigente') reasons.push('Apto médico: ' + fit.toLowerCase() + '.');
  const overdue = total(account.charges.filter(item => item.due < day));
  if (overdue) reasons.push('Deuda vencida de $ ' + overdue.toLocaleString('es-AR') + '.');
  return reasons;
}

export function recordAccess(state, reading, actor, day = today()) {
  state.accessLog ??= [];
  state.accessLog.unshift({at: new Date().toISOString(), day, member: reading.person.id, name: reading.person.name,
    number: reading.person.number, result: reading.result, allowed: reading.allowed, actor});
  state.accessLog = state.accessLog.slice(0, 300);
}

/* Comunicados segmentados --------------------------------------------------- */

export function segments(state) {
  return [
    ['todos', 'Todos los socios activos'],
    ['saldo', 'Socios con saldo pendiente'],
    ['vencido', 'Socios con deuda vencida'],
    ['apto', 'Socios con apto médico a revisar'],
    ...Object.keys(categories).map(plan => ['categoria:' + plan, 'Categoría ' + plan]),
    ...catalog(state).map(item => ['actividad:' + item.id, 'Actividad · ' + item.title])
  ];
}

export function audience(state, segment, day = today()) {
  const [kind, value] = String(segment).split(':');
  return registry(state).filter(person => person.active).filter(person => {
    const account = current(state, person.id);
    if (kind === 'todos') return true;
    if (kind === 'saldo') return account.charges.length > 0;
    if (kind === 'vencido') return account.charges.some(item => item.due < day);
    if (kind === 'apto') return fitness(account, day) !== 'Vigente';
    if (kind === 'categoria') return person.plan === value;
    if (kind === 'actividad') return account.enrollments.includes(value);
    return false;
  });
}

export function sendBulletin(state, values, actor) {
  const title = String(values.title || '').trim().replace(/\s+/g, ' ');
  const body = String(values.body || '').trim();
  const segment = String(values.segment || '');
  const label = segments(state).find(([key]) => key === segment)?.[1];
  if (!label) throw new Error('Elegí a quién va dirigido el comunicado.');
  if (title.length < 4 || title.length > 80) throw new Error('El título debe tener entre 4 y 80 caracteres.');
  if (body.length < 10 || body.length > 600) throw new Error('El mensaje debe tener entre 10 y 600 caracteres.');
  const people = audience(state, segment);
  if (!people.length) throw new Error('Ese grupo no tiene destinatarios activos.');
  const id = 'com-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  const at = new Date().toISOString();
  for (const person of people) {
    const account = current(state, person.id);
    account.inbox = [{id, title, detail: body, at, kind: values.kind === 'recordatorio' ? 'cuenta' : 'club'}, ...(account.inbox || [])].slice(0, 40);
  }
  state.bulletins ??= [];
  state.bulletins.unshift({id, at, title, body, segment, label, recipients: people.map(person => person.id), actor});
  return {id, count: people.length, label};
}

export function bulletinReads(state, bulletin) {
  return bulletin.recipients.filter(id => current(state, id)?.read.includes(bulletin.id)).length;
}

export function reminderDraft(state, day = today()) {
  const people = audience(state, 'vencido', day);
  return {
    segment: 'vencido',
    title: 'Recordatorio de cuota vencida',
    body: 'Hola. Registramos cargos vencidos en tu cuenta del club. Podés pagarlos desde Mi cuenta o acercarte a la caja. Si ya pagaste, desestimá este mensaje.',
    count: people.length
  };
}

/* Indicadores para Comisión ------------------------------------------------- */

export function monthlyCollections(state, months = 6, day = today()) {
  const anchor = new Date(day.slice(0, 7) + '-01T12:00:00Z');
  const periods = Array.from({length: months}, (_, index) => {
    const date = new Date(anchor);
    date.setUTCMonth(date.getUTCMonth() - (months - 1 - index));
    return date.toISOString().slice(0, 7);
  });
  const sums = Object.fromEntries(periods.map(period => [period, 0]));
  for (const person of registry(state)) {
    for (const receipt of current(state, person.id).receipts) {
      const period = receipt.date.slice(0, 7);
      if (period in sums) sums[period] += total(receipt.items);
    }
  }
  return periods.map(period => ({period, amount: sums[period]}));
}

export function agingBuckets(state, day = today()) {
  const buckets = [
    {label: '1 a 30 días', from: 1, to: 30, amount: 0, people: new Set()},
    {label: '31 a 60 días', from: 31, to: 60, amount: 0, people: new Set()},
    {label: '61 a 90 días', from: 61, to: 90, amount: 0, people: new Set()},
    {label: 'Más de 90 días', from: 91, to: Infinity, amount: 0, people: new Set()}
  ];
  const base = Date.parse(day + 'T12:00:00Z');
  for (const person of registry(state)) {
    for (const charge of current(state, person.id).charges) {
      const late = Math.round((base - Date.parse(charge.due + 'T12:00:00Z')) / 86400000);
      const bucket = buckets.find(item => late >= item.from && late <= item.to);
      if (bucket) { bucket.amount += charge.amount; bucket.people.add(person.id); }
    }
  }
  return buckets.map(({label, amount, people}) => ({label, amount, count: people.size}));
}

export function collectionRate(state, day = today()) {
  const period = day.slice(0, 7);
  let billed = 0, paid = 0;
  for (const person of registry(state)) {
    const account = current(state, person.id);
    for (const receipt of account.receipts) for (const item of receipt.items) {
      if (String(item.id).endsWith(period)) { billed += item.amount; paid += item.amount; }
    }
    for (const charge of account.charges) if (String(charge.id).endsWith(period)) billed += charge.amount;
  }
  return billed ? Math.round(paid * 100 / billed) : null;
}

/* Beneficios (catálogo de ejemplo) ----------------------------------------- */

export const benefits = [
  {id: 'optica', area: 'Salud', title: '15% en ópticas adheridas', detail: 'Presentá tu carnet digital al pagar. Ejemplo para la demo.', tag: 'Ejemplo'},
  {id: 'deportes', area: 'Indumentaria', title: '10% en artículos deportivos', detail: 'Válido de lunes a jueves con el carnet vigente. Ejemplo para la demo.', tag: 'Ejemplo'},
  {id: 'buffet', area: 'Club', title: 'Menú del día con precio de socio', detail: 'En el buffet del club, mostrando el carnet. Ejemplo para la demo.', tag: 'Ejemplo'},
  {id: 'colonia', area: 'Familia', title: 'Descuento por hermanos en Colonia', detail: 'El segundo integrante del grupo familiar abona menos. Ejemplo para la demo.', tag: 'Ejemplo'},
  {id: 'invitados', area: 'Club', title: 'Dos invitados por mes sin cargo', detail: 'Registralos al reservar un turno. Ejemplo para la demo.', tag: 'Ejemplo'},
  {id: 'farmacia', area: 'Salud', title: '8% en farmacias adheridas', detail: 'Sobre productos de venta libre. Ejemplo para la demo.', tag: 'Ejemplo'}
];

/* Padrón ampliado de ejemplo ------------------------------------------------ */

const firstNames = ['Sofía','Mateo','Valentina','Benjamín','Martina','Joaquín','Catalina','Tomás','Emma','Lautaro','Olivia','Felipe','Isabella','Thiago','Julieta','Bautista','Camila','Santino','Lucía','Facundo','Mía','Agustín','Abril','Nicolás','Paula','Gonzalo','Florencia','Ramiro','Carla','Diego','Inés','Marcos','Rocío','Ignacio','Milagros','Franco'];
const lastNames = ['Ferreyra','Acosta','Medina','Sosa','Ríos','Benítez','Herrera','Domínguez','Paz','Aguirre','Molina','Castro','Vega','Ojeda'];
const familySizes = [4,3,3,2,2,2,1,1,1,1,3,2,1,2,4,2,1,1];

function random(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addMonths(period, amount) {
  const date = new Date(period + '-01T12:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}

export function seedSampleRoster(state, day = today()) {
  if (state.sampleRoster) throw new Error('El padrón de ejemplo ya está cargado.');
  const rand = random(20261212);
  const pick = list => list[Math.floor(rand() * list.length)];
  const people = registry(state).slice();
  const activities = catalog(state);
  const month = day.slice(0, 7);
  const periods = Array.from({length: 6}, (_, index) => addMonths(month, index - 5));
  const historical = [];
  let serial = 2001, nameIndex = 0, family = 0;
  for (const size of familySizes) {
    const surname = lastNames[family % lastNames.length];
    family++;
    let head = null;
    const profile = rand();
    const payer = profile < .6 ? 0 : profile < .75 ? 1 : profile < .88 ? 2 : 4;
    for (let member = 0; member < size; member++) {
      const plan = member === 0 ? 'General' : member === 1 && size > 2 ? 'General' : rand() < .55 ? 'Juvenil' : 'Infantil';
      const name = firstNames[nameIndex++ % firstNames.length] + ' ' + surname;
      const id = 'demo-' + serial;
      const discount = member >= 2 ? 10 : 0;
      const active = !(member > 0 && rand() < .05);
      const person = {id, name, plan, category: plan, number: 'DEMO-' + serial, discount, active};
      serial++;
      people.push(person);
      head ??= id;
      const enrollments = active ? activities.filter(() => rand() < .32).slice(0, 2).map(item => item.id) : [];
      const fitRoll = rand();
      const account = {
        contact: {email: name.split(' ')[0].toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') + '.' + serial + '@example.test', phone: '11 0000-' + serial},
        charges: [], receipts: [], enrollments, reservations: [], debit: rand() < .3, read: [], saved: [],
        preferences: {news: true, account: true}, holder: head,
        doc: 'DOC-DEMO-' + (40000000 + Math.floor(rand() * 9000000)),
        docs: rand() < .9,
        fit: fitRoll < .14 ? shiftDay(day, -20 - Math.floor(rand() * 60)) : fitRoll < .24 ? shiftDay(day, 5 + Math.floor(rand() * 20)) : shiftDay(day, 60 + Math.floor(rand() * 240)),
        history: [{at: new Date().toISOString(), who: 'Importación de ejemplo', text: 'Alta por padrón de ejemplo · ' + plan}]
      };
      state.accounts[id] = account;
      if (!active) continue;
      const fee = Math.round(categories[plan] * (100 - discount) / 100);
      periods.forEach((period, index) => {
        const items = [{id: 'social-' + id + '-' + period, label: 'Cuota social · ' + period + (discount ? ' · Bonificación ' + discount + '%' : ''), amount: fee}]
          .concat(enrollments.map(key => {
            const activity = activities.find(item => item.id === key);
            return {id: 'actividad-' + key + '-' + period, label: activity.title, amount: activity.fee};
          }));
        const unpaid = index >= periods.length - payer || (payer === 0 && index === periods.length - 1 && rand() < .25);
        if (unpaid) {
          for (const item of items) account.charges.push({...item, due: period + '-10'});
        } else {
          const paidDay = period + '-' + String(3 + Math.floor(rand() * 7)).padStart(2, '0');
          if (paidDay > day) {
            for (const item of items) account.charges.push({...item, due: period + '-10'});
            return;
          }
          const receipt = {id: 'H-' + person.number.slice(5) + '-' + period.replace('-', ''), date: paidDay, items};
          account.receipts.unshift(receipt);
          if (period !== month) historical.push(id + '/' + receipt.id);
        }
      });
    }
  }
  state.registry = people;
  const players = people.filter(person => person.active && person.id.startsWith('demo-') && !bookingBlocked(state.accounts[person.id], day));
  for (const slot of makeSlots(day)) {
    if (!players.length || rand() > .3) continue;
    const player = players[Math.floor(rand() * players.length)];
    const account = state.accounts[player.id];
    if (account.reservations.some(item => item.date === slot.date && item.time < slot.end && slot.time < item.end)) continue;
    account.reservations.push({...slot, guest: rand() < .2 ? 'Invitado de ejemplo' : ''});
  }
  state.sampleRoster = {loaded: day, count: serial - 2001};
  if (historical.length) {
    state.reviews ??= {};
    const entries = [];
    for (const key of historical) {
      const [memberId, receiptId] = key.split('/');
      const person = people.find(item => item.id === memberId);
      const receipt = current(state, memberId).receipts.find(item => item.id === receiptId);
      const gross = total(receipt.items);
      state.reviews[key] = {fee: 0, net: gross};
      entries.push({key, member: person.name, receipt: receipt.id, date: receipt.date, gross, origin: 'Online', shiftId: undefined,
        shiftOpen: false, method: undefined, reference: undefined, fee: 0, net: gross, difference: 0, status: 'Conciliado'});
    }
    state.closings ??= [];
    state.closings.push({id: 'H', date: day, historical: true, entries});
  }
  return state.sampleRoster.count;
}

/* Turnos ------------------------------------------------------------------- */

export function bookingBlocked(account, day = today()) {
  return account.charges.some(item => item.due < day);
}
