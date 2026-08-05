import prisma from "../utils/prisma";
import { CreateCategoryInput } from "../validators";

export class CategoryService {
  static async findAll(userId: string) {
    const categories = await prisma.category.findMany({
      where: {
        OR: [{ userId }, { userId: null, isDefault: true }],
      },
      orderBy: [{ isDefault: "asc" }, { name: "asc" }], // Sort by isDefault ASC so user categories come LAST and override defaults in the map
      include: {
        _count: {
          select: { transactions: true },
        },
      },
    });

    // Deduplicate by name, prioritizing user-specific categories over system defaults
    const categoryMap = new Map();
    categories.forEach(cat => {
      // Standardize key by name (lower + trim) and type to handle potential overlaps
      const key = `${cat.name.toLowerCase().trim()}_${cat.type}`;
      const existing = categoryMap.get(key);
      if (!existing || (!existing.userId && cat.userId)) {
        categoryMap.set(key, cat);
      }
    });

    return Array.from(categoryMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  static async create(userId: string, input: CreateCategoryInput) {
    // Check if category name already exists for this user
    const existing = await prisma.category.findFirst({
      where: {
        name: input.name,
        userId,
      },
    });

    if (existing) {
      throw new Error("Category with this name already exists");
    }

    const category = await prisma.category.create({
      data: {
        ...input,
        userId,
      },
    });

    return category;
  }

  static async update(
    userId: string,
    id: string,
    input: Partial<CreateCategoryInput>
  ) {
    const existing = await prisma.category.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new Error("Category not found or cannot be modified");
    }

    const category = await prisma.category.update({
      where: { id },
      data: input,
    });

    return category;
  }

  static async delete(userId: string, id: string) {
    const existing = await prisma.category.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new Error("Category not found");
    }

    // Check if category has transactions
    const transactionCount = await prisma.transaction.count({
      where: { categoryId: id },
    });

    if (transactionCount > 0) {
      throw new Error(
        `Cannot delete category with ${transactionCount} transactions. Reassign them first.`
      );
    }

    await prisma.category.delete({ where: { id } });

    return { deleted: true };
  }

  static async findByName(userId: string, name: string) {
    // SQLite doesn't support mode: "insensitive" for exact equals.
    // For small sets like categories, we can filter in memory or just use case-sensitive match.
    // Given categories are few, memory filtering is safe and provides better AI mapping.
    const categories = await prisma.category.findMany({
      where: {
        OR: [{ userId }, { userId: null, isDefault: true }],
      },
    });

    const searchName = name.toLowerCase().trim();
    return (
      categories.find((c) => c.name.toLowerCase().trim() === searchName) || null
    );
  }
}
