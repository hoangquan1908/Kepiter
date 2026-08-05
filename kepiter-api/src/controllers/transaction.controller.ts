import { Response } from "express";
import { AuthRequest, TransactionFilters } from "../types";
import { TransactionService } from "../services/transaction.service";
import { sendSuccess, sendPaginated, sendError } from "../utils/response";

export class TransactionController {
  static async create(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const transaction = await TransactionService.create(
        req.user.userId,
        req.body
      );
      sendSuccess(res, transaction, "Transaction created", 201);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to create transaction";
      sendError(res, message);
    }
  }

  static async findAll(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const filters = req.query as unknown as TransactionFilters;
      const { transactions, total, page, limit } =
        await TransactionService.findAll(req.user.userId, filters);

      sendPaginated(res, transactions, { page, limit, total });
    } catch (error) {
      sendError(res, "Failed to fetch transactions", 500);
    }
  }

  static async findById(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const transaction = await TransactionService.findById(
        req.user.userId,
        req.params.id as string
      );
      sendSuccess(res, transaction);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Transaction not found";
      sendError(res, message, 404);
    }
  }

  static async update(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const transaction = await TransactionService.update(
        req.user.userId,
        req.params.id as string,
        req.body
      );
      sendSuccess(res, transaction, "Transaction updated");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update transaction";
      sendError(res, message);
    }
  }

  static async delete(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      await TransactionService.delete(req.user.userId, req.params.id as string);
      sendSuccess(res, null, "Transaction deleted");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to delete transaction";
      sendError(res, message);
    }
  }
}
