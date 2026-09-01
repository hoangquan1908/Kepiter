import prisma from "../utils/prisma";

/**
 * Bộ công cụ (tool) mà Gemini được phép gọi trong luồng chat.
 *
 * Trước đây các công cụ này nằm ở service `kepiter-mcp` và được gọi qua giao
 * thức MCP trên kết nối SSE. Nền tảng serverless không giữ được kết nối SSE
 * lâu, cũng không giữ được bảng phiên trong RAM giữa hai request, nên phần
 * thực thi công cụ được đưa về chạy ngay trong `kepiter-api`.
 *
 * Logic bên dưới giữ nguyên hành vi của `kepiter-brain/src/mcp-server.ts`:
 * cùng tên công cụ, cùng tham số, và vẫn trả về chuỗi JSON để đưa lại cho
 * Gemini dưới dạng functionResponse.
 */

export interface ToolArgs {
  userId: string;
  [key: string]: any;
}

async function getUserTransactions(args: ToolArgs) {
  const limit = Number(args.limit) || 10;

  const dateFilter: any = {};
  if (args.startDate) dateFilter.gte = new Date(args.startDate);
  if (args.endDate) dateFilter.lte = new Date(args.endDate);

  const whereClause: any = { userId: args.userId };
  if (Object.keys(dateFilter).length > 0) {
    whereClause.date = dateFilter;
  }

  return prisma.transaction.findMany({
    where: whereClause,
    orderBy: { date: "desc" },
    take: limit,
    include: { category: true },
  });
}

async function createTransaction(args: ToolArgs) {
  return prisma.transaction.create({
    data: {
      userId: args.userId,
      type: args.type,
      amount: Number(args.amount),
      description: args.description,
      categoryId: args.categoryId,
      date: new Date(args.date),
      source: "AI_TEXT",
    },
    include: { category: true },
  });
}

async function getCategories(args: ToolArgs) {
  return prisma.category.findMany({
    where: {
      OR: [{ userId: args.userId }, { isDefault: true }],
    },
  });
}

/**
 * Thực thi một công cụ theo tên Gemini yêu cầu.
 * Luôn trả về chuỗi để đưa thẳng vào functionResponse.
 */
export async function executeAiTool(
  name: string,
  args: ToolArgs
): Promise<string> {
  try {
    switch (name) {
      case "get_user_transactions":
        return JSON.stringify(await getUserTransactions(args), null, 2);

      case "create_transaction":
        return JSON.stringify(await createTransaction(args), null, 2);

      case "get_categories":
        return JSON.stringify(await getCategories(args), null, 2);

      default:
        return `Error: Tool not found: ${name}`;
    }
  } catch (error) {
    return `Error: ${error instanceof Error ? error.message : String(error)}`;
  }
}
