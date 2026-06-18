const bcrypt = require("bcryptjs");
const Member = require("./Member_Schema");

// ─── Create Member ────────────────────────────────────────────────────────────
exports.createMember = async (data, role_from_params) => {
  const { member_name, phone, email, role, store } = data;

  // Generate memberId prefix from role (first 3 chars uppercased)
  const prefix = role.substring(0, 3).toUpperCase();

  const lastMember = await Member.findOne({
    memberId: new RegExp(`^${prefix}`),
  }).sort({ createdAt: -1 });

  let nextNumber = 1;
  if (lastMember) {
    const lastIdNum = parseInt(lastMember.memberId.slice(3), 10);
    nextNumber = lastIdNum + 1;
  }

  const memberId = `${prefix}${String(nextNumber).padStart(3, "0")}`;

  // Auto-generate plain-text password for display/sharing with new member
  const plainPassword =
    member_name.substring(0, 4).toUpperCase() + "@" + phone.slice(-4);

  // Hash the password before storing — NEVER store plain text
  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(plainPassword, salt);

  const newMember = new Member({
    memberId,
    member_name,
    phone,
    email,
    member_password: hashedPassword,
    role,
    store,
    status: "Active",
    created_by: role_from_params,
  });

  await newMember.save();

  // Return the document + plainPassword so the admin can share it with the new staff member
  // After this point, the plain password is gone — it's hashed in the DB
  return {
    member: newMember.toObject(),
    temporaryPassword: plainPassword,
  };
};

// ─── Get All Members ──────────────────────────────────────────────────────────
exports.getAllMembers = async () => {
  return await Member.find().select("-member_password").sort({ createdAt: -1 });
};

// ─── Get Member By ID ─────────────────────────────────────────────────────────
exports.getMemberById = async (memberId) => {
  return await Member.findOne({ memberId }).select("-member_password");
};

// ─── Update Member ────────────────────────────────────────────────────────────
exports.updateMember = async (memberId, updateBody) => {
  // If password is being updated manually, hash it
  if (updateBody.member_password) {
    const salt = await bcrypt.genSalt(12);
    updateBody.member_password = await bcrypt.hash(updateBody.member_password, salt);
  }

  return await Member.findOneAndUpdate({ memberId }, updateBody, { new: true }).select(
    "-member_password"
  );
};

// ─── Delete Member ────────────────────────────────────────────────────────────
exports.deleteMember = async (memberId) => {
  return await Member.findOneAndDelete({ memberId });
};

// ─── Reset Member Password (by admin) ────────────────────────────────────────
exports.resetMemberPassword = async (memberId, newPassword) => {
  const salt = await bcrypt.genSalt(12);
  const hashed = await bcrypt.hash(newPassword, salt);
  await Member.findOneAndUpdate({ memberId }, { member_password: hashed });
};
