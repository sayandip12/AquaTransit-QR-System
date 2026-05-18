import { VAL } from './constants.js';
import { fetchTicket, updateTicketFields, addScanLog } from './data-store.js';
import { todayStr, formatTime } from './utils.js';

export { VAL };

export async function validateTicket(qrData) {
  let ticketId;
  try {
    const parsed = JSON.parse(qrData);
    ticketId = parsed.ticket_id;
  } catch {
    ticketId = qrData.trim();
  }

  if (!ticketId || !ticketId.match(/^TKT-\d{8}-[A-Z0-9]+$/)) {
    return { code: VAL.ACCESS_DENIED_INVALID, ticket: null, message: 'Invalid QR code.', granted: false };
  }

  const ticket = await fetchTicket(ticketId);
  if (!ticket) {
    return { code: VAL.ACCESS_DENIED_INVALID, ticket: null, message: 'Ticket not found in system.', granted: false };
  }

  if (ticket.travel_date !== todayStr()) {
    await addScanLog(ticketId, VAL.ACCESS_DENIED_DATE, 'unknown');
    return { code: VAL.ACCESS_DENIED_DATE, ticket, message: `Ticket valid only on ${ticket.travel_date}.`, granted: false };
  }

  if (ticket.status === 'completed') {
    await addScanLog(ticketId, VAL.ACCESS_DENIED_EXPIRED, 'exit');
    return { code: VAL.ACCESS_DENIED_EXPIRED, ticket, message: 'Journey already completed.', granted: false };
  }

  if (ticket.status === 'expired' || ticket.status === 'cancelled') {
    await addScanLog(ticketId, VAL.ACCESS_DENIED_EXPIRED, 'unknown');
    return { code: VAL.ACCESS_DENIED_EXPIRED, ticket, message: `Ticket is ${ticket.status}.`, granted: false };
  }

  if (!ticket.entry_used) {
    const now = new Date().toISOString();
    await updateTicketFields(ticketId, { entry_used: true, entry_time: now, status: 'in_transit' });
    await addScanLog(ticketId, VAL.ACCESS_GRANTED_ENTRY, 'entry');
    const updated = { ...ticket, entry_used: true, entry_time: now, status: 'in_transit' };
    return { code: VAL.ACCESS_GRANTED_ENTRY, ticket: updated, message: `Welcome aboard! Entry at ${formatTime(now)}`, granted: true };
  }

  if (ticket.entry_used && !ticket.exit_used) {
    const now = new Date().toISOString();
    await updateTicketFields(ticketId, { exit_used: true, exit_time: now, status: 'completed' });
    await addScanLog(ticketId, VAL.ACCESS_GRANTED_EXIT, 'exit');
    const updated = { ...ticket, exit_used: true, exit_time: now, status: 'completed' };
    return { code: VAL.ACCESS_GRANTED_EXIT, ticket: updated, message: `Journey complete! Exit at ${formatTime(now)}`, granted: true };
  }

  await addScanLog(ticketId, VAL.ACCESS_DENIED_USED, 'unknown');
  return { code: VAL.ACCESS_DENIED_USED, ticket, message: 'Ticket fully used.', granted: false };
}
