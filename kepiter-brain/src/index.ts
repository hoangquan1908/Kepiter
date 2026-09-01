import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import { parseText } from "./tools/text-parser.js";
import { analyzeWithVision } from "./tools/gemini-vision.js";
import { generatePredictions } from "./tools/predictor.js";
import { handleChat } from "./tools/chat-handler.js";
import prisma from "./utils/prisma.js";

// MCP Server Imports
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const app = express();
const PORT = process.env.PORT || 4001;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

app.use(cors());
app.use("/api", express.json({ limit: "10mb" }));

// ==================== MCP Server Setup ====================
function createMcpServer() {
  const mcpServer = new Server(
    { name: "kepiter-brain-server", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  mcpServer.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: "parse_financial_text",
          description: "Parse plain text into structured financial transactions (VND)",
          inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
        },
        {
          name: "analyze_invoice_image",
          description: "Analyze an invoice or receipt image using Gemini Vision to extract transactions",
          inputSchema: { type: "object", properties: { imageUrl: { type: "string", description: "Public URL of the invoice image" } }, required: ["imageUrl"] },
        },
        {
          name: "get_user_transactions",
          description: "Get recent transactions for a specific user from database",
          inputSchema: { type: "object", properties: { userId: { type: "string" }, limit: { type: "number", default: 10 }, startDate: { type: "string" }, endDate: { type: "string" } }, required: ["userId"] },
        },
        {
          name: "create_transaction",
          description: "Create a new transaction in the database for a user",
          inputSchema: {
            type: "object",
            properties: {
              userId: { type: "string" },
              type: { type: "string", enum: ["INCOME", "EXPENSE"] },
              amount: { type: "number" },
              description: { type: "string" },
              categoryId: { type: "string" },
              date: { type: "string" }
            },
            required: ["userId", "type", "amount", "description", "categoryId", "date"],
          },
        },
        {
          name: "get_categories",
          description: "Get available financial categories for a user",
          inputSchema: { type: "object", properties: { userId: { type: "string" } }, required: ["userId"] },
        }
      ],
    };
  });

  mcpServer.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
      switch (name) {
        case "parse_financial_text":
          return { content: [{ type: "text", text: JSON.stringify(await parseText(args?.text as string), null, 2) }] };
        case "analyze_invoice_image":
          return { content: [{ type: "text", text: JSON.stringify(await analyzeWithVision(args?.imageUrl as string), null, 2) }] };
        case "get_user_transactions":
          const requestedLimit = (args?.limit as number) || 10;
          const limit = Math.min(requestedLimit, 50); // Giới hạn cứng tối đa 50 giao dịch tránh sập context
          const dateFilter: any = {};
          if (args?.startDate) dateFilter.gte = new Date(args.startDate as string);
          if (args?.endDate) dateFilter.lte = new Date(args.endDate as string);
          
          const whereClause: any = { userId: args?.userId as string };
          if (Object.keys(dateFilter).length > 0) whereClause.date = dateFilter;
          
          const rawData = await prisma.transaction.findMany({ 
            where: whereClause, 
            orderBy: { date: "desc" }, 
            take: limit, 
            select: { 
              id: true, amount: true, description: true, date: true, type: true, 
              category: { select: { name: true } } 
            } 
          });
          return { content: [{ type: "text", text: JSON.stringify(rawData, null, 2) }] };
        case "create_transaction":
          const transaction = await prisma.transaction.create({
            data: {
              userId: args?.userId as string,
              type: args?.type as any,
              amount: Number(args?.amount),
              description: args?.description as string,
              categoryId: args?.categoryId as string,
              date: new Date(args?.date as string),
              source: "AI_TEXT"
            },
            include: { category: true }
          });
          return { content: [{ type: "text", text: JSON.stringify(transaction, null, 2) }] };
        case "get_categories":
          return { content: [{ type: "text", text: JSON.stringify(await prisma.category.findMany({ where: { OR: [{ userId: args?.userId as string }, { isDefault: true }] } }), null, 2) }] };
        default:
          throw new Error(`Tool not found: ${name}`);
      }
    } catch (error) {
      return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
    }
  });

  return mcpServer;
}

const activeTransports = new Set<SSEServerTransport>();

app.get("/sse", async (req, res) => {
  console.log("New MCP SSE connection received.");
  const transport = new SSEServerTransport("/message", res);
  activeTransports.add(transport);
  res.on("close", () => {
    activeTransports.delete(transport);
    console.log("MCP SSE connection closed.");
  });
  const mcpServer = createMcpServer();
  await mcpServer.connect(transport);
});

app.post("/message", async (req, res) => {
  const sessionId = req.query.sessionId as string;
  for (const transport of activeTransports) {
    if (sessionId && transport.sessionId !== sessionId) continue;
    try {
      await transport.handlePostMessage(req as any, res as any);
      return; 
    } catch (e) {}
  }
  res.status(503).send("No active transport");
});

// ==================== Health Check ====================
app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "Kepiter Brain Service is running (with MCP)",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// ==================== Parse Text ====================
app.post("/api/parse-text", async (req, res) => {
  try {
    const { text } = req.body;

    if (!text) {
      res.status(400).json({ success: false, error: "Text is required" });
      return;
    }

    console.log("📝 Parsing text input...");
    const result = await parseText(text);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Text parsing error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Parsing failed",
    });
  }
});

// ==================== Parse Image ====================
app.post("/api/parse-image", async (req, res) => {
  try {
    const { imageUrl, invoiceId } = req.body;

    if (!imageUrl) {
      res.status(400).json({ success: false, error: "Image URL is required" });
      return;
    }

    console.log("🖼️ Processing invoice image...");

    // Trước đây có một bước OCR bằng Tesseract.js làm lớp dự phòng cho
    // Gemini Vision. Tesseract phải nạp vài chục MB dữ liệu ngôn ngữ mỗi lần
    // khởi động nguội nên không phù hợp với môi trường serverless; bước này
    // đã được bỏ. Gemini Vision vốn là đường xử lý chính nên kết quả không đổi.
    // Mã nguồn OCR vẫn giữ tại src/tools/ocr-processor.ts nếu cần dùng lại.
    const visionResult = await analyzeWithVision(imageUrl);

    res.json({
      success: true,
      data: {
        invoiceId,
        extractedText: visionResult.extractedText,
        parsedData: visionResult.parsedData,
      },
    });
  } catch (error) {
    console.error("Image parsing error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Image parsing failed",
    });
  }
});

// ==================== Chat ====================
app.post("/api/chat", async (req, res) => {
  try {
    const { message, context } = req.body;

    if (!message) {
      res.status(400).json({ success: false, error: "Message is required" });
      return;
    }

    console.log("💬 Processing chat message...");
    const result = await handleChat(message, context);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Chat error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Chat failed",
    });
  }
});

// ==================== Predictions ====================
app.post("/api/predict", async (req, res) => {
  try {
    const { historicalData, categories, months } = req.body;

    if (!historicalData) {
      res
        .status(400)
        .json({ success: false, error: "Historical data is required" });
      return;
    }

    console.log("🔮 Generating predictions...");
    const result = await generatePredictions(historicalData, categories, months);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Prediction error:", error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Prediction failed",
    });
  }
});

// ==================== Start Server ====================
// Trên Vercel, Express được nạp như một hàm serverless nên không được mở cổng.
// Chỉ lắng nghe khi chạy như một tiến trình thường trú.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`
    ╔═══════════════════════════════════════════╗
    ║                                           ║
    ║   🧠 Kepiter Brain Service               ║
    ║   Running on port ${PORT}                  ║
    ║   Gemini API: ${process.env.GEMINI_API_KEY ? "✅ Configured" : "❌ Missing"}       ║
    ║                                           ║
    ╚═══════════════════════════════════════════╝
    `);
  });
}

export default app;
