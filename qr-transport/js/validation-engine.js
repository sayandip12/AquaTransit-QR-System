// ============================================================
// QR VALIDATION ENGINE — core access control logic
// ============================================================
import { getTicket, updateTicket, logScan, serverTimestamp } from './ticket-service.js';

export const VALIDATION_RESULT = {
  ACCESS_GRANTED_ENTRY: 'ACCESS_GRANTED_ENTRY',
  ACCESS_GRANTED_EXIT:  'ACCESS_GRANTED_EXIT',
  ACCESS_DENIED_EXPIRED:'ACCESS_DENIED_EXPIRED',
  ACCESS_DENIED_INVALID:'ACCESS_DENIED_INVALID',
  ACCESS_DENIED_DATE:   'ACCESS_DENIED_DATE',
  ACCESS_DENIED_USED:   'ACCESS_DENIED_USED'
};

// Get today's date as YYYY-MM-DD
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

// ── MAIN VALIDATION FUNCTION ──────────────────────────────
export async function validateTicket(qrData) {
  let ticketId;

  // Parse QR payload — expect JSON with ticket_id
  try {
    const parsed = JSON.parse(qrData);
    ticketId = parsed.ticket_id;
  } catch {
    // Maybe raw ticket ID was encoded
    ticketId = qrData.trim();
  }

  if (!ticketId || !ticketId.startsWith('TKT-')) {
    return buildResult(VALIDATION_RESULT.ACCESS_DENIED_INVALID, null, 'Invalid QR code format.');
  }

  // Fetch from Firestore
  let ticket;
  try {
    ticket = await getTicket(ticketId);
  } catch (e) {
    return buildResult(VALIDATION_RESULT.ACCESS_DENIED_INVALID, null, 'Database error. Try again.');
  }

  if (!ticket) {
    return buildResult(VALIDATION_RESULT.ACCESS_DENIED_INVALID, null, 'Ticket not found in system.');
  }

  // Check date validity
  if (ticket.travel_date !== todayStr()) {
    await logScan(ticketId, VALIDATION_RESULT.ACCESS_DENIED_DATE, 'unknown');
    return buildResult(VALIDATION_RESULT.ACCESS_DENIED_DATE, ticket, `Ticket valid only on ${ticket.travel_date}.`);
  }

  // Already completed
  if (ticket.status === 'completed') {
    await logScan(ticketId, VALIDATION_RESULT.ACCESS_DENIED_EXPIRED, 'exit');
    return buildResult(VALIDATION_RESULT.ACCESS_DENIED_EXPIRED, ticket, 'Journey already completed.');
  }

  // Already expired / cancelled
  if (ticket.status === 'expired' || ticket.status === 'cancelled') {
    await logScan(ticketId, VALIDATION_RESULT.ACCESS_DENIED_EXPIRED, 'unknown');
    return buildResult(VALIDATION_RESULT.ACCESS_DENIED_EXPIRED, ticket, `Ticket is ${ticket.status}.`);
  }

  // FIRST SCAN → Entry
  if (!ticket.entry_used) {
    await updateTicket(ticketId, {
      entry_used: true,
      entry_time: new Date().toISOString(),
      status: 'in_transit'
    });
    await logScan(ticketId, VALIDATION_RESULT.ACCESS_GRANTED_ENTRY, 'entry');
    return buildResult(VALIDATION_RESULT.ACCESS_GRANTED_ENTRY, ticket, `Welcome aboard! Entry granted at ${formatTime(new Date())}`);
  }

  // SECOND SCAN → Exit
  if (ticket.entry_used && !ticket.exit_used) {
    await updateTicket(ticketId, {
      exit_used: true,
      exit_time: new Date().toISOString(),
      status: 'completed'
    });
    await logScan(ticketId, VALIDATION_RESULT.ACCESS_GRANTED_EXIT, 'exit');
    return buildResult(VALIDATION_RESULT.ACCESS_GRANTED_EXIT, ticket, `Journey complete! Exit granted at ${formatTime(new Date())}`);
  }

  // THIRD SCAN → Deny
  await logScan(ticketId, VALIDATION_RESULT.ACCESS_DENIED_USED, 'unknown');
  return buildResult(VALIDATION_RESULT.ACCESS_DENIED_USED, ticket, 'This ticket has already been fully used.');
}

function buildResult(code, ticket, message) {
  const isGranted = code === VALIDATION_RESULT.ACCESS_GRANTED_ENTRY || code === VALIDATION_RESULT.ACCESS_GRANTED_EXIT;
  return { code, ticket, message, granted: isGranted, timestamp: new Date().toISOString() };
}

function formatTime(d) {
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}
