import { action, card, empty, escapeHtml, heading, list, row, status } from './ui.js';
import { current, facilities, formatDay, registry, today, total } from './domain.js';
import { fitness } from './records.js';
import {
  activeCourtBlocks,
  activeScholarship,
  courtOccupancy,
  expiringFitness,
  operationSummary,
  pendingMedicalCerts,
  whatsappCollectionMessage,
  whatsappLink
} from './operacion.js';

const opField = (label, control) => '<label class="field">' + label + control + '</label>';

export function medicalCertCard(state) {
  const account = current(state);
  const day = today();
  const fit = fitness(account, day);
  const tone = fit === 'Vigente' ? 'green' : fit === 'Por vencer' ? 'amber' : 'red';
  const pending = pendingMedicalCerts(state).find(item => item.member === state.memberId);
  const currentInfo = '<p>' + status('Apto: ' + fit, tone) + (account.fit ? ' · Vence ' + formatDay(account.fit) : '') + '</p>';
  if (pending) {
    return card(
      'Apto médico digital',
      currentInfo +
        '<p class="notice-bar">' +
        '<span>Tenés una renovación enviada el ' + formatDay(pending.submittedAt) +
        ' (' + escapeHtml(pending.doctor) + ', vence ' + formatDay(pending.expires) + '). Está <strong>pendiente de verificación</strong>.</span></p>'
    );
  }
  return card(
    'Apto médico digital',
    currentInfo +
      '<form id="medical-cert-form">' +
      '<div class="grid two">' +
      opField('Fecha de emisión', '<input name="issued" type="date" value="' + day + '" required>') +
      opField('Fecha de vencimiento', '<input name="expires" type="date" required>') +
      '</div>' +
      opField('Profesional o centro médico', '<input name="doctor" required minlength="3" maxlength="80" placeholder="Ej. Dra. Gómez / Centro Médico">') +
      '<div class="grid two">' +
      opField('Matrícula (opcional)', '<input name="license" maxlength="40" placeholder="Ej. MN 12345">') +
      opField('Comprobante (referencia demo)', '<input name="reference" maxlength="80" placeholder="Ej. apto-2027.pdf">') +
      '</div>' +
      '<button class="button primary">Informar renovación</button>' +
      '</form>'
  );
}

export function operacionAdminPage(state, role = 'direccion') {
  const day = today();
  const summary = operationSummary(state, day);
  const pending = pendingMedicalCerts(state);
  const expiring = expiringFitness(state, 30, day);
  const blocks = activeCourtBlocks(state, day);
  const occupancy = courtOccupancy(state, day);
  const people = registry(state).filter(person => person.active);
  const scholarships = people
    .map(person => ({ person, item: activeScholarship(current(state, person.id), day) }))
    .filter(entry => entry.item);
  const overduePeople = people
    .map(person => {
      const account = current(state, person.id);
      const due = total(account.charges.filter(charge => charge.due < day));
      return { person, account, due };
    })
    .filter(entry => entry.due > 0)
    .sort((a, b) => b.due - a.due)
    .slice(0, 12);

  const kpis =
    '<div class="grid cards">' +
    card('Aptos pendientes', '<strong class="kpi">' + summary.pendingMedicalCerts + '</strong><p>Por revisar en Secretaría</p>') +
    card('Aptos a revisar', '<strong class="kpi">' + summary.expiringFitness + '</strong><p>Vencidos o próximos 30 días</p>') +
    card('Bloqueos de cancha', '<strong class="kpi">' + summary.activeCourtBlocks + '</strong><p>Canchas con franja bloqueada</p>') +
    card('Espera en turnos', '<strong class="kpi">' + summary.courtWaitlist + '</strong><p>Socios esperando horario</p>') +
    card('Becas vigentes', '<strong class="kpi">' + summary.activeScholarships + '</strong><p>Descuentos porcentuales activos</p>') +
    '</div>';

  const pendingCard = card(
    'Bandeja de aptos médicos',
    pending.length
      ? list(
          pending
            .map(cert =>
              row(
                escapeHtml(cert.name) + ' · ' + escapeHtml(cert.number),
                escapeHtml(cert.doctor) + (cert.license ? ' (' + escapeHtml(cert.license) + ')' : '') + ' · Vence ' + formatDay(cert.expires) + (cert.reference ? ' · ' + escapeHtml(cert.reference) : ''),
                '<div class="actions">' +
                  action('approve-medical', 'Aprobar', cert.id, 'primary') +
                  action('reject-medical', 'Rechazar', cert.id, 'quiet') +
                  '</div>',
                'avisos'
              )
            )
            .join('')
        )
      : empty('No hay renovaciones de apto médico pendientes.')
  );

  const expiringCard = card(
    'Aptos vencidos o por vencer (30 días)',
    expiring.length
      ? list(
          expiring
            .slice(0, 15)
            .map(item =>
              row(
                escapeHtml(item.name),
                escapeHtml(item.number) + ' · ' + (item.fit ? formatDay(item.fit) : 'Sin fecha'),
                status(item.status, item.status === 'Por vencer' ? 'amber' : 'red'),
                'carnet'
              )
            )
            .join('')
        )
      : empty('Todos los socios activos tienen el apto al día.')
  );

  const blockForm =
    '<form id="court-block-form">' +
    '<div class="grid two">' +
    opField(
      'Cancha o espacio',
      '<select name="facility" required>' +
        facilities.map(place => '<option value="' + escapeHtml(place.name) + '">' + escapeHtml(place.name) + ' (' + escapeHtml(place.sport) + ')</option>').join('') +
        '</select>'
    ) +
    opField('Fecha', '<input name="date" type="date" min="' + day + '" value="' + day + '" required>') +
    '</div>' +
    '<div class="grid two">' +
    opField('Desde', '<input name="start" type="time" value="09:00" required>') +
    opField('Hasta', '<input name="end" type="time" value="12:00" required>') +
    '</div>' +
    opField('Motivo', '<input name="reason" required minlength="4" maxlength="120" placeholder="Ej. Mantenimiento, lluvia o torneo">') +
    '<button class="button primary">Bloquear franja</button>' +
    '</form>';

  const blocksCard = card(
    'Bloqueo de canchas',
    blockForm +
      (blocks.length
        ? '<h3 class="section-title">Bloqueos activos</h3>' +
          list(
            blocks
              .map(block =>
                row(
                  escapeHtml(block.facility) + ' · ' + formatDay(block.date),
                  block.start + ' a ' + block.end + ' · ' + escapeHtml(block.reason),
                  action('remove-court-block', 'Liberar', block.id, 'quiet'),
                  'turnos'
                )
              )
              .join('')
          )
        : '')
  );

  const occupancyCard = card(
    'Ocupación de canchas (próximos 7 días)',
    '<table class="data-table"><thead><tr><th>Cancha</th><th>Deporte</th><th>Libres</th><th>Reservados</th><th>Bloqueados</th><th>Ocupación</th></tr></thead><tbody>' +
      occupancy
        .map(
          item =>
            '<tr><td>' +
            escapeHtml(item.facility) +
            '</td><td>' +
            escapeHtml(item.sport) +
            '</td><td>' +
            item.free +
            '</td><td>' +
            item.reserved +
            '</td><td>' +
            item.blocked +
            '</td><td>' +
            item.rate +
            '%</td></tr>'
        )
        .join('') +
      '</tbody></table>'
  );

  const scholarshipCard = card(
    'Becas y descuentos familiares',
    '<form id="scholarship-form">' +
      '<div class="grid two">' +
      opField(
        'Socio',
        '<select name="memberId" required>' +
          people.map(person => '<option value="' + escapeHtml(person.id) + '">' + escapeHtml(person.name) + ' (' + escapeHtml(person.number) + ')</option>').join('') +
          '</select>'
      ) +
      opField('Porcentaje (0 quita la beca)', '<input name="percent" type="number" min="0" max="100" step="1" value="25" required>') +
      '</div>' +
      '<div class="grid two">' +
      opField('Motivo o convenio', '<input name="reason" required minlength="4" maxlength="140" placeholder="Ej. Beca deportiva / Convenio familiar">') +
      opField('Vigente hasta (opcional)', '<input name="until" type="date" min="' + day + '">') +
      '</div>' +
      '<button class="button primary">Guardar beca</button>' +
      '</form>' +
      (scholarships.length
        ? '<h3 class="section-title">Becas vigentes</h3>' +
          list(
            scholarships
              .map(({ person, item }) =>
                row(
                  escapeHtml(person.name) + ' · ' + item.percent + '%',
                  escapeHtml(item.reason) + (item.until ? ' · Hasta ' + formatDay(item.until) : ' · Sin vencimiento'),
                  status('Activa', 'green'),
                  'cuenta'
                )
              )
              .join('')
          )
        : empty('No hay becas activas registradas.'))
  );

  const whatsappCard = card(
    'Cobranza por WhatsApp (borradores)',
    overduePeople.length
      ? list(
          overduePeople
            .map(({ person, account, due }) => {
              const msg = whatsappCollectionMessage(state, person.id, day);
              const link = whatsappLink(account.contact?.phone, msg);
              return row(
                escapeHtml(person.name) + ' · $ ' + due.toLocaleString('es-AR'),
                escapeHtml(msg),
                '<div class="actions">' +
                  action('copy-wa', 'Copiar', person.id, 'quiet') +
                  (link ? '<a class="button" href="' + escapeHtml(link) + '" target="_blank" rel="noopener">Abrir</a>' : '') +
                  '</div>',
                'cobranza'
              );
            })
            .join('')
        )
      : empty('No hay socios con deuda vencida para contactar.')
  );

  return (
    heading('Operación 0.9', 'Aptos médicos, bloqueos de canchas, becas y borradores de cobranza.') +
    (role === 'socio' ? '<p class="notice-bar">Vista administrativa de demostración.</p>' : '') +
    kpis +
    '<div class="grid split">' +
    pendingCard +
    expiringCard +
    '</div>' +
    '<div class="grid split">' +
    blocksCard +
    occupancyCard +
    '</div>' +
    '<div class="grid split">' +
    scholarshipCard +
    whatsappCard +
    '</div>'
  );
}
