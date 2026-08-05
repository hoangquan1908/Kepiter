import express from "express";
import cors from "cors";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { parseText } from "./tools/text-parser";
import { analyzeWithVision } from "./tools/gemini-vision";
import { generatePredictions } from "./tools/predictor";
import prisma from "./utils/prisma";

const server = new Server(
  {
    name: "kepiter-brain-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

/**
 * List available tools to the LLM
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "parse_financial_text",
        description: "Parse plain text into structured financial transactions (VND)",
        inputSchema: {
          type: "object",
          properties: {
            text: {
              type: "string",
              description: "The financial text to parse (e.g. 'Spent 50k on lunch')",
            },
          },
          required: ["text"],
        },
      },
      {
        name: "analyze_invoice_image",
        description: "Analyze an invoice or receipt image using Gemini Vision",
        inputSchema: {
          type: "object",
          properties: {
            imageUrl: {
              type: "string",
              description: "Public URL of the invoice image",
            },
          },
          required: ["imageUrl"],
        },
      },
      {
        name: "get_user_transactions",
        description: "Get recent transactions for a specific user from database",
        inputSchema: {
          type: "object",
          properties: {
            userId: { type: "string" },
            limit: { type: "number", default: 10 },
            startDate: { type: "string" },
            endDate: { type: "string" }
          },
          required: ["userId"],
        },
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
            date: { type: "string", description: "ISO date string" }
          },
          required: ["userId", "type", "amount", "description", "categoryId", "date"],
        },
      },
      {
        name: "get_categories",
        description: "Get available financial categories for a user",
        inputSchema: {
          type: "object",
          properties: {
            userId: { type: "string" }
          },
          required: ["userId"],
        },
      }
    ],
  };
});

/**
 * Handle tool calls from the LLM
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "parse_financial_text": {
        const result = await parseText(args?.text as string);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "analyze_invoice_image": {
        const result = await analyzeWithVision(args?.imageUrl as string);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "get_user_transactions": {
        const userId = args?.userId as string;
        const limit = (args?.limit as number) || 10;
        
        const dateFilter: any = {};
        if (args?.startDate) dateFilter.gte = new Date(args.startDate as string);
        if (args?.endDate) dateFilter.lte = new Date(args.endDate as string);
        
        const whereClause: any = { userId };
        if (Object.keys(dateFilter).length > 0) {
          whereClause.date = dateFilter;
        }

        const transactions = await prisma.transaction.findMany({
          where: whereClause,
          orderBy: { date: "desc" },
          take: limit,
          include: { category: true }
        });
        return {
          content: [{ type: "text", text: JSON.stringify(transactions, null, 2) }],
        };
      }

      case "create_transaction": {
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
        return {
          content: [{ type: "text", text: JSON.stringify(transaction, null, 2) }],
        };
      }

      case "get_categories": {
        const userId = args?.userId as string;
        const categories = await prisma.category.findMany({
          where: {
            OR: [
              { userId: userId },
              { isDefault: true }
            ]
          }
        });
        return {
          content: [{ type: "text", text: JSON.stringify(categories, null, 2) }],
        };
      }

      default:
        throw new Error(`Tool not found: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      isError: true,
    };
  }
});

const app = express();
app.use(cors());

const activeTransports = new Set<SSEServerTransport>();

app.get("/sse", async (req, res) => {
  console.log("New SSE connection received.");
  const transport = new SSEServerTransport("/message", res);
  activeTransports.add(transport);
  
  res.on("close", () => {
    activeTransports.delete(transport);
    console.log("SSE connection closed.");
  });

  await server.connect(transport);
});

app.post("/message", async (req, res) => {
  for (const transport of activeTransports) {
    try {
      await transport.handlePostMessage(req as any, res as any);
      return; 
    } catch (e) {}
  }
  res.status(503).send("No active transport could handle the message");
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Kepiter MCP Server running on SSE at http://localhost:${PORT}/sse`);
});
