import { Response } from "express";
import { AuthRequest, StatsQuery } from "../types";
import { StatsService } from "../services/stats.service";
import { sendSuccess, sendError } from "../utils/response";

export class StatsController {
  static async getOverview(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const query = req.query as unknown as StatsQuery;
      const overview = await StatsService.getOverview(
        req.user.userId,
        query
      );
      sendSuccess(res, overview);
    } catch (error) {
      sendError(res, "Failed to get overview", 500);
    }
  }

  static async getCategoryBreakdown(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const query = req.query as unknown as StatsQuery;
      const breakdown = await StatsService.getCategoryBreakdown(
        req.user.userId,
        query
      );
      sendSuccess(res, breakdown);
    } catch (error) {
      sendError(res, "Failed to get category breakdown", 500);
    }
  }

  static async getIncomeBreakdown(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const query = req.query as unknown as StatsQuery;
      const breakdown = await StatsService.getIncomeBreakdown(
        req.user.userId,
        query
      );
      sendSuccess(res, breakdown);
    } catch (error) {
      sendError(res, "Failed to get income breakdown", 500);
    }
  }

  static async getTrend(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const query = req.query as unknown as StatsQuery;
      const trend = await StatsService.getTrend(req.user.userId, query);
      sendSuccess(res, trend);
    } catch (error) {
      sendError(res, "Failed to get trend data", 500);
    }
  }

  static async getRecentSummary(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const days = parseInt(req.query.days as string) || 30;
      const summary = await StatsService.getRecentSummary(
        req.user.userId,
        days
      );
      sendSuccess(res, summary);
    } catch (error) {
      sendError(res, "Failed to get recent summary", 500);
    }
  }

  static async getMonthlyComparison(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const comparison = await StatsService.getMonthlyComparison(
        req.user.userId
      );
      sendSuccess(res, comparison);
    } catch (error) {
      sendError(res, "Failed to get monthly comparison", 500);
    }
  }
}
