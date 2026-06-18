const express  = require("express");
const router   = express.Router();
const Ctrl     = require("./Attraction_Controller");
const { authMiddleware } = require("../../middleware/Auth");

router.post(  "/createattraction",            authMiddleware, Ctrl.createAttraction);
router.get(   "/getallattractions",           Ctrl.getAllAttractions); // public
router.get(   "/getattraction/:attractionID", Ctrl.getAttractionById); // public
router.put(   "/updateattraction/:attractionID", authMiddleware, Ctrl.updateAttractionById);
router.put(   "/togglestatus/:attractionID",  authMiddleware, Ctrl.toggleStatus);
router.delete("/deleteattraction/:attractionID", authMiddleware, Ctrl.deleteAttractionById);

module.exports = router;
