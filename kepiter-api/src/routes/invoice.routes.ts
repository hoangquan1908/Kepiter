import { Router } from "express";
import { InvoiceController } from "../controllers/invoice.controller";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { upload } from "../middleware/upload";
import { parseTextSchema } from "../validators";

const router = Router();

router.use(authenticate);

router.get("/", InvoiceController.findAll);
router.get("/:id", InvoiceController.findById);
router.post("/upload", upload.single("image"), InvoiceController.uploadImage);
router.post(
  "/parse-text",
  validate(parseTextSchema),
  InvoiceController.parseText
);
router.delete("/:id", InvoiceController.delete);

export default router;
