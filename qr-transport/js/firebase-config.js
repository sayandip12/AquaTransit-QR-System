// ============================================================
// FIREBASE CONFIGURATION
// Replace these values with your own Firebase project config
// ============================================================
const firebaseConfig = {
  apiKey: "AIzaSyDEMO_REPLACE_WITH_YOUR_KEY",
  authDomain: "qr-transport-demo.firebaseapp.com",
  projectId: "qr-transport-demo",
  storageBucket: "qr-transport-demo.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef123456"
};

// Initialize Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, doc, setDoc, getDoc, updateDoc, getDocs, query, orderBy, limit, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export { db, collection, doc, setDoc, getDoc, updateDoc, getDocs, query, orderBy, limit, where, serverTimestamp };
