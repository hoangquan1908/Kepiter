import { Router } from "express";
import { CategoryController } from "../controllers/category.controller";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createCategorySchema } from "../validators";

const router = Router();

router.use(authenticate);

router.get("/", CategoryController.findAll);
router.post("/", validate(createCategorySchema), CategoryController.create);
router.put("/:id", CategoryController.update);
router.delete("/:id", CategoryController.delete);

export default router;
