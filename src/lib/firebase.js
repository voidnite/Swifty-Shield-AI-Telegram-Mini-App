import { initializeApp } from "firebase/app";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  updateDoc
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const firebaseEnabled = Object.values(firebaseConfig).every(Boolean);

const app = firebaseEnabled ? initializeApp(firebaseConfig) : null;
const db = app ? getFirestore(app) : null;

export function getUserKey(user) {
  return String(user?.chat_id || user?.username || "local-demo-user");
}

export async function getAlerts(userKey) {
  if (!db) return [];
  const alertsQuery = query(collection(db, "users", userKey, "alerts"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(alertsQuery);
  return snapshot.docs.map((alertDoc) => ({ id: alertDoc.id, ...alertDoc.data() }));
}

export async function saveAlert(userKey, alert) {
  if (!db) return { id: crypto.randomUUID(), ...alert };
  const saved = await addDoc(collection(db, "users", userKey, "alerts"), {
    ...alert,
    createdAt: serverTimestamp()
  });
  return { id: saved.id, ...alert };
}

export async function removeAlert(userKey, alertId) {
  if (!db || !alertId) return;
  await deleteDoc(doc(db, "users", userKey, "alerts", alertId));
}

export async function updateAlert(userKey, alertId, alert) {
  if (!db || !alertId) return { id: alertId, ...alert };
  await updateDoc(doc(db, "users", userKey, "alerts", alertId), {
    ...alert,
    updatedAt: serverTimestamp()
  });
  return { id: alertId, ...alert };
}

export async function saveScanHistory(userKey, scan) {
  if (!db) return;
  await addDoc(collection(db, "users", userKey, "scanHistory"), {
    ...scan,
    createdAt: serverTimestamp()
  });
}

export async function saveWalletCheckHistory(userKey, check) {
  if (!db) return;
  await addDoc(collection(db, "users", userKey, "walletCheckHistory"), {
    ...check,
    createdAt: serverTimestamp()
  });
}
