const MemberService = require("./Member_Service");

exports.createMember = async (req, res) => {
  try {
    const created_by = req.query.role;
    if (!created_by) {
      return res.status(400).json({ message: "role query param is required" });
    }

    const result = await MemberService.createMember(req.body, created_by);

    res.status(201).json({
      success: true,
      message: "Member created successfully.",
      data: result.member,
      // Return temporary password once so admin can share with the new staff member
      temporaryPassword: result.temporaryPassword,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getAllMembers = async (req, res) => {
  try {
    const members = await MemberService.getAllMembers();
    res.status(200).json({ success: true, data: members });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMemberById = async (req, res) => {
  try {
    const member = await MemberService.getMemberById(req.params.memberId);
    if (!member) return res.status(404).json({ success: false, message: "Member not found" });
    res.status(200).json({ success: true, data: member });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateMember = async (req, res) => {
  try {
    const member = await MemberService.updateMember(req.params.memberId, req.body);
    res.status(200).json({ success: true, data: member });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteMember = async (req, res) => {
  try {
    await MemberService.deleteMember(req.params.memberId);
    res.status(200).json({ success: true, message: "Member deleted successfully." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /member/my-permissions
const Role = require("../roles/Role_Schema");

const ALL_MODULES = [
  "dashboard","user_management","store_management","menu_management",
  "category_management","order_kitchen","wallet_rewards","offer_management",
  "nearby_attractions","reports","settings"
];

const adminPermissions = () => {
  const p = {};
  ALL_MODULES.forEach(m => {
    p[m] = { tab_access: true, taboption: { all: true, add: true, edit: true, view: true, delete: true, download: true } };
  });
  return p;
};

exports.getMyPermissions = async (req, res) => {
  try {
    if (req.member.role === "Admin") {
      return res.json({ success: true, role: "Admin", is_admin: true, permission: adminPermissions() });
    }
    const role = await Role.findOne({ role_name: req.member.role });
    if (!role) return res.status(404).json({ success: false, message: "Role not found" });
    res.json({ success: true, role: role.role_name, is_admin: false, permission: role.permission });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

// PUT /member/update-my-profile  — logged-in member updates own profile
exports.updateMyProfile = async (req, res) => {
  try {
    const { memberId } = req.member;
    const allowed = ["member_name", "phone", "store"];   // email & memberId NOT editable
    const update  = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) update[k] = req.body[k]; });

    const updated = await MemberService.updateMember(memberId, update);
    if (!updated) return res.status(404).json({ success: false, message: "Member not found" });
    res.json({ success: true, data: updated });
  } catch (e) { res.status(400).json({ success: false, message: e.message }); }
};

// PUT /member/change-my-password  — logged-in member changes own password
exports.changeMyPassword = async (req, res) => {
  try {
    const bcrypt = require("bcryptjs");
    const Member = require("./Member_Schema");
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword)
      return res.status(400).json({ success: false, message: "Both passwords required" });

    const member = await Member.findOne({ memberId: req.member.memberId });
    if (!member) return res.status(404).json({ success: false, message: "Member not found" });

    const match = await bcrypt.compare(currentPassword, member.member_password);
    if (!match) return res.status(400).json({ success: false, message: "Current password is incorrect" });

    const salt = await bcrypt.genSalt(12);
    member.member_password = await bcrypt.hash(newPassword, salt);
    await member.save();
    res.json({ success: true, message: "Password updated successfully" });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
};

// PUT /member/reset-password/:memberId  — admin resets another member's password
exports.resetMemberPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword) return res.status(400).json({ success: false, message: "New password required" });
    await MemberService.resetMemberPassword(req.params.memberId, newPassword);
    res.json({ success: true, message: "Password reset successfully" });
  } catch (e) { res.status(400).json({ success: false, message: e.message }); }
};
