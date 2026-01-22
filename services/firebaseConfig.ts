import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyB34ej-pnVvs7mZBSJxmKfw7EjY4ITx1gE",
  authDomain: "minutes-master.firebaseapp.com",
  projectId: "minutes-master",
  storageBucket: "minutes-master.firebasestorage.app",
  messagingSenderId: "69973867210",
  appId: "1:69973867210:web:b63c6f97f7c0b8198e1233",
  measurementId: "G-409X6H943J"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Auth
export const auth = getAuth(app);

export default app;
