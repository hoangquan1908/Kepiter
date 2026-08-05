import { Request, Response, NextFunction } from "express";
import { sendError } from "../utils/response";

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("Unhandled error:", err);

  if (err.name === "PrismaClientKnownRequestError") {
    const prismaError = err as any;
    switch (prismaError.code) {
      case "P2002":
        sendError(res, "A record with this value already exists", 409);
        return;
      case "P2025":
        sendError(res, "Record not found", 404);
        return;
      case "P2003":
        sendError(res, "Invalid reference - related record not found", 400);
        return;
      default:
        sendError(res, "Database error", 500);
        return;
    }
  }

  if (err.name === "MulterError") {
    const multerError = err as any;
    switch (multerError.code) {
      case "LIMIT_FILE_SIZE":
        sendError(res, "File too large. Maximum size is 10MB", 400);
        return;
      case "LIMIT_UNEXPECTED_FILE":
        sendError(res, "Unexpected file field", 400);
        return;
      default:
        sendError(res, `Upload error: ${multerError.message}`, 400);
        return;
    }
  }

  sendError(
    res,
    process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message,
    500
  );
}
