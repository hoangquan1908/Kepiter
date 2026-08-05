import prisma from "../utils/prisma";
import { TransactionFilters } from "../types";
import { CreateTransactionInput, UpdateTransactionInput } from "../validators";

export class TransactionService {
  static async create(userId: string, input: CreateTransactionInput) {
    // Verify category exists and belongs to user (or is a default)
    let category = await prisma.category.findFirst({
      where: {
        id: input.categoryId,
        OR: [{ userId }, { userId: null, isDefault: true }],
      },
    });

    // Fallback: if id didn't match, maybe it's a category name (happens with AI/OCR data)
    if (!category) {
      category = await prisma.category.findFirst({
        where: {
          name: { equals: input.categoryId, mode: 'insensitive' },
          OR: [{ userId }, { userId: null, isDefault: true }],
        },
      });
    }

    if (!category) {
      throw new Error(`Category not found: ${input.categoryId}`);
    }

    // Use the verified category ID
    const actualCategoryId = category.id;

    const transaction = await prisma.transaction.create({
      data: {
        userId,
        type: input.type,
        amount: input.amount,
        currency: input.currency || "VND",
        description: input.description,
        note: input.note,
        categoryId: actualCategoryId,
        date: new Date(input.date),
        source: input.source || "MANUAL",
        metadata: input.metadata,
      },
      include: {
        category: {
          select: { id: true, name: true, icon: true, color: true },
        },
      },
    });

    return transaction;
  }

  static async findAll(userId: string, filters: TransactionFilters) {
    const page = parseInt(filters.page || "1");
    const limit = parseInt(filters.limit || "20");
    const skip = (page - 1) * limit;

    const where: any = { userId };

    // Apply filters
    if (filters.type) {
      where.type = filters.type;
    }

    if (filters.categoryId) {
      where.categoryId = filters.categoryId;
    }

    if (filters.source) {
      where.source = filters.source;
    }

    if (filters.startDate || filters.endDate) {
      where.date = {};
      if (filters.startDate) {
        where.date.gte = new Date(filters.startDate);
      }
      if (filters.endDate) {
        where.date.lte = new Date(filters.endDate);
      }
    }

    if (filters.search) {
      where.OR = [
        { description: { contains: filters.search } },
        { note: { contains: filters.search } },
      ];
    }

    if (filters.minAmount || filters.maxAmount) {
      where.amount = {};
      if (filters.minAmount) {
        where.amount.gte = parseFloat(filters.minAmount);
      }
      if (filters.maxAmount) {
        where.amount.lte = parseFloat(filters.maxAmount);
      }
    }

    // Sorting
    const sortBy = filters.sortBy || "date";
    const sortOrder = filters.sortOrder || "desc";

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          category: {
            select: { id: true, name: true, icon: true, color: true },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.transaction.count({ where }),
    ]);

    return { transactions, total, page, limit };
  }

  static async findById(userId: string, id: string) {
    const transaction = await prisma.transaction.findFirst({
      where: { id, userId },
      include: {
        category: {
          select: { id: true, name: true, icon: true, color: true },
        },
        invoice: true,
      },
    });

    if (!transaction) {
      throw new Error("Transaction not found");
    }

    return transaction;
  }

  static async update(
    userId: string,
    id: string,
    input: UpdateTransactionInput
  ) {
    // Verify transaction belongs to user
    const existing = await prisma.transaction.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new Error("Transaction not found");
    }

    // If categoryId is being updated, verify it
    if (input.categoryId) {
      const category = await prisma.category.findFirst({
        where: {
          id: input.categoryId,
          OR: [{ userId }, { userId: null, isDefault: true }],
        },
      });
      if (!category) {
        throw new Error("Category not found");
      }
    }

    const transaction = await prisma.transaction.update({
      where: { id },
      data: {
        ...input,
        date: input.date ? new Date(input.date) : undefined,
      },
      include: {
        category: {
          select: { id: true, name: true, icon: true, color: true },
        },
      },
    });

    return transaction;
  }

  static async delete(userId: string, id: string) {
    const existing = await prisma.transaction.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new Error("Transaction not found");
    }

    await prisma.transaction.delete({ where: { id } });

    return { deleted: true };
  }

  static async createBatch(userId: string, inputs: CreateTransactionInput[]) {
    const transactions = [];

    for (const input of inputs) {
      const transaction = await this.create(userId, input);
      transactions.push(transaction);
    }

    return transactions;
  }
}
