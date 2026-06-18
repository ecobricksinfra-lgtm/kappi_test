const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Member = require("../../member/Member_Schema");
const { verifyFirebaseToken } = require("../../../utils/Firebase_Admin");
const UserService = require("../../user/User_Service");

// ─── Helper: Generate JWT ─────────────────────────────────────────────────────
const generateToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

// ─── 1. Member / Staff Login (Web Admin) ─────────────────────────────────────
/**
 * Used by: React Web Admin login page
 * Accepts email or phone + password (bcrypt compared)
 * Returns JWT token + member data (without password)
 */
exports.memberLogin = async ({ email, phone, password }) => {
  let filter = {};
  if (email) filter.email = email.toLowerCase().trim();
  if (phone) filter.phone = phone.trim();

  const member = await Member.findOne(filter);
  if (!member) {
    return { success: false, message: "No account found with these credentials." };
  }

  if (member.status === "Inactive") {
    return { success: false, message: "Your account has been deactivated. Contact admin." };
  }

  // Compare bcrypt hash
  const isMatch = await bcrypt.compare(password, member.member_password);
  if (!isMatch) {
    return { success: false, message: "Incorrect password." };
  }

  const token = generateToken({
    id: member._id,
    memberId: member.memberId,
    role: member.role,
    store: member.store,
  });

  const memberData = member.toObject();
  delete memberData.member_password;

  return { success: true, token, data: memberData };
};

// ─── 2. Customer Login via Firebase OTP (Flutter App) ────────────────────────
/**
 * Used by: Flutter app after Firebase OTP verification
 * Flutter sends the Firebase ID token → we verify it → create/fetch User → return JWT
 *
 * Flow:
 *   Flutter: firebase_auth verifies OTP → getIdToken() → POST /auth/firebase-login
 *   Backend: verifyFirebaseToken(idToken) → extract phone → findOrCreate User → return JWT
 */
exports.firebaseLogin = async (idToken) => {
  // Step 1: Verify Firebase ID token
  let decoded;
  try {
    decoded = await verifyFirebaseToken(idToken);
  } catch (err) {
    return { success: false, message: "Invalid or expired Firebase token." };
  }

  // Step 2: Extract phone — Firebase stores as E.164 e.g. +919876543210
  const phone = decoded.phone_number;
  if (!phone) {
    return { success: false, message: "No phone number found in Firebase token." };
  }

  // Step 3: Find or create User in MongoDB
  let user;
  try {
    user = await UserService.findOrCreateUserByPhone(phone);
  } catch (err) {
    return { success: false, message: "Failed to create user account: " + err.message };
  }

  if (user.status === "Blocked") {
    return { success: false, message: "Your account has been blocked. Contact support." };
  }

  // Step 4: Generate JWT for the customer app
  const token = generateToken({
    id: user._id,
    userId: user.userId,
    phone: user.phone,
    type: "customer",
  });

  return { success: true, token, data: user };
};

// ─── 3. Forgot Password ───────────────────────────────────────────────────────
exports.forgotPassword = async (email) => {
  const member = await Member.findOne({ email: email.toLowerCase().trim() });

  // Always respond the same way — prevents user enumeration
  if (!member) {
    return { success: true, message: "If that email exists, a reset link has been sent." };
  }

  const resetToken = jwt.sign(
    { memberId: member.memberId, purpose: "password_reset" },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );

  // TODO Phase 3: send email with resetToken link
  // await sendResetEmail(member.email, resetToken);

  return {
    success: true,
    message: "If that email exists, a reset link has been sent.",
    ...(process.env.NODE_ENV === "development" && { resetToken }),
  };
};

// ─── 4. Reset Password ────────────────────────────────────────────────────────
exports.resetPassword = async (resetToken, newPassword) => {
  let decoded;
  try {
    decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
  } catch {
    return { success: false, message: "Reset link is invalid or has expired." };
  }

  if (decoded.purpose !== "password_reset") {
    return { success: false, message: "Invalid reset token." };
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  await Member.findOneAndUpdate(
    { memberId: decoded.memberId },
    { member_password: hashedPassword }
  );

  return { success: true, message: "Password reset successfully. Please log in." };
};
