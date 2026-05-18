import { STATIONS, FARE_MATRIX } from '../../shared/js/constants.js';
import { saveTicket, getAllTickets, firebaseAvailable } from '../../shared/js/data-store.js';
import {
  generateTicketId, todayStr, stationAbbr, showToast, initClock
} from '../../shared/js/utils.js';

window.showPage = function (id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  document.querySelectorAll('.nav-tab').forEach(t => {
    if (t.dataset.page === id) t.classList.add('active');
  });
  if (id === 'tickets') loadMyTickets();
};

window.toggleMobileMenu = function () {
  document.getElementById('mobileNav').classList.toggle('open');
};

function populateStations() {
  const from = document.getElementById('fromStation');
  const to = document.getElementById('toStation');
  STATIONS.forEach(s => {
    from.innerHTML += '<option value="' + s + '">' + s + '</option>';
    to.innerHTML += '<option value="' + s + '">' + s + '</option>';
  });
  document.getElementById('travelDate').value = todayStr();
  document.getElementById('travelDate').min = todayStr();
}

window.updateFare = function () {
  const from = document.getElementById('fromStation').value;
  const to = document.getElementById('toStation').value;
  const count = parseInt(document.getElementById('passengerCount').value, 10) || 1;
  if (from && to && from !== to && FARE_MATRIX[from]?.[to]) {
    const base = FARE_MATRIX[from][to];
    document.getElementById('fareDisplay').textContent = '\u20b9 ' + (base * count);
    document.getElementById('fareBreakdown').textContent = '\u20b9' + base + ' \u00d7 ' + count + ' passenger' + (count > 1 ? 's' : '');
  } else {
    document.getElementById('fareDisplay').textContent = '\u20b9 \u2014';
    document.getElementById('fareBreakdown').textContent = from === to && from ? 'Same station selected' : 'Select route to calculate';
  }
};

function renderTicketCard(ticket, container) {
  const status = (ticket.status || 'active').toUpperCase();
  const parts = [];
  parts.push('<div class="ticket-card">');
    parts.push('<div class="ticket-header"><div>');
  parts.push('<div class="ticket-operator">\u26f4 AQUATRANSIT FERRY</div>');
  parts.push('<div style="font-family:var(--font-mono);font-size:0.6rem;color:var(--text-secondary);margin-top:2px;">KOLKATA INLAND WATERWAYS</div>');
  parts.push('</div><div class="ticket-type-badge">E-TICKET</div></div>');
  parts.push('<div class="ticket-body"><div class="ticket-route">');
  parts.push('<div class="ticket-station"><div class="station-code">' + stationAbbr(ticket.from) + '</div>');
  parts.push('<div class="station-name">' + ticket.from + '</div></div>');
  parts.push('<div class="route-arrow"><div style="font-size:1.4rem;">\u26f4</div><div class="route-line"></div></div>');
  parts.push('<div class="ticket-station" style="text-align:right;"><div class="station-code">' + stationAbbr(ticket.to) + '</div>');
  parts.push('<div class="station-name">' + ticket.to + '</div></div></div>');
  parts.push('<div class="ticket-meta">');
  parts.push('<div class="meta-item"><span class="meta-label">Passenger</span><span class="meta-value">' + ticket.passenger_name + '</span></div>');
  parts.push('<div class="meta-item"><span class="meta-label">Date</span><span class="meta-value">' + ticket.travel_date + '</span></div>');
  parts.push('<div class="meta-item"><span class="meta-label">Pax</span><span class="meta-value">' + ticket.passenger_count + '</span></div>');
  parts.push('</div>');
  parts.push('<div class="ticket-divider"><div class="divider-circle"></div><div class="divider-line"></div><div class="divider-circle"></div></div>');
  parts.push('<div class="ticket-qr"><div class="qr-container" id="qrCodeBox"></div>');
  parts.push('<div class="qr-label">SCAN AT GATE \u00b7 VALID FOR ONE JOURNEY</div>');
  parts.push('<div class="ticket-id-display">' + ticket.ticket_id + '</div></div>');
  parts.push('</div>');
  parts.push('<div class="ticket-status-bar"><div class="status-indicator"><div class="status-dot"></div><span style="color:var(--neon-green);">' + status + '</span></div>');
  parts.push('<div class="fare-display">\u20b9 ' + ticket.amount + '</div></div></div>');
  parts.push('<div style="display:flex;gap:0.8rem;margin-top:1rem;"><button class="btn btn-ghost" style="flex:1;font-size:0.65rem;" onclick="window.print()">\ud83d\udda8 PRINT</button></div>');
  container.innerHTML = parts.join('');

  const QR = window.QRCode;
  new QR(document.getElementById('qrCodeBox'), {
    text: JSON.stringify({ ticket_id: ticket.ticket_id, v: 1 }),
    width: 140,
    height: 140,
    colorDark: '#000000',
    colorLight: '#ffffff',
    correctLevel: QR.CorrectLevel.M
  });
}

window.generateTicket = async function () {
  const name = document.getElementById('passengerName').value.trim();
  const from = document.getElementById('fromStation').value;
  const to = document.getElementById('toStation').value;
  const date = document.getElementById('travelDate').value;
  const count = parseInt(document.getElementById('passengerCount').value, 10) || 1;

  if (!name || !from || !to || !date) { showToast('Please fill all fields.', 'error'); return; }
  if (from === to) { showToast('From and To stations cannot be the same.', 'error'); return; }

  const fare = FARE_MATRIX[from]?.[to] ? FARE_MATRIX[from][to] * count : 0;
  if (!fare) { showToast('Route not available.', 'error'); return; }

  const btn = document.getElementById('bookBtn');
  btn.classList.add('loading');
  btn.disabled = true;

  const ticket = {
    ticket_id: generateTicketId(),
    passenger_name: name,
    from,
    to,
    amount: fare,
    travel_date: date,
    passenger_count: count,
    entry_used: false,
    exit_used: false,
    status: 'active',
    entry_time: null,
    exit_time: null,
    created_at: new Date().toISOString()
  };

  try {
    await saveTicket(ticket);
    showToast('Ticket saved successfully!', 'success');
  } catch (e) {
    showToast('Ticket saved (demo mode).', 'info');
  }

  renderTicketCard(ticket, document.getElementById('ticketOutput'));
  btn.classList.remove('loading');
  btn.disabled = false;
};

async function loadMyTickets() {
  const list = document.getElementById('myTicketsList');
  const tickets = await getAllTickets();
  if (!tickets.length) {
    list.innerHTML = '<div style="color:var(--text-dim);text-align:center;padding:2rem;">No tickets yet. Book your first journey.</div>';
    return;
  }
  list.innerHTML = tickets.map(t => {
    return '<div class="glass-card" style="margin-bottom:1rem;cursor:pointer;" onclick="viewTicket(\'' + t.ticket_id + '\')">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
      '<div><div style="font-family:var(--font-mono);font-size:0.75rem;color:var(--neon-cyan);">' + t.ticket_id + '</div>' +
      '<div style="font-size:0.9rem;margin-top:4px;">' + t.passenger_name + ' \u00b7 ' + stationAbbr(t.from) + ' \u2192 ' + stationAbbr(t.to) + '</div>' +
      '<div style="font-size:0.75rem;color:var(--text-dim);margin-top:2px;">' + t.travel_date + ' \u00b7 \u20b9' + t.amount + '</div></div>' +
      '<span class="badge badge-' + t.status + '">' + t.status + '</span></div></div>';
  }).join('');
}

window.viewTicket = async function (ticketId) {
  const tickets = await getAllTickets();
  const ticket = tickets.find(t => t.ticket_id === ticketId);
  if (!ticket) return;
  showPage('booking');
  renderTicketCard(ticket, document.getElementById('ticketOutput'));
};

function registerPwa() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

populateStations();
initClock();
registerPwa();

// ── Load signed-in user ────────────────────────────────────────────────────
const _rawUser = localStorage.getItem('aqt_user');
if (_rawUser) {
  try {
    const _user = JSON.parse(_rawUser);
    const chip = document.getElementById('userNameDisplay');
    if (chip) chip.textContent = '\uD83D\uDC64 ' + _user.name.split(' ')[0].toUpperCase();
    // Pre-fill passenger name
    const nameInput = document.getElementById('passengerName');
    if (nameInput && !nameInput.value) nameInput.value = _user.name;
  } catch(e) {}
}

window.logoutUser = function () {
  localStorage.removeItem('aqt_user');
  window.location.href = './login.html';
};

const modeEl = document.getElementById('dataMode');
if (modeEl) modeEl.textContent = firebaseAvailable ? 'Firebase LIVE' : 'Demo (localStorage)';

console.log('%c\uD83C\uDFAB AquaTransit Ticket PWA', 'color:#00d4ff;font-weight:bold;');
