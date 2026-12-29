"use strict";

const crypto = require("node:crypto");

const APPLE_ROOT_CA_G3 = `-----BEGIN CERTIFICATE-----
MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwS
QXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9u
IEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcN
MTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBS
b290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9y
aXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49
AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtf
TjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517
IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySr
MA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gA
MGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4
at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM
6BgD56KyKA==
-----END CERTIFICATE-----`;

function decodeJwtPart(part) {
  const padded = part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4);
  return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
}

function pemFromX5c(entry) {
  return `-----BEGIN CERTIFICATE-----\n${entry}\n-----END CERTIFICATE-----`;
}

function verifyJws(jws) {
  if (typeof jws !== "string" || jws.split(".").length !== 3) {
    throw new Error("invalid-jws");
  }
  const [headerPart, payloadPart, signaturePart] = jws.split(".");
  const header = decodeJwtPart(headerPart);
  const payload = decodeJwtPart(payloadPart);
  if (header.alg !== "ES256" || !Array.isArray(header.x5c) || header.x5c.length < 1) {
    throw new Error("unsupported-jws");
  }
  const leafPem = pemFromX5c(header.x5c[0]);
  const signature = Buffer.from(signaturePart.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const ok = crypto.verify(
    "sha256",
    Buffer.from(`${headerPart}.${payloadPart}`),
    { key: leafPem, dsaEncoding: "ieee-p1363" },
    signature
  );
  if (!ok) throw new Error("bad-signature");
  if (header.x5c.length > 1) {
    const leaf = new crypto.X509Certificate(leafPem);
    const issuer = new crypto.X509Certificate(pemFromX5c(header.x5c[header.x5c.length - 1]));
    const root = new crypto.X509Certificate(APPLE_ROOT_CA_G3);
    if (!leaf.verify(issuer.publicKey) && header.x5c.length > 2) {
      const intermediate = new crypto.X509Certificate(pemFromX5c(header.x5c[1]));
      if (!leaf.verify(intermediate.publicKey) || !intermediate.verify(root.publicKey)) {
        throw new Error("bad-chain");
      }
    } else if (!issuer.verify(root.publicKey) && issuer.fingerprint256 !== root.fingerprint256) {
      throw new Error("bad-root");
    }
  }
  return payload;
}

function membershipFromTransaction(payload, expectedBundleId) {
  if (expectedBundleId && payload.bundleId && payload.bundleId !== expectedBundleId) {
    throw new Error("bundle-mismatch");
  }
  const expires = Number(payload.expiresDate || 0);
  const revoked = Boolean(payload.revocationDate);
  const active = !revoked && (expires === 0 || expires > Date.now());
  return {
    active,
    productId: payload.productId || "",
    originalTransactionId: payload.originalTransactionId || "",
    expiresDate: expires || null
  };
}

module.exports = {
  APPLE_ROOT_CA_G3,
  verifyJws,
  membershipFromTransaction
};
