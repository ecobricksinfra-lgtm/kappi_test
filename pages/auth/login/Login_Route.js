const express = require("express");
const router = express.Router();
const LoginController = require("./Login_Controller");

// ── Web Admin Login ─────────────────────────────────────────────────────────
// POST /auth/login
// Body: { email?, phone?, password }
// Returns: { token, data: memberObject }
router.post("/login", LoginController.memberLogin);

// ── Flutter Customer Login via Firebase OTP ─────────────────────────────────
// POST /auth/firebase-login
// Body: { idToken: "<Firebase ID Token from flutter firebase_auth>" }
// Returns: { token, data: userObject }
router.post("/firebase-login", LoginController.firebaseLogin);

// ── Forgot Password ──────────────────────────────────────────────────────────
// POST /auth/forgot-password
// Body: { email }
router.post("/forgot-password", LoginController.forgotPassword);

// ── Reset Password ───────────────────────────────────────────────────────────
// POST /auth/reset-password
// Body: { resetToken, newPassword }
router.post("/reset-password", LoginController.resetPassword);

module.exports = router;
