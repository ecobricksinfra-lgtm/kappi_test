const express    = require("express");
const router     = express.Router();
const Ctrl       = require("./ScratchCard_Controller");
const { authMiddleware } = require("../../middleware/Auth");

router.post(  "/create",          authMiddleware, Ctrl.createScratchCard);
router.get(   "/all",             authMiddleware, Ctrl.getAllScratchCards);
router.get(   "/:cardId",         authMiddleware, Ctrl.getScratchCardById);
router.put(   "/update/:cardId",  authMiddleware, Ctrl.updateScratchCard);
router.put(   "/toggle/:cardId",  authMiddleware, Ctrl.toggleStatus);
router.delete("/delete/:cardId",  authMiddleware, Ctrl.deleteScratchCard);

module.exports = router;
