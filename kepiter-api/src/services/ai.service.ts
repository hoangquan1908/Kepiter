import prisma from "../utils/prisma";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { executeAiTool } from "./ai-tools";
import {
  analyzeWithVision,
  parseFinancialText,
  generatePredictionData,
} from "./ai-vision";
import dotenv from "dotenv";

dotenv.config();

export interface BrainResponse {
  success: boolean;
  data?: any;
  error?: string;
}

export class AIService {
  private static genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

  /**
   * Main Chat Orchestrator (Pattern A)
   */
  static async chat(
    userId: string,
    message: string,
    conversationId?: string,
    history?: any[]
  ): Promise<BrainResponse> {
    try {
      const currentDate = new Date().toISOString().split("T")[0];
      const model = this.genAI.getGenerativeModel({ 
        model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
        systemInstruction: `Bạn là Kepiter AI, một chuyên gia tư vấn tài chính cực kỳ thông minh.
Hôm nay là ngày: ${currentDate}.
Cực kỳ quan trọng: 
1. Nếu người dùng hỏi về khoảng thời gian (ví dụ '3 tháng gần nhất', 'tuần trước', 'tháng này'), bạn PHẢI TỰ TÍNH TOÁN ngày tháng dựa trên mốc ${currentDate} và GỌI TOOL NGAY LẬP TỨC.
2. Nếu người dùng yêu cầu 'Lưu giao dịch' hoặc 'Lưu hóa đơn này' ngay sau khi bạn (hoặc hệ thống) vừa hiển thị thông tin trích xuất, hãy sử dụng chính xác các thông tin đó (mô tả, số tiền, danh mục, ngày) để gọi hàm create_transaction ngay lập tức. ĐỪNG hỏi lại thông tin đã có trong ngữ cảnh chat.
3. Luôn ưu tiên hỗ trợ người dùng quản lý tài chính một cách nhanh chóng nhất.`,
        tools: [{
          functionDeclarations: [
            {
              name: "get_user_transactions",
              description: "Lấy danh sách giao dịch của người dùng. Có thể truyền startDate và endDate để lọc theo thời gian.",
              parameters: {
                type: SchemaType.OBJECT,
                properties: {
                  limit: { type: SchemaType.NUMBER, description: "Số lượng giao dịch cần lấy" },
                  startDate: { type: SchemaType.STRING, description: "Ngày bắt đầu (YYYY-MM-DD)" },
                  endDate: { type: SchemaType.STRING, description: "Ngày kết thúc (YYYY-MM-DD)" }
                }
              }
            },
            {
              name: "create_transaction",
              description: "Tạo một giao dịch mới vào cơ sở dữ liệu",
              parameters: {
                type: SchemaType.OBJECT,
                properties: {
                  type: { type: SchemaType.STRING, format: "enum", enum: ["INCOME", "EXPENSE"] },
                  amount: { type: SchemaType.NUMBER },
                  description: { type: SchemaType.STRING },
                  categoryId: { type: SchemaType.STRING },
                  date: { type: SchemaType.STRING }
                },
                required: ["type", "amount", "description", "categoryId", "date"]
              }
            },
            {
              name: "get_categories",
              description: "Lấy danh sách các danh mục tài chính khả dụng",
              parameters: { type: SchemaType.OBJECT, properties: {} }
            }
          ]
        }]
      });

      let geminiHistory = [];
      if (history && history.length > 0) {
        // Convert frontend history to Gemini format
        geminiHistory = history.map((m: any) => ({
          role: m.role === 'USER' ? 'user' : 'model',
          parts: [{ text: m.content }]
        }));
      } else {
        geminiHistory = await this.getChatHistoryForGemini(userId, conversationId);
      }

      const chatSession = model.startChat({ history: geminiHistory });

      let result = await chatSession.sendMessage(message);
      let response = result.response;

      let call = response.functionCalls()?.[0];
      
      while (call) {
        console.log(`🛠️ AI calling tool: ${call.name}`);

        const toolArgs: any = { ...call.args, userId };

        // Ensure amount is a number (Fix 422)
        if (toolArgs.amount) {
          toolArgs.amount = Number(toolArgs.amount);
        }

        // Công cụ chạy ngay trong tiến trình này, không qua MCP nữa.
        const content = await executeAiTool(call.name, toolArgs);
        
        result = await chatSession.sendMessage([{
          functionResponse: {
            name: call.name,
            response: { content }
          }
        }]);
        
        response = result.response;
        call = response.functionCalls()?.[0];
      }

      const reply = response.text();
      const chatConversationId = conversationId || crypto.randomUUID();

      await prisma.chatMessage.createMany({
        data: [
          { userId, conversationId: chatConversationId, role: "USER", content: message },
          { userId, conversationId: chatConversationId, role: "ASSISTANT", content: reply }
        ]
      });

      return {
        success: true,
        data: { reply, conversationId: chatConversationId }
      };
    } catch (error) {
      console.error("AI chat error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "AI Orchestration failed"
      };
    }
  }

  private static async getChatHistoryForGemini(userId: string, conversationId?: string) {
    if (!conversationId) return [];
    
    const messages = await prisma.chatMessage.findMany({
      where: { userId, conversationId },
      orderBy: { createdAt: "asc" },
      take: 10
    });

    return messages.map((m: any) => ({
      role: m.role === "USER" ? "user" : (m.role === "ASSISTANT" ? "model" : "user"),
      parts: [{ text: m.content }]
    }));
  }

  /**
   * Đọc một đoạn văn bản tự do thành danh sách giao dịch.
   *
   * Trước đây gọi sang dịch vụ kepiter-brain qua BRAIN_SERVICE_URL; nay công cụ
   * chạy ngay trong tiến trình này nên không còn phụ thuộc dịch vụ ngoài.
   */
  static async parseText(_userId: string, text: string): Promise<BrainResponse> {
    try {
      const result = await parseFinancialText(text);
      return { success: true, data: result };
    } catch (error) {
      console.error("Text parsing error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Text parsing failed",
      };
    }
  }

  /**
   * Đọc ảnh hoá đơn bằng Gemini Vision.
   */
  static async parseImage(
    _userId: string,
    imageUrl: string,
    invoiceId: string
  ): Promise<BrainResponse> {
    try {
      const visionResult = await analyzeWithVision(imageUrl);
      return {
        success: true,
        data: {
          invoiceId,
          extractedText: visionResult.extractedText,
          parsedData: visionResult.parsedData,
        },
      };
    } catch (error) {
      console.error("Image parsing error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Image parsing failed",
      };
    }
  }

  /**
   * Dự báo chi tiêu dựa trên lịch sử giao dịch gần nhất.
   */
  static async generatePredictions(
    userId: string,
    categories?: string[],
    months = 3
  ): Promise<BrainResponse> {
    try {
      const transactions = await prisma.transaction.findMany({
        where: { userId },
        include: { category: true },
        orderBy: { date: "desc" },
        take: 100,
      });

      // Rút gọn về đúng bốn trường mô hình cần, tránh đẩy cả bản ghi vào ngữ cảnh.
      const historicalData = transactions.map((t: any) => ({
        type: t.type,
        amount: t.amount,
        category: t.category?.name || "Other Expense",
        date: t.date.toISOString().split("T")[0],
      }));

      const result = await generatePredictionData(
        historicalData,
        categories,
        months
      );
      return { success: true, data: result };
    } catch (error) {
      console.error("Prediction error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Prediction failed",
      };
    }
  }

  static async getChatHistory(userId: string, conversationId?: string, limit = 50) {
      return await prisma.chatMessage.findMany({
          where: { userId, ...(conversationId ? { conversationId } : {}) },
          orderBy: { createdAt: "asc" },
          take: limit
      });
  }

  static async getPredictions(userId: string) {
      return await prisma.prediction.findMany({ where: { userId } });
  }
}
