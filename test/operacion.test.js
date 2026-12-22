import test from 'node:test';
import assert from 'node:assert/strict';
import { cancelReservation, current, makeDemo, makeSlots, reserveDemo, shiftDay } from '../public/domain.js';
import { fitness } from '../public/records.js';
import {
  activeCourtBlocks,
  activeScholarship,
  applyScholarshipDiscount,
  approveMedicalCert,
  blockCourtSlot,
  courtOccupancy,
  expiringFitness,
  isSlotBlocked,
  joinCourtWaitlist,
  leaveCourtWaitlist,
  notifyNextCourtWait,
  operationSummary,
  pendingMedicalCerts,
  rejectMedicalCert,
  removeCourtBlock,
  saveScholarship,
  submitMedicalCert,
  whatsappCollectionMessage,
  whatsappLink
} from '../public/operacion.js';

const day = '2026-12-22';

test('apto médico digital: renovación, aprobación, rechazo y alertas de vencimiento', () => {
  const state = makeDemo(day);
  assert.throws(() => submitMedicalCert(state, 'ana', { issued: day, expires: day, doctor: 'Dr. Pérez' }, day), /posterior/);
  const cert = submitMedicalCert(state, 'ana', {
    issued: day,
    expires: shiftDay(day, 180),
    doctor: 'Dra. Gómez',
    license: 'MN 12345',
    reference: 'apto-ana.pdf'
  }, day);
  assert.equal(pendingMedicalCerts(state).length, 1);
  assert.throws(() => submitMedicalCert(state, 'ana', { issued: day, expires: shiftDay(day, 90), doctor: 'Dr. Ruiz' }, day), /pendiente/);

  approveMedicalCert(state, cert.id, 'Secretaría', day);
  assert.equal(pendingMedicalCerts(state).length, 0);
  assert.equal(fitness(current(state, 'ana'), day), 'Vigente');
  assert.equal(current(state, 'ana').inbox[0].title, 'Apto médico aprobado');

  const second = submitMedicalCert(state, 'leo', {
    issued: day,
    expires: shiftDay(day, 120),
    doctor: 'Centro Médico Norte'
  }, day);
  assert.throws(() => rejectMedicalCert(state, second.id, 'ok', 'Secretaría', day), /motivo/);
  rejectMedicalCert(state, second.id, 'Falta firma del profesional', 'Secretaría', day);
  assert.equal(current(state, 'leo').inbox[0].title, 'Apto médico observado');

  current(state, 'leo').fit = shiftDay(day, 10);
  assert.ok(expiringFitness(state, 30, day).some(item => item.id === 'leo'));
});

test('bloqueo de canchas impide reservas y detecta conflictos', () => {
  const state = makeDemo(day);
  const slot = makeSlots(day)[0];
  const block = blockCourtSlot(state, {
    facility: slot.facility,
    date: slot.date,
    start: slot.time,
    end: slot.end,
    reason: 'Mantenimiento de polvo de ladrillo'
  }, 'Administración', day);
  assert.equal(isSlotBlocked(state, slot), true);
  assert.equal(activeCourtBlocks(state, day).length, 1);
  assert.throws(() => reserveDemo(state, 'leo', slot.id, '', day), /bloqueada/);

  removeCourtBlock(state, block.id, 'Administración', day);
  assert.equal(isSlotBlocked(state, slot), false);
  const booked = reserveDemo(state, 'leo', slot.id, '', day);
  assert.equal(booked.id, slot.id);
  assert.throws(() => blockCourtSlot(state, {
    facility: slot.facility,
    date: slot.date,
    start: slot.time,
    end: slot.end,
    reason: 'Torneo interno'
  }, 'Administración', day), /reservado/);

  const stats = courtOccupancy(state, day);
  assert.ok(stats.length > 0);
  assert.ok(stats.some(row => row.reserved >= 1));
});

test('lista de espera de turnos avisa al siguiente cuando se cancela la reserva', () => {
  const state = makeDemo(day);
  const slot = makeSlots(day).find(item => item.date > day);
  assert.ok(slot);
  assert.throws(() => joinCourtWaitlist(state, 'ana', slot.id, day), /libre/);

  reserveDemo(state, 'leo', slot.id, '', day);
  joinCourtWaitlist(state, 'ana', slot.id, day);
  assert.throws(() => joinCourtWaitlist(state, 'ana', slot.id, day), /Ya estás/);

  cancelReservation(state, 'leo', slot.id, day);
  const offered = notifyNextCourtWait(state, slot.id, day);
  assert.equal(offered.member, 'ana');
  assert.equal(offered.status, 'offered');
  assert.match(current(state, 'ana').inbox[0].title, /lista de espera/);

  assert.equal(leaveCourtWaitlist(state, 'ana', slot.id), false);
});

test('becas porcentuales y mensajes de cobranza para WhatsApp', () => {
  const state = makeDemo(day);
  assert.throws(() => saveScholarship(state, 'ana', { percent: 150, reason: 'Error' }, 'Admin', day), /0 y 100/);
  saveScholarship(state, 'ana', { percent: 25, reason: 'Convenio familiar', until: shiftDay(day, 60) }, 'Admin', day);
  assert.equal(activeScholarship(current(state, 'ana'), day).percent, 25);
  assert.equal(activeScholarship(current(state, 'ana'), shiftDay(day, 90)), null);
  assert.deepEqual(applyScholarshipDiscount(20000, current(state, 'ana'), day), {
    original: 20000,
    discount: 5000,
    final: 15000,
    percent: 25
  });

  current(state, 'ana').charges.push({ id: 'mora-1', label: 'Cuota noviembre', amount: 15000, due: shiftDay(day, -10) });
  const msg = whatsappCollectionMessage(state, 'ana', day);
  assert.match(msg, /15\.000/);
  assert.match(msg, /Cuota noviembre/);
  assert.equal(whatsappLink('1234', msg), '');
  assert.match(whatsappLink('+54 9 11 5555-1234', msg), /^https:\/\/wa\.me\/5491155551234\?text=/);

  saveScholarship(state, 'ana', { percent: 0, reason: 'Fin de convenio' }, 'Admin', day);
  assert.equal(activeScholarship(current(state, 'ana'), day), null);

  const summary = operationSummary(state, day);
  assert.equal(typeof summary.pendingMedicalCerts, 'number');
  assert.equal(typeof summary.activeCourtBlocks, 'number');
  assert.equal(typeof summary.activeScholarships, 'number');
});

test('pantallas de operación 0.9, apto en perfil y turnos se renderizan correctamente', async () => {
  const { pageHtml } = await import('../public/ui.js');
  const state = makeDemo(day);
  submitMedicalCert(state, 'ana', { issued: day, expires: shiftDay(day, 180), doctor: 'Dra. Gómez' }, day);
  assert.match(pageHtml('perfil', '', state), /Apto médico digital/);
  assert.match(pageHtml('perfil', '', state), /pendiente de verificación/);
  assert.match(pageHtml('admin', 'operacion', state), /Operación 0\.9/);
  assert.match(pageHtml('admin', 'operacion', state), /Bandeja de aptos médicos/);
  assert.match(pageHtml('admin', 'operacion', state), /Cobranza por WhatsApp/);
  assert.match(pageHtml('turnos', '', state), /Turnos e invitados/);
});
