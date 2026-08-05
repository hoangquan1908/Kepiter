import { Router } from "express";
import { StatsController } from "../controllers/stats.controller";
import { authenticate } from "../middleware/auth";

const router = Router();

router.use(authenticate);

router.get("/overview", StatsController.getOverview);
router.get("/category-breakdown", StatsController.getCategoryBreakdown);
router.get("/income-breakdown", StatsController.getIncomeBreakdown);
router.get("/trend", StatsController.getTrend);
router.get("/recent", StatsController.getRecentSummary);
router.get("/monthly-comparison", StatsController.getMonthlyComparison);

export default router;
