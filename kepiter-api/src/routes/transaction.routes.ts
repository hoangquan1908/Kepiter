import { Router } from "express";
import { TransactionController } from "../controllers/transaction.controller";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  createTransactionSchema,
  updateTransactionSchema,
} from "../validators";

const router = Router();

// All routes require authentication
router.use(authenticate);

router.get("/", TransactionController.findAll);
router.get("/:id", TransactionController.findById);
router.post(
  "/",
  validate(createTransactionSchema),
  TransactionController.create
);
router.put(
  "/:id",
  validate(updateTransactionSchema),
  TransactionController.update
);
router.delete("/:id", TransactionController.delete);

export default router;
