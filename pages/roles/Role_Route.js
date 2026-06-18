const express = require("express");
const router  = express.Router();
const C       = require("./Role_Controller");
const { authMiddleware } = require("../../middleware/Auth");

router.use(authMiddleware);  // all role routes require auth

router.post("/createrole",        C.createRole);
router.get("/getallroles",        C.getAllRoles);
router.get("/byname",             C.getRoleByName);   // GET /role/byname?role_name=X
router.get("/:roleId",            C.getRoleById);     // GET /role/ROL-001
router.put("/:roleId",            C.updateRole);      // PUT /role/ROL-001
router.delete("/:roleId",         C.deleteRole);      // DELETE /role/ROL-001

module.exports = router;
