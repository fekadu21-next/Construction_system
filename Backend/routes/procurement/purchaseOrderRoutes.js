import express from "express";
import { purchaseOrderController } from "../../controllers/procurement/purchaseOrderController.js";
import { authenticate, authorize } from "../../middlewares/authMiddleware.js";
import { USER_ROLES } from "../../constants/roles.js";

const router = express.Router();

router.use(authenticate);
router.use(authorize(USER_ROLES.PROCUREMENT_OFFICER, USER_ROLES.GENERAL_MANAGER));

router.get("/", purchaseOrderController.list);
router.post("/", purchaseOrderController.create);
router.get("/:id", purchaseOrderController.getOne);
router.post("/:id/submit", purchaseOrderController.submit);
router.post("/:id/issue", purchaseOrderController.issue);
router.post("/:id/gm-decision", purchaseOrderController.gmDecision);
router.post("/:id/receive", purchaseOrderController.receive);
router.post("/:id/close", purchaseOrderController.close);
router.post("/:id/cancel", purchaseOrderController.cancel);

export default router;
