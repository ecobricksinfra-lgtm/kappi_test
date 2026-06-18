const LoginService = require("./Login_Service");

// ─── Member / Staff Login (Web Admin) ────────────────────────────────────────
exports.memberLogin = async (req, res) => {
  try {
    const { email, phone, password } = req.body;

    if (!password || (!email && !phone)) {
      return res.status(400).json({
        success: false,
        message: "Email/Phone and Password are required.",
      });
    }

    const result = await LoginService.memberLogin({ email, phone, password });

    if (!result.success) {
      return res.status(401).json(result);
    }

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token: result.token,
      data: result.data,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Customer Firebase Login (Flutter App) ───────────────────────────────────
exports.firebaseLogin = async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: "Firebase idToken is required.",
      });
    }

    const result = await LoginService.firebaseLogin(idToken);

    if (!result.success) {
      return res.status(401).json(result);
    }

    // 201 for new users, 200 for existing — Flutter can use this to show
    // onboarding for first-time users if needed
    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token: result.token,
      data: result.data,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Forgot Password ──────────────────────────────────────────────────────────
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: "Email is required." });
    }

    const result = await LoginService.forgotPassword(email);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Reset Password ───────────────────────────────────────────────────────────
exports.resetPassword = async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;

    if (!resetToken || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "resetToken and newPassword are required.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters.",
      });
    }

    const result = await LoginService.resetPassword(resetToken, newPassword);
    const status = result.success ? 200 : 400;
    return res.status(status).json(result);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
