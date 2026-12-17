import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBjxupAA08iG2peX6ip8nYY-ysDlb76vZc",
  authDomain: "gastos-en-orden.firebaseapp.com",
  projectId: "gastos-en-orden",
  storageBucket: "gastos-en-orden.firebasestorage.app",
  messagingSenderId: "151024621087",
  appId: "1:151024621087:web:5a54978afe6395f0b8272a"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);