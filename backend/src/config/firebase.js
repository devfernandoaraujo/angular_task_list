const admin = require('firebase-admin');

/**
 * TODO: Initialize Firebase Admin SDK
 *
 * Requirements:
 * - Use environment variables (never hardcode credentials)
 * - Handle initialization errors gracefully
 * - Export the admin instance for use in middleware and controllers
 *
 * Hint: You'll need FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY
 * from your .env file. The private key needs special handling for newlines.
 */

// Your implementation here...

let app;

/**
 * Initialises Firebase Admin SDK once and returns the app instance.
 * Subsequent calls return the cached instance (singleton pattern).
 * Throws immediately if required env vars are missing — fail fast,
 * not silently at runtime when the first request arrives.
 */
function getFirebaseApp() {
  if (app) return app;

  // The private key is stored in .env with literal \n — we need real newlines
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL || !privateKey) {
    throw new Error(
      'Firebase config is incomplete. Check FIREBASE_PROJECT_ID, ' +
      'FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in your .env file.'
    );
  }

  app = admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey,
    }),
  });

  return app;
}

function getAuth() {
  getFirebaseApp();
  return admin.auth();
}

function getFirestore() {
  getFirebaseApp();
  return admin.firestore();
}

module.exports = { getFirebaseApp, getAuth, getFirestore };

