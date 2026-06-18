const jwt = require("jsonwebtoken");

/**
 * authMiddleware
 * Verifies the JWT token in the Authorization header.
 * Attaches the decoded payload to req.member or req.user.
 *
 * Usage in route files:
 *   const { authMiddleware } = require("../../middleware/Auth");
 *   router.get("/protected", authMiddleware, Controller.method);
 *
 * Flutter / React must send:
 *   Authorization: Bearer <token>
 */
const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access denied. No token provided.",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach decoded payload to request — available in controllers as req.member
    req.member = decoded;

    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired. Please log in again.",
      });
    }
    return res.status(401).json({
      success: false,
      message: "Invalid token.",
    });
  }
};

/**
 * optionalAuth
 * Like authMiddleware but does NOT block the request if no token is present.
 * Useful for routes that behave differently for authenticated vs guest users.
 */
const optionalAuth = (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      req.member = jwt.verify(token, process.env.JWT_SECRET);
    }
  } catch (_) {
    // Ignore invalid token — treat as guest
  }
  next();
};

/**
 * requireRole
 * Role-based access control — use after authMiddleware.
 * 
 * Usage:
 *   router.delete("/user/:id", authMiddleware, requireRole(["Admin", "Manager"]), Controller.delete);
 *
 * @param {string[]} allowedRoles - Array of role strings that can access the route
 */
const requireRole = (allowedRoles) => (req, res, next) => {
  if (!req.member) {
    return res.status(401).json({ success: false, message: "Not authenticated." });
  }

  if (!allowedRoles.includes(req.member.role)) {
    return res.status(403).json({
      success: false,
      message: `Access denied. Required role: ${allowedRoles.join(" or ")}`,
    });
  }

  next();
};

module.exports = { authMiddleware, optionalAuth, requireRole };


/**
 * requirePermission
 * Checks if the logged-in member's role has access to a specific module + action.
 * Admin role bypasses all checks.
 *
 * Usage:
 *   router.delete("/...", authMiddleware, requirePermission("user_management", "delete"), Controller.delete);
 *
 * @param {string} module  - e.g. "user_management"
 * @param {string} action  - "view" | "add" | "edit" | "delete" | "download" | "tab_access"
 */
const Role = require("../pages/roles/Role_Schema");

const requirePermission = (module, action = "tab_access") => async (req, res, next) => {
  if (!req.member) return res.status(401).json({ success: false, message: "Not authenticated." });

  // Admin bypasses all permission checks
  if (req.member.role === "Admin") return next();

  try {
    const role = await Role.findOne({ role_name: req.member.role });
    if (!role) return res.status(403).json({ success: false, message: "Role not found." });

    const perm = role.permission?.[module];
    if (!perm) return res.status(403).json({ success: false, message: `No access to ${module}.` });

    const allowed =
      action === "tab_access"
        ? perm.tab_access
        : perm.tab_access && (perm.taboption?.all || perm.taboption?.[action]);

    if (!allowed) {
      return res.status(403).json({ success: false, message: `You do not have ${action} permission on ${module}.` });
    }

    next();
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
};

module.exports = { authMiddleware, optionalAuth, requireRole, requirePermission };
