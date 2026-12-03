/* ─────────────────────────────────────────────────────────────────────────────
   Google sign-in + cloud sync configuration (Firebase, free Spark plan).

   1. Paste the firebaseConfig object from:
      Firebase console → Project settings → General → Your apps → Web app → "SDK setup and configuration" (Config).
   2. Optional: restrict sign-in to your own Google account by listing your email in ALLOWED_EMAILS.

   This config is NOT a secret - Firebase web config is meant to be public. Your data is protected by
   the Firestore security rules in firestore.rules (each user can read/write only their own document).

   Leave it as null to use the portal without login (progress saved only in this browser).
   ───────────────────────────────────────────────────────────────────────────── */
window.EE_FIREBASE_CONFIG = {
  apiKey: "AIzaSyDB6aHZrSv_V_fuF1uBlqUHTgZMjylZBt0",
  authDomain: "elite-engineer.firebaseapp.com",
  projectId: "elite-engineer",
  storageBucket: "elite-engineer.firebasestorage.app",
  messagingSenderId: "963485192720",
  appId: "1:963485192720:web:7f90a6a3a4360cad1f7095"
};
window.EE_ALLOWED_EMAILS = ["gopishettianil16@gmail.com","gopishettianil@gmail.com","sahithiaele@gmail.com"];   // e.g. ["you@gmail.com"]; empty = any Google account (each sees only their own data)
