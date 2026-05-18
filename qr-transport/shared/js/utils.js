export function generateTicketId() {
  const d = new Date();
  const ds = d.toISOString().slice(0, 10).replace(/-/g, '');
  const r = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TKT-${ds}-${r}`;
}

export function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN') + ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function todayStr() {
  // Use local date so IST timezone (UTC+5:30) doesn't mismatch UTC date at night
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function stationAbbr(name) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 3);
}

export function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const node = document.createElement('div');
  node.className = `toast toast-${type}`;
  node.textContent = msg;
  container.appendChild(node);
  setTimeout(() => {
    node.style.opacity = '0';
    node.style.transition = 'opacity 0.3s';
    setTimeout(() => node.remove(), 300);
  }, 3500);
}

export function initClock() {
  const timeEl = document.getElementById('navTime');
  const dateEl = document.getElementById('navDate');
  if (!timeEl) return;
  function tick() {
    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString('en-IN', { hour12: false });
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
    }
  }
  setInterval(tick, 1000);
  tick();
}
