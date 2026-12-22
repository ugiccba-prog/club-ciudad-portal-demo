import { createStorage as createBrowserStorage } from '../public/platform.js';
import { readStored } from '../public/domain.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { chargesInPayment, current, makeDemo, nextMemberNumber, registry, shiftDay, startPaymentDemo } from '../public/domain.js';
import { gate } from '../public/records.js';
import { openLedger } from '../public/treasury.js';
import { seedSampleRoster } from '../public/club.js';
import { seedServiceSamples } from '../public/servicios.js';
import {
  adjustAccount, annulExpense, applyLateFees, collectionSummary, collectionsCsv, createDebitBatch, debtorList, expenseBreakdown, filterDebtors,
  freeDebt, importMembers, lateFeeMonths, logCollection, monthlyResult, parseCsvText, previewDebitBatch, previewLateFees, restoreAccess, reviewImport, saveExpense,
  saveLateFeeSettings, seedAdminSamples, sendPaymentReminders, settleDebitBatch, suspendAccess
} from '../public/administracion.js';
import { activeNotices, backLink, pageHtml } from '../public/ui.js';

const day = '2026-12-11';

function withDebt() {
  const state = makeDemo(day);
  current(state, 'ana').charges[0].due = shiftDay(day, -45);
  current(state, 'leo').charges[0].due = shiftDay(day, -5);
  return state;
}

test('la cobranza ordena por antigüedad y registra gestiones y promesas de pago', () => {
  const state = withDebt();
  const list = debtorList(state, day);
  assert.deepEqual(list.map(item => [item.person.id, item.days, item.stage, item.overdue]), [['ana', 45, 1, 24500], ['leo', 5, 0, 14500]]);
  assert.throws(() => logCollection(state, 'ana', {channel: 'Fax', result: 'Sin respuesta'}, 'Secretaría', day), /canal/);
  assert.throws(() => logCollection(state, 'ana', {channel: 'Llamado', result: 'Promesa de pago', promiseDate: shiftDay(day, 90), promiseAmount: '1000'}, 'Secretaría', day), /60 días/);
  assert.throws(() => logCollection(state, 'ana', {channel: 'Llamado', result: 'Promesa de pago', promiseDate: shiftDay(day, 3), promiseAmount: '999999'}, 'Secretaría', day), /importe prometido/);
  logCollection(state, 'ana', {channel: 'Llamado', result: 'Promesa de pago', promiseDate: shiftDay(day, 3), promiseAmount: '24500', note: 'Paga el lunes'}, 'Secretaría', day);
  const summary = collectionSummary(state, day);
  assert.equal(summary.promises, 1);
  assert.deepEqual(filterDebtors(summary.list, 'sin-gestion', day).map(item => item.person.id), ['leo']);
  assert.equal(collectionSummary(state, shiftDay(day, 5)).broken, 1, 'la promesa vencida sin pago queda incumplida');
});

test('los recordatorios llegan a la bandeja y no se repiten el mismo día', () => {
  const state = withDebt();
  assert.deepEqual(sendPaymentReminders(state, ['ana', 'leo'], 'Secretaría', day), {sent: 2, skipped: 0});
  assert.deepEqual(sendPaymentReminders(state, ['ana'], 'Secretaría', day), {sent: 0, skipped: 1});
  assert.ok(activeNotices(current(state, 'ana')).some(item => item.title === 'Recordatorio de pago'));
  assert.equal(collectionSummary(state, day).untouched, 2, 'el aviso automático no cuenta como gestión');
});

test('suspender el ingreso bloquea el carnet y se puede rehabilitar', () => {
  const state = withDebt();
  const ana = registry(state).find(person => person.id === 'ana');
  assert.throws(() => suspendAccess(state, 'ana', 'no', 'Dirección', day), /motivo/);
  suspendAccess(state, 'ana', 'Deuda de más de 90 días', 'Dirección', day);
  assert.equal(gate(state, ana), 'Bloqueo administrativo');
  assert.throws(() => suspendAccess(state, 'ana', 'Otra vez el motivo', 'Dirección', day), /ya está suspendido/);
  assert.equal(collectionSummary(state, day).blocked, 1);
  restoreAccess(state, 'ana', 'Dirección', day);
  assert.notEqual(gate(state, ana), 'Bloqueo administrativo');
});

test('el recargo por mora es mensual, respeta los días de gracia y no cobra dos veces el mismo mes', () => {
  const state = withDebt();
  assert.deepEqual([lateFeeMonths(day, shiftDay(day, 15), 15), lateFeeMonths(day, shiftDay(day, 16), 15), lateFeeMonths(day, shiftDay(day, 45), 15),
    lateFeeMonths(day, shiftDay(day, 46), 15)], [0, 1, 1, 2], 'por cada mes o fracción, contado desde que terminan los días de gracia');
  // Valores del club: 3% mensual con 15 días de gracia. Ana debe desde hace 45 días (un mes de mora); Leo, 5 días (dentro de la gracia).
  assert.deepEqual(previewLateFees(state, day).items.map(item => [item.member, item.months, item.amount]), [['ana', 1, 735]]);
  assert.throws(() => saveLateFeeSettings(state, {rate: '45', grace: '10'}), /hasta 30/);
  assert.throws(() => saveLateFeeSettings(state, {rate: '2,555', grace: '10'}), /dos decimales/);
  saveLateFeeSettings(state, {rate: '2,5', grace: '3'});
  const preview = previewLateFees(state, day);
  assert.deepEqual(preview.items.map(item => [item.member, item.months, item.amount]), [['ana', 2, 1226], ['leo', 1, 363]]);
  assert.throws(() => applyLateFees(state, {...preview, total: 1}, 'Tesorería', day), /Cambiaron/);
  assert.deepEqual(applyLateFees(state, preview, 'Tesorería', day), {count: 2, total: 1589});
  assert.equal(previewLateFees(state, day).items.length, 0, 'el mismo mes no se recarga dos veces');
  const later = previewLateFees(state, shiftDay(day, 30)).items;
  const first = current(state, 'ana').charges[0].id;
  assert.deepEqual(later.filter(item => item.charge === first).map(item => [item.months, item.amount]), [[1, 613]], 'un mes después suma solo el mes nuevo');
  assert.ok(later.some(item => item.charge === 'actividad-tenis-2026-12'), 'el cargo que venció después también entra');
  assert.ok(later.every(item => !item.charge.startsWith('mora-')), 'nunca se recarga sobre un recargo');
  const fee = current(state, 'leo').charges.find(item => item.lateFee);
  assert.match(fee.label, /2,5% mensual · 1 mes/);
  adjustAccount(state, 'leo', {kind: 'anulacion', charge: fee.id, reason: 'Error de liquidación'}, 'Tesorería', day);
  assert.equal(previewLateFees(state, day).items.length, 0, 'un recargo anulado no se vuelve a generar');
  // Un recargo único de la 0.8.0 cuenta como el primer mes.
  const old = withDebt();
  const base = current(old, 'ana').charges[0];
  current(old, 'ana').charges.push({id: 'mora-' + base.id, label: 'Recargo por mora 3% · ' + base.label, amount: 735, due: day, lateFee: true});
  assert.equal(previewLateFees(old, day).items.length, 0);
  assert.deepEqual(previewLateFees(old, shiftDay(day, 30)).items.filter(item => item.charge === base.id).map(item => item.months), [1]);
});

test('los ajustes de cuenta suman cargos, bonifican y anulan siempre con motivo', () => {
  const state = makeDemo(day);
  const charge = {kind: 'cargo', label: 'Reposición de carnet', amount: '3000', due: shiftDay(day, 5)};
  assert.throws(() => adjustAccount(state, 'ana', {...charge, reason: 'x'}, 'Tesorería', day), /motivo/);
  const added = adjustAccount(state, 'ana', {...charge, reason: 'Pedido del socio'}, 'Tesorería', day);
  assert.equal(current(state, 'ana').charges.at(-1).amount, 3000);
  adjustAccount(state, 'ana', {kind: 'bonificacion', charge: 'ana-cuota', amount: '4500', reason: 'Beca parcial aprobada'}, 'Tesorería', day);
  assert.equal(current(state, 'ana').charges.find(item => item.id === 'ana-cuota').amount, 20000);
  assert.throws(() => adjustAccount(state, 'ana', {kind: 'bonificacion', charge: 'ana-cuota', amount: '20001', reason: 'Beca total'}, 'Tesorería', day), /no superar/);
  startPaymentDemo(state, 'ana', ['ana-cuota'], {day});
  assert.throws(() => adjustAccount(state, 'ana', {kind: 'anulacion', charge: 'ana-cuota', reason: 'Cargo duplicado'}, 'Tesorería', day), /pago en proceso/);
  adjustAccount(state, 'ana', {kind: 'anulacion', charge: added.charge, reason: 'Cargado por error'}, 'Tesorería', day);
  assert.equal(current(state, 'ana').charges.some(item => item.id === added.charge), false);
  assert.equal(current(state, 'ana').adjustments.length, 3);
});

test('el certificado de libre deuda se emite solo sin deuda vencida', () => {
  const state = withDebt();
  assert.equal(freeDebt(state, 'ana', day).eligible, false);
  current(state, 'ana').charges = current(state, 'ana').charges.filter(item => item.due >= day);
  const info = freeDebt(state, 'ana', day);
  assert.equal(info.eligible, true);
  assert.equal(info.code, 'LD-1042-20261211');
  assert.equal(info.upcoming.length, 1);
});

test('el lote de débito deja los cargos en proceso y la rendición genera recibos o avisos de rechazo', () => {
  const state = withDebt();
  current(state, 'ana').debit = true;
  current(state, 'leo').debit = true;
  const preview = previewDebitBatch(state, day);
  assert.deepEqual(preview.items.map(item => [item.member, item.amount]), [['ana', 40500], ['leo', 14500]]);
  const batch = createDebitBatch(state, preview, 'Tesorería', day);
  assert.equal(batch.id, 'DA-001');
  assert.equal(chargesInPayment(current(state, 'ana')).size, 2);
  assert.throws(() => createDebitBatch(state, previewDebitBatch(state, day), 'Tesorería', day), /No hay socios/);
  assert.deepEqual(settleDebitBatch(state, batch.id, ['leo'], 'Fondos insuficientes', 'Tesorería', day), {approved: 1, rejected: 1, amount: 40500});
  assert.equal(current(state, 'ana').charges.length, 0);
  assert.equal(current(state, 'ana').receipts[0].debit, 'DA-001');
  assert.equal(current(state, 'leo').charges.length, 1);
  assert.equal(chargesInPayment(current(state, 'leo')).size, 0);
  assert.ok(activeNotices(current(state, 'leo')).some(item => item.title === 'No pudimos debitar tu cuota'));
  assert.ok(openLedger(state).some(entry => entry.origin === 'Débito'));
  assert.throws(() => settleDebitBatch(state, batch.id, [], '', 'Tesorería', day), /ya tiene/);
});

test('los egresos evitan comprobantes duplicados y alimentan el resultado del mes', () => {
  const state = makeDemo(day);
  const values = {supplier: 'Proveedor Ejemplo', category: 'Limpieza', concept: 'Insumos', amount: '50000', date: day, method: 'Transferencia', voucher: 'fc-1'};
  const first = saveExpense(state, values, 'Tesorería', day);
  assert.equal(first.voucher, 'FC-1');
  assert.throws(() => saveExpense(state, values, 'Tesorería', day), /ya está cargado/);
  assert.throws(() => saveExpense(state, {...values, voucher: '', date: shiftDay(day, 1)}, 'Tesorería', day), /fecha/);
  saveExpense(state, {...values, voucher: '', category: 'Seguros', amount: '20000'}, 'Tesorería', day);
  assert.deepEqual(expenseBreakdown(state, '2026-12').map(item => [item.category, item.amount]), [['Limpieza', 50000], ['Seguros', 20000]]);
  annulExpense(state, first.id, 'Cargado dos veces', 'Tesorería');
  assert.throws(() => annulExpense(state, first.id, 'Otra anulación', 'Tesorería'), /ya fue anulado/);
  const [previous, month] = monthlyResult(state, 2, day);
  assert.deepEqual([month.period, month.expenses, month.result, month.loaded], ['2026-12', 20000, month.income - 20000, true]);
  assert.deepEqual([previous.period, previous.loaded], ['2026-11', false]);
});

test('la importación revisa cada fila y crea socios con número correlativo y familia', () => {
  const state = makeDemo(day);
  const csv = 'Nombre y apellido;Categoría;Bonificación %;Correo;Teléfono;Número de socio del titular\n' +
    'Nora Ejemplo;general;0;nora@example.test;11 0000-2000;\n' +
    'Tito Ejemplo;Infantil;10;;;demo-1042\n' +
    '"Ejemplo, Con Coma";Juvenil;;;;\n' +
    'Ana Torres;General;0;;;\n' +
    'Mal Ejemplo;Platino;0;;;\n' +
    'Otro Ejemplo;General;150;correo-mal;;DEMO-9999\n';
  const review = reviewImport(state, csv);
  assert.deepEqual([review.valid, review.invalid], [2, 4]);
  assert.match(review.lines[2].errors.join(), /Nombre inválido/);
  assert.match(review.lines[3].errors.join(), /Ya existe/);
  assert.match(review.lines[4].errors.join(), /Categoría desconocida/);
  assert.deepEqual(review.lines[5].errors, ['Bonificación entre 0 y 100', 'Correo inválido', 'El titular indicado no es un titular activo']);
  assert.deepEqual(importMembers(state, csv, 'Dirección · Sofía'), {count: 2, skipped: 4, first: 'DEMO-1044', last: 'DEMO-1045'});
  const tito = registry(state).find(person => person.name === 'Tito Ejemplo');
  assert.equal(current(state, tito.id).holder, 'ana');
  assert.equal(registry(state).find(person => person.name === 'Nora Ejemplo').plan, 'General');
  assert.throws(() => importMembers(state, csv, 'Dirección · Sofía'), /No hay filas válidas/);
  assert.deepEqual(parseCsvText('"a;b";"c ""d"""\r\nx,y'), [['a;b', 'c "d"'], ['x,y']]);
});

test('los ejemplos y las pantallas administrativas funcionan con el padrón completo', () => {
  const state = makeDemo(day);
  seedSampleRoster(state, day);
  seedServiceSamples(state, day);
  const sample = seedAdminSamples(state, day);
  assert.ok(sample.expenses > 10 && sample.collections > 0);
  assert.throws(() => seedAdminSamples(state, day), /ya están cargados/);
  assert.equal(nextMemberNumber(registry(state)), 2037);
  for (const [page, id] of [['admin', 'cobranza'], ['admin', 'cobranza/e4'], ['admin', 'cobranza/incumplidas'], ['admin', 'importar'], ['admin', 'panel'],
    ['tesoreria', 'debitos'], ['tesoreria', 'ajustes'], ['tesoreria', 'egresos'], ['comision', 'resultado'], ['libredeuda', '']]) {
    assert.ok(pageHtml(page, id, state, '', 'direccion').length > 300, page + '/' + id);
  }
  assert.match(pageHtml('admin', 'panel', state, '', 'direccion'), /Tareas pendientes/);
  assert.doesNotMatch(pageHtml('admin', 'panel', state, '', 'direccion'), /Asistencia/);
  assert.match(backLink('tesoreria', 'egresos'), /Volver a Tesorería/);
  const debtor = debtorList(state, day)[0];
  logCollection(state, debtor.person.id, {channel: 'Correo', result: 'Otro', note: '=HYPERLINK("x")'}, 'Secretaría', day);
  assert.match(collectionsCsv(state), /"'=HYPERLINK/);
});

test('el CSV conserva las filas válidas y admite contactos opcionales', () => {
  const state = makeDemo(day);
  const csv = '\nPersona Incompleta\nNombre Ficticio,General\nOtra Persona,Juvenil,0,,,';
  const review = reviewImport(state, csv);
  assert.deepEqual([review.valid, review.invalid], [2, 1]);
  assert.match(review.lines[0].errors.join(), /Categoría desconocida/);
  assert.equal(review.lines[1].email, '');
  assert.equal(review.lines[1].discount, 0);
  assert.equal(importMembers(state, csv, 'Dirección').count, 2);
  assert.ok(registry(state).some(person => person.name === 'Nombre Ficticio'));
});

test('el CSV identifica comillas incorrectas y admite separadores entre comillas', () => {
  assert.deepEqual(parseCsvText('"Nombre;Ficticio",General\r\n"Nombre ""Dos""",Juvenil'),
    [['Nombre;Ficticio', 'General'], ['Nombre "Dos"', 'Juvenil']]);
  assert.throws(() => reviewImport(makeDemo(day), 'Nombre y apellido;Categoría\nPersona Ficticia;General;0;;;"'),
    /comillas sin cerrar en la fila 2/);
  assert.throws(() => parseCsvText('"Persona Ficticia"x;General'), /Texto después de cerrar las comillas/);
});

test('un guardado web sin espacio falla y permite reintentar sin perder el estado previo', () => {
  const state = makeDemo(day);
  const key = 'ccba-portal-demo-v1';
  const persisted = JSON.stringify(state);
  let saved = persisted;
  let full = true;
  const browser = {localStorage: {
    getItem: () => saved,
    setItem: (name, value) => {
      assert.equal(name, key);
      if (full) throw new DOMException('Sin espacio', 'QuotaExceededError');
      saved = value;
    }
  }};
  const storage = createBrowserStorage(key, readStored, () => makeDemo(day), browser);
  const draft = structuredClone(state);
  importMembers(draft, 'Persona Ficticia;General', 'Dirección');
  assert.throws(() => storage.write(draft), /no tiene espacio/);
  assert.equal(saved, persisted);
  assert.equal(registry(storage.read()).length, registry(state).length);
  full = false;
  storage.write(draft);
  assert.ok(registry(storage.read()).some(person => person.name === 'Persona Ficticia'));
  const blocked = createBrowserStorage(key, readStored, () => makeDemo(day), {
    get localStorage() { throw new Error('Acceso bloqueado'); }
  });
  assert.throws(() => blocked.write(draft), /no permite guardar/);
});
