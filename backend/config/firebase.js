const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

let firebaseApp = null;

function initFirebase() {
  if (!firebaseApp) {
    const existingApps = getApps();
    if (existingApps.length > 0) {
      firebaseApp = existingApps[0];
      return firebaseApp;
    }

    try {
      const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');

      firebaseApp = initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          project_id: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          client_email: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: privateKey,
          private_key: privateKey,
        }),
      });
      console.log(`[Firebase Admin] Initialized successfully for project: ${process.env.FIREBASE_PROJECT_ID}`);
    } catch (error) {
      console.error('[Firebase Admin Initialization Error]:', error.message);
    }
  }
  return firebaseApp;
}

/**
 * Verify a Firebase ID Token generated on the client
 */
async function verifyFirebaseIdToken(idToken) {
  const app = initFirebase();
  try {
    const auth = getAuth(app);
    const decodedToken = await auth.verifyIdToken(idToken);
    return decodedToken;
  } catch (error) {
    console.error('[Firebase Token Verification Error]:', error.message);
    throw new Error('Invalid or expired Firebase ID token');
  }
}

module.exports = {
  initFirebase,
  verifyFirebaseIdToken,
};
