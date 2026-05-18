// ============================================================
// TICKET SERVICE — handles all Firestore ticket operations
// ============================================================
import { db, collection, doc, setDoc, getDoc, updateDoc, getDocs, query, orderBy, serverTimestamp }
  from './firebase-config.js';

// Generate a unique ticket ID: TKT-YYYYMMDD-XXXXXX
export function generateTicketId() {
  const date = new Date();
  const dateStr = date.toISOString().slice(0,10).replace(/-/g,'');
  const rand = Math.random().toString(36).substring(2,8).toUpperCase();
  return `TKT-${dateStr}-${rand}`;
}

// Fare matrix (in INR ₹) between ferry stations
const FARE_MATRIX = {
  'Howrah Ghat':      { 'Chandpal Ghat': 10, 'Armenian Ghat': 12, 'Babu Ghat': 8,  'Prinsep Ghat': 15, 'Botanical Garden': 25 },
  'Chandpal Ghat':    { 'Howrah Ghat': 10,   'Armenian Ghat': 8,  'Babu Ghat': 10, 'Prinsep Ghat': 12, 'Botanical Garden': 20 },
  'Armenian Ghat':    { 'Howrah Ghat': 12,   'Chandpal Ghat': 8,  'Babu Ghat': 8,  'Prinsep Ghat': 10, 'Botanical Garden': 18 },
  'Babu Ghat':        { 'Howrah Ghat': 8,    'Chandpal Ghat': 10, 'Armenian Ghat': 8, 'Prinsep Ghat': 8, 'Botanical Garden': 15 },
  'Prinsep Ghat':     { 'Howrah Ghat': 15,   'Chandpal Ghat': 12, 'Armenian Ghat': 10, 'Babu Ghat': 8, 'Botanical Garden': 12 },
  'Botanical Garden': { 'Howrah Ghat': 25,   'Chandpal Ghat': 20, 'Armenian Ghat': 18, 'Babu Ghat': 15, 'Prinsep Ghat': 12 }
};

export function calculateFare(from, to, passengers) {
  if (!FARE_MATRIX[from] || !FARE_MATRIX[from][to]) return 0;
  return FARE_MATRIX[from][to] * passengers;
}

export function getStations() {
  return Object.keys(FARE_MATRIX);
}

// Save a new ticket to Firestore
export async function saveTicket(ticketData) {
  const ticketRef = doc(db, 'tickets', ticketData.ticket_id);
  await setDoc(ticketRef, {
    ...ticketData,
    created_at: serverTimestamp()
  });
  return ticketData.ticket_id;
}

// Fetch a ticket by ID
export async function getTicket(ticketId) {
  const ticketRef = doc(db, 'tickets', ticketId);
  const snap = await getDoc(ticketRef);
  if (snap.exists()) return { id: snap.id, ...snap.data() };
  return null;
}

// Update ticket fields
export async function updateTicket(ticketId, fields) {
  const ticketRef = doc(db, 'tickets', ticketId);
  await updateDoc(ticketRef, fields);
}

// Fetch all tickets (for admin)
export async function getAllTickets() {
  const q = query(collection(db, 'tickets'), orderBy('created_at', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// Log a scan event
export async function logScan(ticketId, result, type) {
  const logId = `LOG-${Date.now()}-${Math.random().toString(36).substr(2,5).toUpperCase()}`;
  const logRef = doc(db, 'scan_logs', logId);
  await setDoc(logRef, {
    ticket_id: ticketId,
    result,
    type,
    timestamp: serverTimestamp()
  });
}

// Fetch scan logs (for admin)
export async function getScanLogs(limitCount = 50) {
  const q = query(collection(db, 'scan_logs'), orderBy('timestamp', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.slice(0, limitCount).map(d => ({ id: d.id, ...d.data() }));
}
