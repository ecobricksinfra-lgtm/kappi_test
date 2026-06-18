const express = require("express");
const router  = express.Router();
const C       = require("./Member_controller");
const { authMiddleware } = require("../../middleware/Auth");

router.post("/createmember",                  authMiddleware, C.createMember);
router.get("/getallmembers",                  authMiddleware, C.getAllMembers);
router.get("/my-permissions",                 authMiddleware, C.getMyPermissions);
router.put("/update-my-profile",              authMiddleware, C.updateMyProfile);
router.put("/change-my-password",             authMiddleware, C.changeMyPassword);
router.put("/reset-password/:memberId",       authMiddleware, C.resetMemberPassword);
router.get("/getmembersbyid/:memberId",       authMiddleware, C.getMemberById);
router.put("/updatemembersbyid/:memberId",    authMiddleware, C.updateMember);
router.delete("/deletememberbyid/:memberId",  authMiddleware, C.deleteMember);

module.exports = router;
