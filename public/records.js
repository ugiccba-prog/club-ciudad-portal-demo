import {registry,current,today,total,chargesInPayment,employees,permitted,shiftDay} from './domain.js';

export const holder = (s, id = s.memberId) => current(s, id)?.holder || 'ana';
export const family = (s, id = s.memberId) => registry(s).filter(p => holder(s, p.id) === holder(s, id));

export function assign(s, p, target) {
  const id = target === 'new' ? p.id : target;
  if (!registry(s).some(x => x.id === id && x.active && (x.id === p.id || holder(s, x.id) === x.id))) {
    throw Error('Seleccioná una titularidad activa.');
  }
  current(s, p.id).holder = id;
}

export function log(s, id, role, text) {
  const a = current(s, id);
  if (!a) return;
  (a.history ??= []).unshift({at: new Date().toISOString(), who: employees[role] || role, text});
}

export function fitness(a, day = today()) {
  return !a.fit ? 'Sin apto' : a.fit < day ? 'Vencido' : a.fit <= shiftDay(day, 30) ? 'Por vencer' : 'Vigente';
}

export function gate(s, p, day = today()) {
  const a = current(s, p.id);
  if (!p.active) return 'Baja';
  if (a.blocked) return 'Bloqueo administrativo';
  if (!a.docs) return 'Documentación pendiente';
  if (!a.fit || a.fit < day) return 'Revisar apto';
  if (a.charges.some(c => c.due < day)) return 'Revisar deuda';
  return 'Habilitado';
}

export function eligible(a) {
  const locked = chargesInPayment(a);
  return a.charges.filter(c => !locked.has(c.id) && !c.installment);
}

function isValidIsoDay(date) {
  if (!/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)) return false;
  const parsed = new Date(date + 'T12:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function schedule(a, n, date) {
  const items = eligible(a), sum = total(items);
  if (!Number.isSafeInteger(sum) || !Number.isInteger(n) || n < 2 || n > 12 || sum < n) {
    throw Error('Revisá el saldo y la cantidad de cuotas.');
  }
  if (!isValidIsoDay(date) || date < today()) {
    throw Error('Revisá el primer vencimiento.');
  }
  const [y, m, d] = date.split('-').map(Number);
  return Array.from({length: n}, (_, i) => {
    const end = new Date(Date.UTC(y, m + i, 0)).getUTCDate();
    const due = new Date(Date.UTC(y, m - 1 + i, Math.min(d, end))).toISOString().slice(0, 10);
    return {due, amount: Math.floor(sum / n) + (i < sum % n ? 1 : 0)};
  });
}

export function refinance(a, expected, n, date) {
  const source = eligible(a);
  if (JSON.stringify(source) !== expected) throw Error('El saldo cambió. Revisá el plan.');
  const terms = schedule(a, n, date);
  const id = 'plan-' + crypto.randomUUID();
  const installments = terms.map((part, i) => ({...part, id: id + '-' + i, installment: id, label: 'Plan de pago · ' + (i + 1) + '/' + n}));
  (a.plans ??= []).unshift({id, source, installments, created: today()});
  a.charges = a.charges.filter(item => !source.includes(item)).concat(installments);
  return total(source);
}

export const capabilities = {
  record: 'Editar legajo',
  gate: 'Registrar accesos',
  notice: 'Enviar comunicados',
  plan: 'Financiar saldos',
  person: 'Altas y cambios',
  'staff-add': 'Inscribir',
  'staff-remove': 'Dar de baja actividades',
  'staff-charge': 'Cargar arancel',
  'edit-activity': 'Editar actividades',
  'start-shift': 'Abrir caja',
  'end-shift': 'Cerrar caja',
  'counter-payment': 'Cobrar',
  'issue-dues': 'Emitir cuotas',
  balances: 'Exportar saldos',
  review: 'Conciliar',
  'close-batch': 'Cerrar lote',
  'ledger-csv': 'Exportar libro',
  applications: 'Solicitudes de alta',
  requests: 'Responder consultas',
  events: 'Gestionar eventos',
  reports: 'Exportar reportes',
  collections: 'Gestionar cobranza',
  suspend: 'Suspender ingreso',
  'late-fees': 'Recargos por mora',
  adjust: 'Ajustes de cuenta',
  debits: 'Débitos automáticos',
  expenses: 'Registrar egresos',
  import: 'Importar padrón'
};

export function authorize(role, key) {
  if (!permitted(role, key)) throw Error('Sin permiso para esta operación.');
}
