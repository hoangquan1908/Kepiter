import { Router } from "express";
import { AIController } from "../controllers/ai.controller";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { chatSchema, predictionSchema } from "../validators";

const router = Router();

router.use(authenticate);

// Chat
router.post("/chat", validate(chatSchema), AIController.chat);
router.get("/chat/history", AIController.getChatHistory);

// Predictions
router.get("/predictions", AIController.getPredictions);
router.post(
  "/predictions/generate",
  validate(predictionSchema),
  AIController.generatePredictions
);

export default router;
