const RoleService = require("./Role_Service");

const ok  = (res, data, st=200) => res.status(st).json({ success: true,  data });
const err = (res, e,   st=400) => res.status(st).json({ success: false, message: e.message });

// POST /role/createrole
exports.createRole = async (req, res) => {
  try {
    const role = await RoleService.createRole({ ...req.body, created_by: req.member.role });
    ok(res, role, 201);
  } catch (e) { err(res, e); }
};

// GET /role/getallroles
exports.getAllRoles = async (req, res) => {
  try { ok(res, await RoleService.getAllRoles()); }
  catch (e) { err(res, e, 500); }
};

// GET /role/:roleId
exports.getRoleById = async (req, res) => {
  try {
    const role = await RoleService.getRoleById(req.params.roleId);
    if (!role) return err(res, new Error("Role not found"), 404);
    ok(res, role);
  } catch (e) { err(res, e, 500); }
};

// GET /role/byname?role_name=Manager
exports.getRoleByName = async (req, res) => {
  try {
    const role = await RoleService.getRoleByName(req.query.role_name);
    if (!role) return err(res, new Error("Role not found"), 404);
    ok(res, role);
  } catch (e) { err(res, e, 500); }
};

// PUT /role/:roleId
exports.updateRole = async (req, res) => {
  try {
    const role = await RoleService.updateRole(req.params.roleId, req.body);
    if (!role) return err(res, new Error("Role not found"), 404);
    ok(res, role);
  } catch (e) { err(res, e); }
};

// DELETE /role/:roleId
exports.deleteRole = async (req, res) => {
  try {
    await RoleService.deleteRole(req.params.roleId);
    ok(res, { message: "Role deleted successfully" });
  } catch (e) { err(res, e, 500); }
};
