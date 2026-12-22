import test from 'node:test';
import assert from 'node:assert/strict';
import { current, makeDemo, makeSlots, registry, reserveDemo, shiftDay, total } from '../public/domain.js';
import { openLedger } from '../public/treasury.js';
import {
  agingBuckets, audience, checkAccess, memberToken, monthlyCollections, parseMemberCode, qrSvg, recordAccess,
  reminderDraft, seedSampleRoster, sendBulletin
} from '../public/club.js';
import { activeNotices, pageHtml } from '../public/ui.js';

const day = '2026-12-11';

test('el carnet genera un código del día que el control de ingreso reconoce', () => {
  const state = makeDemo(day);
  const ana = registry(state).find(person => person.id === 'ana');
  const token = memberToken(ana, day);
  assert.deepEqual(parseMemberCode(token), {number:'DEMO-1042', issued:day});
  assert.deepEqual(parseMemberCode(' demo-1043 '), {number:'DEMO-1043', issued:null});
  assert.equal(parseMemberCode('<script>'), null);
  assert.match(qrSvg(token), /^<svg class="qr"/);
  const reading = checkAccess(state, token, day);
  assert.equal(reading.person.id, 'ana');
  assert.equal(reading.allowed, false);
  assert.equal(reading.stale, false);
  assert.ok(reading.reasons.some(text => /documentación/.test(text)));
  assert.equal(checkAccess(state, memberToken(ana, '2026-12-01'), day).stale, true);
  assert.throws(() => checkAccess(state, 'DEMO-9999', day), /No encontramos/);
  recordAccess(state, reading, 'Prueba', day);
  assert.equal(state.accessLog[0].number, 'DEMO-1042');
});

test('un socio con legajo completo y sin deuda queda habilitado', () => {
  const state = makeDemo(day);
  Object.assign(current(state, 'leo'), {docs:true, fit:shiftDay(day, 90)});
  const reading = checkAccess(state, 'DEMO-1043', day);
  assert.equal(reading.allowed, true);
  assert.deepEqual(reading.reasons, []);
});

test('los comunicados llegan solo al segmento elegido y se cuentan las lecturas', () => {
  const state = makeDemo(day);
  assert.equal(audience(state, 'todos').length, 2);
  assert.deepEqual(audience(state, 'categoria:Juvenil').map(person => person.id), ['leo']);
  assert.deepEqual(audience(state, 'actividad:tenis').map(person => person.id), ['ana']);
  assert.throws(() => sendBulletin(state, {segment:'todos', title:'Hi', body:'Mensaje suficiente'}, 'x'), /título/);
  assert.throws(() => sendBulletin(state, {segment:'nada', title:'Aviso', body:'Mensaje suficiente'}, 'x'), /Elegí/);
  const sent = sendBulletin(state, {segment:'actividad:tenis', title:'Cambio de cancha', body:'El martes se juega en la cancha 1.'}, 'Prueba');
  assert.equal(sent.count, 1);
  assert.equal(current(state, 'ana').inbox[0].title, 'Cambio de cancha');
  assert.equal(current(state, 'leo').inbox, undefined);
  assert.ok(activeNotices(current(state, 'ana')).some(item => item.id === sent.id));
  assert.equal(state.bulletins[0].recipients.length, 1);
});

test('la deuda vencida bloquea nuevas reservas', () => {
  const state = makeDemo(day);
  current(state, 'ana').charges.push({id:'vieja', label:'Cuota anterior', amount:100, due:shiftDay(day, -3)});
  const slot = makeSlots(day)[0];
  assert.throws(() => reserveDemo(state, 'ana', slot.id, '', day), /deuda vencida/);
  assert.equal(reserveDemo(state, 'leo', slot.id, '', day).id, slot.id);
  assert.equal(makeSlots(day).length, 19 * 7);
});

test('el padrón de ejemplo es realista, se carga una vez y no ensucia la conciliación', () => {
  const state = makeDemo(day);
  const before = structuredClone(current(state, 'ana'));
  const count = seedSampleRoster(state, day);
  assert.equal(count, 36);
  assert.equal(registry(state).length, 38);
  assert.deepEqual(current(state, 'ana').charges, before.charges);
  assert.throws(() => seedSampleRoster(state, day), /ya está cargado/);
  const months = monthlyCollections(state, 6, day);
  assert.equal(months.length, 6);
  assert.ok(months.slice(0, 5).every(item => item.amount > 0));
  const aging = agingBuckets(state, day);
  assert.equal(aging.length, 4);
  const overdue = registry(state).reduce((sum, person) => sum + total(current(state, person.id).charges.filter(item => item.due < day)), 0);
  assert.equal(aging.reduce((sum, item) => sum + item.amount, 0), overdue);
  assert.ok(aging[0].amount > 0 && aging[3].amount > 0);
  assert.ok(openLedger(state).filter(entry => !entry.key.startsWith('ana/')).every(entry => entry.date.startsWith('2026-12')));
  assert.ok(reminderDraft(state, day).count > 0);
  assert.equal(new Set(registry(state).map(person => person.number)).size, 38);
});

test('las pantallas nuevas se renderizan y escapan el contenido', () => {
  const state = makeDemo(day);
  current(state).inbox = [{id:'x', title:'<b>Aviso</b>', detail:'<img src=x>', at:'2026-12-11T12:00:00Z', kind:'club'}];
  assert.match(pageHtml('carnet', '', state, ''), /Mi carnet digital/);
  assert.match(pageHtml('beneficios', '', state, ''), /Beneficios/);
  assert.match(pageHtml('turnos', '', state, ''), /data-action="book"/);
  assert.match(pageHtml('admin', 'comunicados', state, ''), /bulletin-form/);
  assert.match(pageHtml('admin', 'ingreso', state, ''), /access-form/);
  assert.match(pageHtml('comision', '', state, ''), /Recaudación de los últimos 6 meses/);
  const inbox = pageHtml('avisos', '', state, '');
  assert.match(inbox, /&lt;b&gt;Aviso&lt;\/b&gt;/);
  assert.doesNotMatch(inbox, /<img src=x>/);
});
