import { Response } from "express";
import { AuthRequest } from "../types";
import { AuthService } from "../services/auth.service";
import { sendSuccess, sendError } from "../utils/response";

export class AuthController {
  static async register(req: AuthRequest, res: Response) {
    try {
      const result = await AuthService.register(req.body);
      sendSuccess(res, result, "Registration successful", 201);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Registration failed";
      sendError(res, message, message.includes("already") ? 409 : 400);
    }
  }

  static async login(req: AuthRequest, res: Response) {
    try {
      const result = await AuthService.login(req.body);
      sendSuccess(res, result, "Login successful");
    } catch (error) {
      sendError(res, "Invalid email or password", 401);
    }
  }

  static async getProfile(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const user = await AuthService.getProfile(req.user.userId);
      sendSuccess(res, user);
    } catch (error) {
      sendError(res, "Failed to get profile", 500);
    }
  }

  static async updateProfile(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const user = await AuthService.updateProfile(req.user.userId, req.body);
      sendSuccess(res, user, "Profile updated");
    } catch (error) {
      sendError(res, "Failed to update profile", 500);
    }
  }
}
