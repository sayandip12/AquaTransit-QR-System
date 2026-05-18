import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, doc, setDoc, getDoc, updateDoc, getDocs,
         query, orderBy, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

export const firebaseConfig = {
  apiKey:            "AIzaSyDEMO_REPLACE_WITH_YOUR_KEY",
  authDomain:        "qr-transport-demo.firebaseapp.com",
  projectId:         "qr-transport-demo",
  storageBucket:     "qr-transport-demo.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123456789:web:abcdef123456"
};

let db = null;
let firebaseAvailable = false;

// Only try to init Firebase when real credentials are provided.
// Demo keys (containing 'DEMO') → skip entirely → localStorage mode.
const isRealConfig = !firebaseConfig.apiKey.includes('DEMO') &&
                     firebaseConfig.projectId !== 'qr-transport-demo';

if (isRealConfig) {
  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    firebaseAvailable = true;
    console.log('%c🔥 Firebase connected', 'color:#ffaa00;font-weight:bold;');
  } catch (e) {
    console.warn('Firebase init failed — demo/localStorage mode', e.message);
  }
} else {
  console.info('%c📦 AquaTransit running in Demo mode (localStorage). Add real Firebase credentials to firebase-init.js to enable live sync.', 'color:#00d4ff;');
}

export { db, collection, doc, setDoc, getDoc, updateDoc, getDocs, query, orderBy, serverTimestamp, firebaseAvailable };

