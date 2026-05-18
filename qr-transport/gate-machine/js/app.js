import { VAL, validateTicket } from '../../shared/js/validation.js';
import { getAllTickets, getScanLogs, firebaseAvailable, saveTicket, DEMO_STORE } from '../../shared/js/data-store.js';
import { formatTime, formatDateTime, stationAbbr, showToast, initClock, todayStr } from '../../shared/js/utils.js';
import { playSuccess, playError, playScanBeep } from '../../shared/js/sound-engine.js';

const DEMO_TKT_ID = 'TKT-00000000-DEMO01';

// Inject / reset a fresh demo ticket so Demo Entry always works cleanly
async function resetDemoTicket() {
  const ticket = {
    ticket_id:       DEMO_TKT_ID,
    passenger_name:  'Demo Passenger',
    from:            'Howrah Ghat',
    to:              'Chandpal Ghat',
    amount:          10,
    travel_date:     todayStr(),
    passenger_count: 1,
    entry_used:      false,
    exit_used:       false,
    status:          'active',
    entry_time:      null,
    exit_time:       null,
    created_at:      new Date().toISOString()
  };
  // Write directly to demo store (bypasses Firebase check)
  DEMO_STORE.tickets[DEMO_TKT_ID] = ticket;
  DEMO_STORE.save();
}

let gateStats = { entries: 0, exits: 0, denied: 0 };
let recentScans = [];
let gateScanner = null;
let mainScanner = null;
let mainScannerRunning = false;
let gateScannerRunning = false;
let gateTimeout = null;
let allTickets = [];

window.showPage = function (id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  document.querySelectorAll('.nav-tab').forEach(t => {
    if (t.dataset.page === id) t.classList.add('active');
  });
  if (id === 'admin') loadAdminData();
};

window.toggleMobileMenu = function () {
  document.getElementById('mobileNav').classList.toggle('open');
};

function setGateState(state, message) {
  const frame = document.getElementById('gateFrame');
  const panels = document.getElementById('gatePanels');
  const icon = document.getElementById('gateIcon');
  const msg = document.getElementById('gateMessage');
  const lightB = document.getElementById('gateLightBar');
  const floor = document.getElementById('gateFloor');
  const label = document.getElementById('gateStatusLabel');
  frame.classList.remove('state-granted', 'state-denied');
  panels.classList.remove('gate-open');
  lightB.className = 'gate-light-bar';
  floor.className = 'gate-floor';
  msg.className = 'gate-message';
  label.className = 'gate-status-label';
  if (state === 'granted_entry' || state === 'granted_exit') {
    frame.classList.add('state-granted');
    panels.classList.add('gate-open');
    lightB.classList.add('granted');
    floor.classList.add('granted');
    msg.classList.add('granted');
    label.classList.add('granted');
    icon.textContent = state === 'granted_entry' ? '\u2705' : '\ud83d\udeb6';
    msg.textContent = message || (state === 'granted_entry' ? 'ENTRY GRANTED' : 'EXIT GRANTED');
    label.textContent = state === 'granted_entry' ? '\u2705 ENTRY GRANTED' : '\ud83d\udeb6 EXIT GRANTED';
    playSuccess();
    if (gateTimeout) clearTimeout(gateTimeout);
    gateTimeout = setTimeout(() => setGateState('locked'), 3000);
  } else if (state === 'denied') {
    frame.classList.add('state-denied');
    lightB.classList.add('denied');
    floor.classList.add('denied');
    msg.classList.add('denied');
    label.classList.add('denied');
    icon.textContent = '\u274c';
    msg.textContent = message || 'ACCESS DENIED';
    label.textContent = '\u274c ACCESS DENIED';
    playError();
    if (gateTimeout) clearTimeout(gateTimeout);
    gateTimeout = setTimeout(() => setGateState('locked'), 2500);
  } else {
    msg.classList.add('locked');
    label.classList.add('locked');
    icon.textContent = '\ud83d\udd12';
    msg.textContent = 'SCAN QR TO ENTER';
    label.textContent = '\ud83d\udd12 LOCKED';
  }
}

window.triggerGateDemo = async function (type) {
  if (type === 'granted_entry') {
    // Reset the demo ticket to 'active' then do a real entry scan
    await resetDemoTicket();
    const result = await validateTicket(DEMO_TKT_ID);
    await processValidationResult(result);
    showToast('Demo: ' + result.message, result.granted ? 'success' : 'error');
  } else if (type === 'granted_exit') {
    // Ensure demo ticket is in_transit then do a real exit scan
    const existing = DEMO_STORE.tickets[DEMO_TKT_ID];
    if (!existing || existing.status !== 'in_transit') {
      showToast('Click DEMO ENTRY first, then DEMO EXIT.', 'info');
      return;
    }
    const result = await validateTicket(DEMO_TKT_ID);
    await processValidationResult(result);
    showToast('Demo: ' + result.message, result.granted ? 'success' : 'error');
  } else {
    // Deny demo — use an invalid id
    const result = await validateTicket('TKT-INVALID-000000');
    await processValidationResult(result);
    showToast('Demo: ' + result.message, 'error');
  }
};

function updateGateEvent(type, result, ticketId) {
  const time = new Date().toLocaleTimeString('en-IN', { hour12: true });
  document.getElementById('lastGateEvent').innerHTML =
    '<div style="font-family:var(--font-mono);font-size:0.8rem;">' +
    '<span style="color:var(--text-dim);">' + time + '</span> &middot; ' +
    '<span style="color:var(--neon-cyan);">' + ticketId + '</span> &middot; ' +
    '<span style="color:' + (result === 'GRANTED' ? 'var(--neon-green)' : 'var(--neon-red)') + ';">' + type + '</span></div>';
}

async function processValidationResult(result) {
  playScanBeep();
  const { code, ticket, message, granted } = result;
  if (code === VAL.ACCESS_GRANTED_ENTRY) {
    setGateState('granted_entry', 'ENTRY GRANTED');
    gateStats.entries++;
    document.getElementById('gateStatEntries').textContent = gateStats.entries;
    updateGateEvent('ENTRY', 'GRANTED', ticket?.ticket_id || '?');
  } else if (code === VAL.ACCESS_GRANTED_EXIT) {
    setGateState('granted_exit', 'EXIT GRANTED');
    gateStats.exits++;
    document.getElementById('gateStatExits').textContent = gateStats.exits;
    updateGateEvent('EXIT', 'GRANTED', ticket?.ticket_id || '?');
  } else {
    setGateState('denied', 'ACCESS DENIED');
    gateStats.denied++;
    document.getElementById('gateStatDenied').textContent = gateStats.denied;
    updateGateEvent(code.replace('ACCESS_DENIED_', ''), 'DENIED', ticket?.ticket_id || '?');
  }
  const panel = document.getElementById('scanResultPanel');
  if (panel) {
    panel.className = 'result-panel ' + (granted ? 'granted' : 'denied');
    document.getElementById('resultCode').className = 'result-code ' + (granted ? 'granted' : 'denied');
    document.getElementById('resultCode').textContent = code;
    document.getElementById('resultMessage').textContent = message;
    document.getElementById('resultDetails').textContent = ticket
      ? ticket.passenger_name + ' \u00b7 ' + ticket.from + ' \u2192 ' + ticket.to + ' \u00b7 \u20b9' + ticket.amount
      : 'No ticket data';
  }
  if (ticket && document.getElementById('lastScannedTicket')) {
    document.getElementById('lastScannedTicket').style.display = 'block';
    document.getElementById('lastTicketInfo').innerHTML =
      '<div style="font-family:var(--font-mono);font-size:0.78rem;">' +
      ticket.ticket_id + ' &middot; ' + ticket.passenger_name + ' &middot; ' + ticket.status + '</div>';
  }
  recentScans.unshift({ code, message, ticket, time: new Date().toISOString() });
  if (recentScans.length > 10) recentScans.pop();
  renderRecentScans();
}

function renderRecentScans() {
  const el = document.getElementById('recentScansList');
  if (!el) return;
  if (!recentScans.length) {
    el.innerHTML = '<div style="color:var(--text-dim);font-size:0.8rem;text-align:center;padding:1rem;">No scans yet</div>';
    return;
  }
  el.innerHTML = recentScans.map(s =>
    '<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(0,212,255,0.05);">' +
    '<div style="font-family:var(--font-mono);font-size:0.72rem;color:var(--text-secondary);">' + (s.ticket?.ticket_id || 'INVALID') + '</div>' +
    '<span class="badge badge-' + (s.code.includes('GRANTED') ? 'granted' : 'denied') + '" style="font-size:0.6rem;">' + s.code.replace('ACCESS_', '').replace('_', ' ') + '</span>' +
    '<div style="font-size:0.68rem;color:var(--text-dim);">' + formatTime(s.time) + '</div></div>'
  ).join('');
}

window.validateManual = async function () {
  const id = document.getElementById('manualTicketId').value.trim().toUpperCase();
  if (!id) { showToast('Enter a ticket ID.', 'error'); return; }
  const result = await validateTicket(id);
  await processValidationResult(result);
  showToast(result.message, result.granted ? 'success' : 'error');
};

window.validateGateManual = async function () {
  const id = document.getElementById('gateManualId').value.trim().toUpperCase();
  if (!id) { showToast('Enter a ticket ID.', 'error'); return; }
  const result = await validateTicket(id);
  await processValidationResult(result);
  document.getElementById('gateManualId').value = '';
  showToast(result.message, result.granted ? 'success' : 'error');
  showPage('gate');
};

function onScanSuccess(decodedText) {
  if (mainScannerRunning) {
    stopScanner();
    validateTicket(decodedText).then(async (result) => {
      await processValidationResult(result);
      showToast(result.message, result.granted ? 'success' : 'error');
      const badge = document.getElementById('scannerStatusBadge');
      if (badge) {
        badge.textContent = 'SCAN COMPLETE';
        badge.style.color = result.granted ? 'var(--neon-green)' : 'var(--neon-red)';
      }
    });
  }
}

function onGateScanSuccess(decodedText) {
  if (gateScannerRunning) {
    stopGateScanner();
    validateTicket(decodedText).then(async (result) => {
      await processValidationResult(result);
      showToast(result.message, result.granted ? 'success' : 'error');
    });
  }
}

function onScanError() {}

window.startScanner = function () {
  if (mainScannerRunning) return;
  document.getElementById('startScanBtn').disabled = true;
  document.getElementById('stopScanBtn').disabled = false;
  const badge = document.getElementById('scannerStatusBadge');
  if (badge) { badge.textContent = 'SCANNING...'; badge.style.color = 'var(--neon-green)'; }
  const H = window.Html5Qrcode;
  mainScanner = new H('qr-reader');
  H.getCameras().then((cameras) => {
    if (cameras && cameras.length) {
      mainScannerRunning = true;
      mainScanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 } }, onScanSuccess, onScanError)
        .catch(() => { showToast('Camera error.', 'error'); stopScanner(); });
    } else { showToast('No camera found.', 'error'); stopScanner(); }
  }).catch(() => { showToast('Camera permission denied.', 'error'); stopScanner(); });
};

window.stopScanner = function () {
  if (mainScanner && mainScannerRunning) { mainScanner.stop().catch(() => {}); mainScannerRunning = false; }
  const startBtn = document.getElementById('startScanBtn');
  const stopBtn = document.getElementById('stopScanBtn');
  if (startBtn) startBtn.disabled = false;
  if (stopBtn) stopBtn.disabled = true;
  const badge = document.getElementById('scannerStatusBadge');
  if (badge) { badge.textContent = 'IDLE'; badge.style.color = ''; }
};

window.startGateScanner = function () {
  if (gateScannerRunning) return;
  document.getElementById('startGateScanBtn').disabled = true;
  document.getElementById('stopGateScanBtn').disabled = false;
  const H = window.Html5Qrcode;
  gateScanner = new H('gate-qr-reader');
  H.getCameras().then((cameras) => {
    if (cameras && cameras.length) {
      gateScannerRunning = true;
      gateScanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 180, height: 180 } }, onGateScanSuccess, onScanError)
        .catch(() => { showToast('Camera error.', 'error'); stopGateScanner(); });
    } else { showToast('No camera found.', 'error'); stopGateScanner(); }
  }).catch(() => { showToast('Camera permission denied.', 'error'); stopGateScanner(); });
};

window.stopGateScanner = function () {
  if (gateScanner && gateScannerRunning) { gateScanner.stop().catch(() => {}); gateScannerRunning = false; }
  const startBtn = document.getElementById('startGateScanBtn');
  const stopBtn = document.getElementById('stopGateScanBtn');
  if (startBtn) startBtn.disabled = false;
  if (stopBtn) stopBtn.disabled = true;
};

window.loadAdminData = async function () {
  const tickets = await getAllTickets();
  allTickets = tickets;
  document.getElementById('statTotal').textContent = tickets.length;
  document.getElementById('statActive').textContent = tickets.filter(t => t.status === 'active').length;
  document.getElementById('statCompleted').textContent = tickets.filter(t => t.status === 'completed').length;
  document.getElementById('statInTransit').textContent = tickets.filter(t => t.status === 'in_transit').length;
  document.getElementById('ticketCount').textContent = tickets.length + ' ticket(s)';
  renderTicketsTable(tickets);
  renderLogsTable(await getScanLogs(50));
};

function renderTicketsTable(tickets) {
  const tbody = document.getElementById('ticketsTableBody');
  if (!tickets.length) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:2rem;color:var(--text-dim);">No tickets</td></tr>';
    return;
  }
  tbody.innerHTML = tickets.map(t =>
    '<tr><td style="color:var(--neon-cyan);">' + t.ticket_id + '</td><td>' + t.passenger_name + '</td>' +
    '<td>' + stationAbbr(t.from) + ' \u2192 ' + stationAbbr(t.to) + '</td><td>' + t.travel_date + '</td>' +
    '<td style="color:var(--neon-amber);">\u20b9' + t.amount + '</td><td><span class="badge badge-' + t.status + '">' + t.status + '</span></td>' +
    '<td>' + (t.entry_time ? '\u2705 ' + formatTime(t.entry_time) : '\u2014') + '</td>' +
    '<td>' + (t.exit_time ? '\u2705 ' + formatTime(t.exit_time) : '\u2014') + '</td></tr>'
  ).join('');
}

function renderLogsTable(logs) {
  const tbody = document.getElementById('scanLogsTableBody');
  if (!logs.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:2rem;color:var(--text-dim);">No logs</td></tr>';
    return;
  }
  tbody.innerHTML = logs.map(l => {
    const granted = l.result && l.result.includes('GRANTED');
    const time = l.timestamp
      ? (typeof l.timestamp === 'string' ? formatTime(l.timestamp) : formatTime(l.timestamp.toDate?.()?.toISOString() || new Date().toISOString()))
      : '\u2014';
    return '<tr><td>' + time + '</td><td style="color:var(--neon-cyan);">' + l.ticket_id + '</td><td>' + (l.type || '\u2014') + '</td>' +
      '<td><span class="badge badge-' + (granted ? 'granted' : 'denied') + '">' + (l.result || '').replace('ACCESS_', '').replace(/_/g, ' ') + '</span></td></tr>';
  }).join('');
}

window.filterTickets = function () {
  const q = document.getElementById('adminSearch').value.toLowerCase();
  if (!q) { renderTicketsTable(allTickets); return; }
  const filtered = allTickets.filter(t =>
    t.ticket_id.toLowerCase().includes(q) || t.passenger_name.toLowerCase().includes(q) ||
    t.from.toLowerCase().includes(q) || t.to.toLowerCase().includes(q)
  );
  renderTicketsTable(filtered);
  document.getElementById('ticketCount').textContent = filtered.length + ' of ' + allTickets.length;
};

setGateState('locked');
initClock();
loadAdminData();

const modeEl = document.getElementById('dataMode');
if (modeEl) modeEl.textContent = firebaseAvailable ? 'Firebase LIVE' : 'Demo (localStorage)';

console.log('%c\ud83d\udeaa AquaTransit Gate Machine', 'color:#00ff88;font-weight:bold;');
