# AquaTransit — Smart QR Ferry Ticketing

Split into **two apps** that share the same Firebase / localStorage data:

| App | Folder | Who uses it |
|-----|--------|-------------|
| **Ticket PWA** | `ticket-app/` | Passengers — book tickets, show QR |
| **Gate Machine** | `gate-machine/` | Terminal staff — scan, gate, admin |

Shared code lives in `shared/` (CSS, data store, validation).

---

## Quick start

```powershell
cd qr-transport
python -m http.server 8765
```

Open **http://127.0.0.1:8765/** — pick Ticket App or Gate Machine.

- Ticket PWA: http://127.0.0.1:8765/ticket-app/
- Gate terminal: http://127.0.0.1:8765/gate-machine/

> Serve from `qr-transport` so both apps share the same origin and `localStorage` in demo mode.

---

## Project layout

```
qr-transport/
├── index.html              # Hub — links to both apps
├── shared/
│   ├── css/style.css
│   └── js/
│       ├── constants.js    # Stations, fares, validation codes
│       ├── firebase-init.js
│       ├── data-store.js   # Firestore + localStorage
│       ├── validation.js   # Entry / exit logic
│       ├── sound-engine.js
│       └── utils.js
├── ticket-app/             # Passenger PWA
│   ├── index.html
│   ├── manifest.webmanifest
│   ├── sw.js
│   └── js/app.js
└── gate-machine/           # Gate terminal
    ├── index.html
    └── js/app.js
```

---

## Firebase

Edit `shared/js/firebase-init.js` with your project config. Collections: `tickets`, `scan_logs`.

Without Firebase, both apps use **demo mode** (`aqt_tickets` / `aqt_logs` in localStorage).

---

## Flow

1. Passenger books on **Ticket PWA** → QR encodes `{"ticket_id":"TKT-...","v":1}`
2. Gate staff scans on **Gate Machine** → entry → in transit → exit → completed
3. **Admin** tab on gate machine shows tickets and scan logs

---

MIT License
