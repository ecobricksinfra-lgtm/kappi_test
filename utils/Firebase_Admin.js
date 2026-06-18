const admin = require("firebase-admin");
const path = require("path");
const fs = require("fs");

let firebaseApp;

/**
 * Initialise Firebase Admin SDK.
 * Called once at server startup from server.js.
 * Uses the service account JSON file path from .env.
 */
const initFirebaseAdmin = () => {
  if (admin.apps.length > 0) {
    firebaseApp = admin.apps[0];
    return;
  }

  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

  if (!serviceAccountPath) {
    console.warn(
      "⚠️  FIREBASE_SERVICE_ACCOUNT_PATH not set in .env — Firebase features disabled"
    );
    return;
  }

  const resolvedPath = path.resolve(serviceAccountPath);

  if (!fs.existsSync(resolvedPath)) {
    console.warn(
      `⚠️  Firebase service account file not found at: ${resolvedPath}`
    );
    console.warn(
      "   Download it from: Firebase Console → Project Settings → Service Accounts"
    );
    return;
  }

  try {
    const serviceAccount = require(resolvedPath);

    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });

    console.log("✅ Firebase Admin SDK initialised");
  } catch (err) {
    console.error("❌ Firebase Admin init failed:", err.message);
  }
};

/**
 * Verify a Firebase ID token sent from the Flutter app.
 * Returns the decoded token payload (contains uid, phone_number, etc.)
 *
 * @param {string} idToken - Firebase ID token from flutter firebase_auth
 * @returns {Promise<admin.auth.DecodedIdToken>}
 */
const verifyFirebaseToken = async (idToken) => {
  if (!admin.apps.length) {
    throw new Error("Firebase Admin SDK is not initialised");
  }

  const decoded = await admin.auth().verifyIdToken(idToken);
  return decoded;
};

/**
 * Send a push notification to a single device via FCM.
 *
 * @param {string} fcmToken  - Device FCM registration token
 * @param {string} title     - Notification title
 * @param {string} body      - Notification body text
 * @param {object} data      - Optional key-value data payload
 * @returns {Promise<string>} - FCM message ID
 */
const sendPushNotification = async (fcmToken, title, body, data = {}) => {
  if (!admin.apps.length) {
    throw new Error("Firebase Admin SDK is not initialised");
  }

  const message = {
    token: fcmToken,
    notification: { title, body },
    data: Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, String(v)])
    ),
    android: {
      priority: "high",
      notification: { sound: "default", clickAction: "FLUTTER_NOTIFICATION_CLICK" },
    },
    apns: {
      payload: { aps: { sound: "default", badge: 1 } },
    },
  };

  return await admin.messaging().send(message);
};

/**
 * Send a push notification to a topic (e.g. kitchen staff for a store).
 *
 * @param {string} topic - FCM topic name (e.g. "kitchen_STO-1")
 */
const sendTopicNotification = async (topic, title, body, data = {}) => {
  if (!admin.apps.length) {
    throw new Error("Firebase Admin SDK is not initialised");
  }

  const message = {
    topic,
    notification: { title, body },
    data: Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, String(v)])
    ),
  };

  return await admin.messaging().send(message);
};

module.exports = {
  initFirebaseAdmin,
  verifyFirebaseToken,
  sendPushNotification,
  sendTopicNotification,
};
