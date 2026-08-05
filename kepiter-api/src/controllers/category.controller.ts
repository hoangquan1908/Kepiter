import { Response } from "express";
import { AuthRequest } from "../types";
import { CategoryService } from "../services/category.service";
import { sendSuccess, sendError } from "../utils/response";

export class CategoryController {
  static async findAll(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const categories = await CategoryService.findAll(req.user.userId);
      sendSuccess(res, categories);
    } catch (error) {
      sendError(res, "Failed to fetch categories", 500);
    }
  }

  static async create(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const category = await CategoryService.create(
        req.user.userId,
        req.body
      );
      sendSuccess(res, category, "Category created", 201);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to create category";
      sendError(res, message);
    }
  }

  static async update(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const category = await CategoryService.update(
        req.user.userId,
        req.params.id as string,
        req.body
      );
      sendSuccess(res, category, "Category updated");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update category";
      sendError(res, message);
    }
  }

  static async delete(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      await CategoryService.delete(req.user.userId, req.params.id as string);
      sendSuccess(res, null, "Category deleted");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to delete category";
      sendError(res, message);
    }
  }
}
