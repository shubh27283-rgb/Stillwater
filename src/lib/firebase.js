import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";
import "firebase/compat/storage";

// Drop in your real Firebase config or inject via Vite env vars
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBhP4yEn5HVSGryo-JTgn8TeeIjD1CumLo",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "stillwater-f3c1d.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "stillwater-f3c1d",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "stillwater-f3c1d.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "243307231828",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:243307231828:web:e8438258adae75b4e2cbc1",
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

export const auth = firebase.auth();
export const db = firebase.firestore();
export const fbStorage = firebase.storage();
export const FieldValue = firebase.firestore.FieldValue;
export default firebase;
