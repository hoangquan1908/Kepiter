import { Response } from "express";
import { AuthRequest } from "../types";
import { InvoiceService } from "../services/invoice.service";
import { AIService, BrainResponse } from "../services/ai.service";
import { sendSuccess, sendPaginated, sendError } from "../utils/response";

export class InvoiceController {
  /**
   * Upload invoice image → Cloudinary → AI parsing
   */
  static async uploadImage(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      if (!req.file) {
        sendError(res, "No image file provided", 400);
        return;
      }

      // 1. Upload image and create invoice record
      const invoice = await InvoiceService.uploadImage(
        req.user.userId,
        req.file
      );

      // 2. Send to AI for parsing (Synchronously - wait for result!)
      const result: BrainResponse = await AIService.parseImage(req.user.userId, invoice.imageUrl!, invoice.id);

      if (result.success && result.data) {
        // Cập nhật Database nếu parse thành công
        const updated = await InvoiceService.updateParsedData(invoice.id, {
          parsedData: result.data.parsedData,
          status: "PARSED",
          transactionId: result.data.transactionId,
          rawText: result.data.extractedText,
        });

        const firstTransaction = result.data.parsedData?.transactions?.[0] || {};
        const invoiceDetails = result.data.parsedData?.invoiceDetails || {};
        
        console.log("🔍 Brain API Parsed Data:", JSON.stringify(result.data.parsedData, null, 2));

        // Create a plain object for the response to avoid any class/getter issues
        const invoiceData = JSON.parse(JSON.stringify(updated));
        const responseData = {
          ...invoiceData,
          description: firstTransaction.description || result.data.parsedData?.summary || "",
          amount: Number(firstTransaction.amount) || 0,
          category: firstTransaction.category || "",
          date: firstTransaction.date || invoiceDetails.date || "",
        };

        console.log("📅 Date to be sent to Frontend:", responseData.date);
        console.log("📤 Response Keys:", Object.keys(responseData));

        // Trả TOÀN BỘ dữ liệu cho frontend
        sendSuccess(res, responseData, "Invoice parsed successfully", 200);
      } else {
        // Cập nhật Database nếu parse thất bại
        await InvoiceService.updateParsedData(invoice.id, {
          parsedData: { error: result.error },
          status: "FAILED",
        });
        sendError(res, result.error || "Image parsing by AI failed", 422);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to upload invoice";
      sendError(res, message, 500);
    }
  }

  /**
   * Parse text input via AI
   */
  static async parseText(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const { text } = req.body;

      const invoice = await InvoiceService.createFromText(
        req.user.userId,
        text
      );

      const result: BrainResponse = await AIService.parseText(req.user.userId, text);

      if (result.success && result.data) {
        const firstTransaction = result.data.parsedData?.transactions?.[0] || {};
        const updated = await InvoiceService.updateParsedData(invoice.id, {
          parsedData: result.data.parsedData,
          status: "PARSED",
          transactionId: result.data.transactionId,
        });

        const responseData = {
          ...JSON.parse(JSON.stringify(updated)),
          description: firstTransaction.description || result.data.parsedData?.summary || "",
          amount: Number(firstTransaction.amount) || 0,
          category: firstTransaction.category || "",
          date: firstTransaction.date || "",
        };

        sendSuccess(res, responseData, "Text parsed successfully");
      } else {
        await InvoiceService.updateParsedData(invoice.id, {
          parsedData: { error: result.error },
          status: "FAILED",
        });
        sendError(res, result.error || "Parsing failed", 422);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to parse text";
      sendError(res, message, 500);
    }
  }

  static async findAll(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const status = req.query.status as string;

      const { invoices, total } = await InvoiceService.findAll(
        req.user.userId,
        { page, limit, status }
      );

      sendPaginated(res, invoices, { page, limit, total });
    } catch (error) {
      sendError(res, "Failed to fetch invoices", 500);
    }
  }

  static async findById(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      const invoice = await InvoiceService.findById(
        req.user.userId,
        req.params.id as string
      );
      sendSuccess(res, invoice);
    } catch (error) {
      sendError(res, "Invoice not found", 404);
    }
  }

  static async delete(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        sendError(res, "Authentication required", 401);
        return;
      }

      await InvoiceService.delete(req.user.userId, req.params.id as string);
      sendSuccess(res, null, "Invoice deleted");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to delete invoice";
      sendError(res, message);
    }
  }
}
