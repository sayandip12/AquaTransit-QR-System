import {
  db, doc, setDoc, getDoc, updateDoc, getDocs, collection, query, orderBy, serverTimestamp, firebaseAvailable
} from './firebase-init.js';

export const DEMO_STORE = {
  get tickets() {
    // Always re-read from localStorage so cross-tab/cross-page changes are visible
    return JSON.parse(localStorage.getItem('aqt_tickets') || '{}');
  },
  get logs() {
    return JSON.parse(localStorage.getItem('aqt_logs') || '[]');
  },
  save(tickets, logs) {
    if (tickets !== undefined) localStorage.setItem('aqt_tickets', JSON.stringify(tickets));
    if (logs    !== undefined) localStorage.setItem('aqt_logs',    JSON.stringify(logs));
  }
};

export async function saveTicket(ticket) {
  if (firebaseAvailable) {
    try {
      await setDoc(doc(db, 'tickets', ticket.ticket_id), { ...ticket, created_at: serverTimestamp() });
      return;
    } catch (e) { /* fall through */ }
  }
  const tickets = DEMO_STORE.tickets;
  tickets[ticket.ticket_id] = ticket;
  DEMO_STORE.save(tickets, undefined);
}

export async function fetchTicket(ticketId) {
  if (firebaseAvailable) {
    try {
      const snap = await getDoc(doc(db, 'tickets', ticketId));
      if (snap.exists()) return { id: snap.id, ...snap.data() };
    } catch (e) { /* fall through */ }
  }
  return DEMO_STORE.tickets[ticketId] || null;
}

export async function updateTicketFields(ticketId, fields) {
  if (firebaseAvailable) {
    try {
      await updateDoc(doc(db, 'tickets', ticketId), fields);
      return;
    } catch (e) { /* fall through */ }
  }
  const tickets = DEMO_STORE.tickets;
  if (tickets[ticketId]) {
    Object.assign(tickets[ticketId], fields);
    DEMO_STORE.save(tickets, undefined);
  }
}

export async function addScanLog(ticketId, result, type) {
  const log = { ticket_id: ticketId, result, type, timestamp: new Date().toISOString() };
  if (firebaseAvailable) {
    try {
      await setDoc(doc(db, 'scan_logs', `LOG-${Date.now()}`), { ...log, timestamp: serverTimestamp() });
      return;
    } catch (e) { /* fall through */ }
  }
  const logs = DEMO_STORE.logs;
  logs.unshift(log);
  if (logs.length > 100) logs.pop();
  DEMO_STORE.save(undefined, logs);
}

export async function getAllTickets() {
  if (firebaseAvailable) {
    try {
      const q = query(collection(db, 'tickets'), orderBy('created_at', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) { /* fall through */ }
  }
  return Object.values(DEMO_STORE.tickets).sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
}

export async function getScanLogs(limit = 50) {
  if (firebaseAvailable) {
    try {
      const q = query(collection(db, 'scan_logs'), orderBy('timestamp', 'desc'));
      const snap = await getDocs(q);
      return snap.docs.slice(0, limit).map(d => ({ id: d.id, ...d.data() }));
    } catch (e) { /* fall through */ }
  }
  return DEMO_STORE.logs.slice(0, limit);
}

export { firebaseAvailable };
