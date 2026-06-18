const Role = require("./Role_Schema");

// ─── Create ───────────────────────────────────────────────────────────────────
exports.createRole = async (roleData) => {
  const { role_name, permission, created_by } = roleData;

  const existing = await Role.findOne({ role_name });
  if (existing) throw new Error("Role already exists with this name");

  const lastRole = await Role.findOne().sort({ createdAt: -1 });
  let roleId = "ROL-001";
  if (lastRole?.roleId) {
    const n = parseInt(lastRole.roleId.split("-")[1], 10);
    roleId = `ROL-${String(n + 1).padStart(3, "0")}`;
  }

  const newRole = new Role({ roleId, role_name, created_by, permission: permission || {} });
  return await newRole.save();
};

// ─── Get all ──────────────────────────────────────────────────────────────────
exports.getAllRoles = async () => {
  return await Role.find().sort({ createdAt: -1 });
};

// ─── Get by roleId ────────────────────────────────────────────────────────────
exports.getRoleById = async (roleId) => {
  return await Role.findOne({ roleId });
};

// ─── Get by role_name ─────────────────────────────────────────────────────────
exports.getRoleByName = async (role_name) => {
  return await Role.findOne({ role_name });
};

// ─── Update permissions ───────────────────────────────────────────────────────
exports.updateRole = async (roleId, updateBody) => {
  return await Role.findOneAndUpdate(
    { roleId },
    { $set: updateBody },
    { new: true, runValidators: true }
  );
};

// ─── Delete ───────────────────────────────────────────────────────────────────
exports.deleteRole = async (roleId) => {
  return await Role.findOneAndDelete({ roleId });
};
