import { current, makeSlots, registry, shiftDay, today, total, isSlotOccupied } from './domain.js';
import { fitness, log } from './records.js';

const PORTAL_URL = 'https://machadojuanignacio-coder.github.io/club-ciudad-portal-demo/#cuenta';

const opTextOf = (value, max = 140) => String(value || '').trim().replace(/\s+/g, ' ').slice(0, max);

const opIsIsoDay = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const parsed = new Date(String(value) + 'T12:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const opNotifyMember = (account, title, detail, route, day) => {
  account.inbox ??= [];
  account.inbox.unshift({
    id: 'av-' + crypto.randomUUID(),
    at: new Date().toISOString(),
    day,
    title,
    detail,
    route,
    read: false
  });
  account.inbox = account.inbox.slice(0, 80);
};

/* Apto médico digital (renovación, aprobación y alertas) --------------------- */

export function submitMedicalCert(state, memberId, values = {}, day = today()) {
  const person = registry(state).find(item => item.id === memberId && item.active);
  if (!person) throw new Error('Solo un socio activo puede informar la renovación de apto médico.');
  const issued = opTextOf(values.issued || day, 10);
  const expires = opTextOf(values.expires, 10);
  const doctor = opTextOf(values.doctor, 80);
  const license = opTextOf(values.license, 40);
  const reference = opTextOf(values.reference, 80);
  if (!opIsIsoDay(issued) || !opIsIsoDay(expires)) {
    throw new Error('Indicá fechas válidas de emisión y vencimiento.');
  }
  if (expires <= issued) {
    throw new Error('El vencimiento debe ser posterior a la fecha de emisión.');
  }
  if (expires < day) {
    throw new Error('El apto médico informado ya está vencido.');
  }
  if (doctor.length < 3) {
    throw new Error('Indicá el nombre del profesional o centro médico.');
  }
  state.medicalCerts ??= [];
  const hasPending = state.medicalCerts.some(item => item.member === memberId && item.status === 'pending');
  if (hasPending) {
    throw new Error('Ya tenés una renovación de apto médico pendiente de revisión.');
  }
  const cert = {
    id: 'apto-' + crypto.randomUUID(),
    member: memberId,
    name: person.name,
    number: person.number,
    issued,
    expires,
    doctor,
    license,
    reference,
    status: 'pending',
    submittedAt: day,
    createdAt: new Date().toISOString()
  };
  state.medicalCerts.unshift(cert);
  return cert;
}

export function pendingMedicalCerts(state) {
  return (state.medicalCerts || []).filter(item => item.status === 'pending');
}

export function approveMedicalCert(state, certId, actor = 'Secretaría', day = today()) {
  const cert = (state.medicalCerts || []).find(item => item.id === certId && item.status === 'pending');
  if (!cert) throw new Error('No encontramos una solicitud de apto pendiente con ese identificador.');
  const account = current(state, cert.member);
  if (!account) throw new Error('No encontramos la cuenta del socio.');
  cert.status = 'approved';
  cert.reviewedBy = opTextOf(actor, 60);
  cert.reviewedAt = day;
  account.fit = cert.expires;
  log(state, cert.member, actor, 'Apto médico aprobado hasta ' + cert.expires + ' (' + cert.doctor + ').');
  opNotifyMember(
    account,
    'Apto médico aprobado',
    'Tu apto médico quedó vigente hasta el ' + cert.expires + '.',
    'carnet',
    day
  );
  return cert;
}

export function rejectMedicalCert(state, certId, reason, actor = 'Secretaría', day = today()) {
  const cleanReason = opTextOf(reason, 180);
  if (cleanReason.length < 5) throw new Error('Indicá el motivo del rechazo para avisarle al socio.');
  const cert = (state.medicalCerts || []).find(item => item.id === certId && item.status === 'pending');
  if (!cert) throw new Error('No encontramos una solicitud de apto pendiente con ese identificador.');
  const account = current(state, cert.member);
  cert.status = 'rejected';
  cert.reason = cleanReason;
  cert.reviewedBy = opTextOf(actor, 60);
  cert.reviewedAt = day;
  if (account) {
    log(state, cert.member, actor, 'Apto médico rechazado: ' + cleanReason);
    opNotifyMember(
      account,
      'Apto médico observado',
      'Necesitamos revisar tu apto médico: ' + cleanReason,
      'perfil',
      day
    );
  }
  return cert;
}

export function expiringFitness(state, withinDays = 30, day = today()) {
  const limit = shiftDay(day, Math.max(1, Number(withinDays) || 30));
  return registry(state)
    .filter(person => person.active)
    .map(person => {
      const account = current(state, person.id);
      const status = fitness(account, day);
      return {
        id: person.id,
        name: person.name,
        number: person.number,
        plan: person.plan,
        fit: account.fit || '',
        status
      };
    })
    .filter(item => item.status !== 'Vigente' || (item.fit && item.fit <= limit))
    .sort((a, b) => (a.fit || '0000-00-00').localeCompare(b.fit || '0000-00-00'));
}

/* Bloqueo de canchas y lista de espera de turnos --------------------------- */

export function activeCourtBlocks(state, day = today()) {
  return (state.courtBlocks || []).filter(item => item.active && item.date >= day);
}

export function findCourtBlock(state, slot) {
  if (!slot) return null;
  return (state.courtBlocks || []).find(
    item =>
      item.active &&
      item.facility === slot.facility &&
      item.date === slot.date &&
      item.start < slot.end &&
      slot.time < item.end
  ) || null;
}

export function isSlotBlocked(state, slot) {
  return Boolean(findCourtBlock(state, slot));
}

export function blockCourtSlot(state, values = {}, actor = 'Administración', day = today()) {
  const facility = opTextOf(values.facility || values.court, 60);
  const date = opTextOf(values.date, 10);
  const start = opTextOf(values.start, 5);
  const end = opTextOf(values.end, 5);
  const reason = opTextOf(values.reason, 120);
  if (!facility) throw new Error('Indicá la cancha o espacio a bloquear.');
  if (!opIsIsoDay(date) || date < day) throw new Error('Indicá una fecha igual o posterior a hoy.');
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end) || end <= start) {
    throw new Error('Indicá una franja horaria válida.');
  }
  if (reason.length < 4) throw new Error('Indicá el motivo del bloqueo (ej. mantenimiento, lluvia o torneo).');

  const conflict = Object.values(state.accounts || {}).some(account =>
    (account.reservations || []).some(
      booking => booking.facility === facility && booking.date === date && start < booking.end && booking.time < end
    )
  );
  if (conflict) {
    throw new Error('Ya hay un turno reservado en esa cancha y horario. Cancelalo o avisá antes de bloquear.');
  }

  state.courtBlocks ??= [];
  const overlap = state.courtBlocks.some(
    item => item.active && item.facility === facility && item.date === date && start < item.end && item.start < end
  );
  if (overlap) {
    throw new Error('Ya existe un bloqueo activo en esa cancha y franja horaria.');
  }

  const block = {
    id: 'blq-' + crypto.randomUUID(),
    facility,
    date,
    start,
    end,
    reason,
    active: true,
    createdBy: opTextOf(actor, 60),
    createdAt: day
  };
  state.courtBlocks.unshift(block);
  return block;
}

export function removeCourtBlock(state, blockId, actor = 'Administración', day = today()) {
  const block = (state.courtBlocks || []).find(item => item.id === blockId && item.active);
  if (!block) throw new Error('No encontramos un bloqueo activo con ese identificador.');
  block.active = false;
  block.removedBy = opTextOf(actor, 60);
  block.removedAt = day;
  return block;
}

export function joinCourtWaitlist(state, memberId, slotId, day = today()) {
  const person = registry(state).find(item => item.id === memberId && item.active);
  if (!person) throw new Error('Solo un socio activo puede anotarse en lista de espera.');
  const slot = makeSlots(day).find(item => item.id === slotId);
  if (!slot) throw new Error('Ese turno no existe.');
  if (isSlotBlocked(state, slot)) {
    throw new Error('La cancha está bloqueada en ese horario.');
  }
  if (!isSlotOccupied(state, slotId)) {
    throw new Error('Ese turno está libre: podés reservarlo directamente.');
  }
  const account = current(state, memberId);
  if (account.reservations.some(item => item.id === slotId)) {
    throw new Error('Ya tenés reservado ese turno.');
  }
  state.courtWaitlist ??= [];
  if (state.courtWaitlist.some(item => item.slotId === slotId && item.member === memberId && item.status === 'waiting')) {
    throw new Error('Ya estás en la lista de espera para ese horario.');
  }
  const entry = {
    id: 'cwait-' + crypto.randomUUID(),
    slotId,
    facility: slot.facility,
    date: slot.date,
    time: slot.time,
    end: slot.end,
    member: memberId,
    name: person.name,
    status: 'waiting',
    createdAt: day
  };
  state.courtWaitlist.push(entry);
  return entry;
}

export function leaveCourtWaitlist(state, memberId, slotId) {
  if (!state.courtWaitlist) return false;
  const before = state.courtWaitlist.length;
  state.courtWaitlist = state.courtWaitlist.filter(
    item => !(item.slotId === slotId && item.member === memberId && item.status === 'waiting')
  );
  return state.courtWaitlist.length < before;
}

export function notifyNextCourtWait(state, slotId, day = today()) {
  const next = (state.courtWaitlist || []).find(item => item.slotId === slotId && item.status === 'waiting');
  if (!next) return null;
  next.status = 'offered';
  next.offeredAt = day;
  const account = current(state, next.member);
  if (account) {
    opNotifyMember(
      account,
      'Se liberó el turno en lista de espera',
      next.facility + ' · ' + next.date + ' ' + next.time + ' ya está disponible para reservar.',
      'turnos',
      day
    );
  }
  return next;
}

export function courtOccupancy(state, day = today()) {
  const slots = makeSlots(day);
  const byCourt = new Map();
  for (const slot of slots) {
    if (!byCourt.has(slot.facility)) {
      byCourt.set(slot.facility, { facility: slot.facility, sport: slot.sport, total: 0, reserved: 0, blocked: 0, free: 0 });
    }
    const row = byCourt.get(slot.facility);
    row.total += 1;
    if (isSlotBlocked(state, slot)) row.blocked += 1;
    else if (isSlotOccupied(state, slot.id)) row.reserved += 1;
    else row.free += 1;
  }
  return Array.from(byCourt.values()).map(row => {
    const usable = row.total - row.blocked;
    return {
      ...row,
      rate: usable > 0 ? Math.round((row.reserved / usable) * 100) : 0
    };
  });
}

/* Becas, descuentos familiares y recordatorio por WhatsApp ------------------- */

export function saveScholarship(state, memberId, values = {}, actor = 'Administración', day = today()) {
  const person = registry(state).find(item => item.id === memberId);
  if (!person) throw new Error('No encontramos al socio.');
  const account = current(state, memberId);
  const percent = Number(values.percent);
  const reason = opTextOf(values.reason, 140);
  const until = opTextOf(values.until, 10);

  if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
    throw new Error('El porcentaje de beca o descuento debe estar entre 0 y 100.');
  }
  if (percent === 0) {
    account.scholarship = null;
    log(state, memberId, actor, 'Beca o descuento dado de baja' + (reason ? ': ' + reason : '.'));
    return null;
  }
  if (reason.length < 4) throw new Error('Indicá el motivo de la beca o convenio.');
  if (until && (!opIsIsoDay(until) || until < day)) {
    throw new Error('La fecha de vigencia debe ser válida y no anterior a hoy.');
  }

  account.scholarship = {
    percent,
    reason,
    until: until || '',
    updatedBy: opTextOf(actor, 60),
    updatedAt: day
  };
  log(state, memberId, actor, 'Beca del ' + percent + '% asignada (' + reason + ')' + (until ? ' hasta ' + until : '') + '.');
  return account.scholarship;
}

export function activeScholarship(account, day = today()) {
  const item = account?.scholarship;
  if (!item || !item.percent) return null;
  if (item.until && item.until < day) return null;
  return item;
}

export function applyScholarshipDiscount(amount, account, day = today()) {
  const clean = Math.max(0, Math.round(Number(amount) || 0));
  const item = activeScholarship(account, day);
  if (!item) return { original: clean, discount: 0, final: clean, percent: 0 };
  const discount = Math.round((clean * item.percent) / 100);
  return { original: clean, discount, final: Math.max(0, clean - discount), percent: item.percent };
}

export function whatsappCollectionMessage(state, memberId, day = today()) {
  const person = registry(state).find(item => item.id === memberId);
  if (!person) throw new Error('No encontramos al socio.');
  const account = current(state, memberId);
  const overdueItems = account.charges.filter(item => item.due < day);
  const overdueTotal = total(overdueItems);
  if (!overdueTotal) {
    return 'Hola ' + person.name + ', tu cuenta en Club Ciudad está al día. Podés consultar tu carnet y comprobantes en ' + PORTAL_URL;
  }
  const labels = overdueItems.slice(0, 3).map(item => item.label).join(', ');
  const more = overdueItems.length > 3 ? ' y ' + (overdueItems.length - 3) + ' más' : '';
  return (
    'Hola ' + person.name + ', te escribimos de Club Ciudad. ' +
    'Tenés un saldo vencido de $ ' + overdueTotal.toLocaleString('es-AR') +
    ' (' + labels + more + '). ' +
    'Podés revisarlo y regularizarlo desde tu portal: ' + PORTAL_URL
  );
}

export function whatsappLink(phone, message) {
  const digits = String(phone || '').replace(/\D+/g, '');
  if (digits.length < 8) return '';
  return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(String(message || ''));
}

/* Resumen consolidado 0.9.0 ------------------------------------------------ */

export function operationSummary(state, day = today()) {
  const expiring = expiringFitness(state, 30, day);
  const activeScholarships = registry(state).filter(person => activeScholarship(current(state, person.id), day)).length;
  return {
    pendingMedicalCerts: pendingMedicalCerts(state).length,
    expiringFitness: expiring.length,
    activeCourtBlocks: activeCourtBlocks(state, day).length,
    courtWaitlist: (state.courtWaitlist || []).filter(item => item.status === 'waiting').length,
    activeScholarships
  };
}
