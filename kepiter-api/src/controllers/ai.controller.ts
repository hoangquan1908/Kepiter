import { Response } from "express";
import { AuthRequest } from "../types";
import { AIService, BrainResponse } from "../services/ai.service";
import { sendSuccess, sendError } from "../utils/response";

export class AIController {
  /**
   * Chat with AI about finances
   */
  static async chat(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const { message, conversationId, history } = req.body;
      const result: BrainResponse = await AIService.chat(
        req.user.userId,
        message,
        conversationId,
        history
      );

      if (result.success) {
        sendSuccess(res, result.data);
      } else {
        sendError(res, result.error || "AI service error", 503);
      }
    } catch (error) {
      sendError(res, "Chat failed", 500);
    }
  }

  /**
   * Get chat history
   */
  static async getChatHistory(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const conversationId = req.query.conversationId as string;
      const limit = parseInt(req.query.limit as string) || 50;

      const messages = await AIService.getChatHistory(
        req.user.userId,
        conversationId,
        limit
      );
      sendSuccess(res, messages);
    } catch (error) {
      sendError(res, "Failed to fetch chat history", 500);
    }
  }

  /**
   * Generate cost predictions
   */
  static async generatePredictions(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const { categories, months } = req.body;
      const result: BrainResponse = await AIService.generatePredictions(
        req.user.userId,
        categories,
        months
      );

      if (result.success) {
        sendSuccess(res, result.data, "Predictions generated");
      } else {
        sendError(res, result.error || "Prediction failed", 503);
      }
    } catch (error) {
      sendError(res, "Failed to generate predictions", 500);
    }
  }

  /**
   * Get saved predictions
   */
  static async getPredictions(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const predictions = await AIService.getPredictions(req.user.userId);
      sendSuccess(res, predictions);
    } catch (error) {
      sendError(res, "Failed to fetch predictions", 500);
    }
  }
}
