"use strict";

const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { verifyJws, membershipFromTransaction } = require("./apple");

initializeApp();

const PRODUCT_IDS = new Set([
  "com.aistudyhub.membership.monthly",
  "com.aistudyhub.membership.annual"
]);

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new HttpsError("failed-precondition", `Missing ${name}`);
  }
  return value;
}

async function writeMembership(uid, entitlement) {
  const db = getFirestore();
  await db.doc(`users/${uid}/private/membership`).set({
    active: entitlement.active === true,
    productId: entitlement.productId || "",
    originalTransactionId: entitlement.originalTransactionId || "",
    expiresDate: entitlement.expiresDate || null,
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });
}

exports.syncMembership = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in required.");
  }
  const signedTransaction = request.data && request.data.signedTransaction;
  const payload = verifyJws(signedTransaction);
  if (!PRODUCT_IDS.has(payload.productId)) {
    throw new HttpsError("invalid-argument", "Unknown membership product.");
  }
  const entitlement = membershipFromTransaction(payload, process.env.APPLE_BUNDLE_ID || "com.aistudyhub.app");
  await writeMembership(request.auth.uid, entitlement);
  return { active: entitlement.active };
});

exports.appStoreNotifications = onRequest(async (req, res) => {
  try {
    requiredEnv("APPLE_BUNDLE_ID");
    const signedPayload = req.body && req.body.signedPayload;
    const notification = verifyJws(signedPayload);
    const transactionInfo = notification.data && notification.data.signedTransactionInfo
      ? verifyJws(notification.data.signedTransactionInfo)
      : null;
    if (!transactionInfo) {
      res.status(400).send("missing-transaction");
      return;
    }
    const uid = transactionInfo.appAccountToken;
    if (!uid) {
      res.status(202).send("ignored");
      return;
    }
    const entitlement = membershipFromTransaction(transactionInfo, process.env.APPLE_BUNDLE_ID);
    const type = notification.notificationType;
    if (type === "EXPIRED" || type === "REVOKE" || type === "REFUND" || type === "GRACE_PERIOD_EXPIRED") {
      entitlement.active = false;
    }
    await writeMembership(uid, entitlement);
    res.status(200).send("ok");
  } catch (err) {
    res.status(400).send("invalid");
  }
});
