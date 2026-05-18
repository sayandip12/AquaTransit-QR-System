// ── West Bengal Ferry Ghat Network ───────────────────────────────────────────
// Approximate river-km from Howrah Ghat (hub = 0).
// Negative = south/downstream toward Bay of Bengal.
// Positive = north/upstream toward Tribeni.
// Fares are auto-generated: max(10, round(dist*1.8, -1)) rounded to nearest ₹5.
// ─────────────────────────────────────────────────────────────────────────────

const _KM = {
  // ── Bay of Bengal / South ──────────────────────
  'Sagar Ghat':             -68,
  'Namkhana Ghat':          -50,
  'Kakdwip Ghat':           -45,
  'Frasergunj Ghat':        -42,
  'Diamond Harbour Ghat':   -48,
  'Haldia Ghat':            -60,
  // ── Sundarbans / Basirhat ─────────────────────
  'Godkhali Ghat':          -30,
  'Basanti Ghat':           -28,
  'Canning Ghat':           -24,
  'Kultali Ghat':           -20,
  // ── South Kolkata / Garden Reach ─────────────
  'Garden Reach Ghat':      -8,
  'Metiabruz Ghat':         -5,
  'Botanical Garden Ghat':  -3,
  'Shibpur Ghat':           -1,
  // ── Core Kolkata (both banks) ─────────────────
  'Howrah Ghat':             0,
  'Chandpal Ghat':           1,
  'Armenian Ghat':           2,
  'Fairlie Place Ghat':      3,
  'Babu Ghat':               4,
  'Prinsep Ghat':            5,
  // ── North Kolkata / Hooghly District ─────────
  'Bally Ghat':             10,
  'Belur Ghat':             13,
  'Uttarpara Ghat':         18,
  'Konnagar Ghat':          22,
  'Serampore Ghat':         25,
  'Chandannagar Ghat':      31,
  'Chinsurah Ghat':         33,
  'Bandel Ghat':            37,
  'Tribeni Ghat':           44,
  // ── North 24 Parganas (east bank) ────────────
  'Naihati Ghat':           36,
  'Bhatpara Ghat':          40,
  'Jagaddal Ghat':          42,
};

function _fare(kmA, kmB) {
  const dist = Math.abs(kmA - kmB);
  const raw  = Math.max(10, dist * 1.8);
  return Math.round(raw / 5) * 5; // round to nearest ₹5
}

const _names = Object.keys(_KM);

// Build full fare matrix programmatically
const _matrix = {};
_names.forEach(from => {
  _matrix[from] = {};
  _names.forEach(to => {
    if (from !== to) _matrix[from][to] = _fare(_KM[from], _KM[to]);
  });
});

export const STATIONS   = _names;
export const FARE_MATRIX = _matrix;

export const VAL = {
  ACCESS_GRANTED_ENTRY: 'ACCESS_GRANTED_ENTRY',
  ACCESS_GRANTED_EXIT:  'ACCESS_GRANTED_EXIT',
  ACCESS_DENIED_EXPIRED:'ACCESS_DENIED_EXPIRED',
  ACCESS_DENIED_INVALID:'ACCESS_DENIED_INVALID',
  ACCESS_DENIED_DATE:   'ACCESS_DENIED_DATE',
  ACCESS_DENIED_USED:   'ACCESS_DENIED_USED'
};
