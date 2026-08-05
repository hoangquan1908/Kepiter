import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../utils/prisma";
import { AuthPayload } from "../types";
import { RegisterInput, LoginInput } from "../validators";

const SALT_ROUNDS = 12;

export class AuthService {
  static async register(input: RegisterInput) {
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existingUser) {
      throw new Error("Email already registered");
    }

    const hashedPassword = await bcrypt.hash(input.password, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        email: input.email,
        password: hashedPassword,
        name: input.name,
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        currency: true,
        createdAt: true,
      },
    });

    // Seed default categories for the new user
    await this.seedDefaultCategories(user.id);

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
    });

    return { user, token };
  }

  static async login(input: LoginInput) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (!user) {
      throw new Error("Invalid email or password");
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.password);

    if (!isPasswordValid) {
      throw new Error("Invalid email or password");
    }

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
    });

    const { password: _, ...userWithoutPassword } = user;

    return { user: userWithoutPassword, token };
  }

  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        currency: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            transactions: true,
            invoices: true,
          },
        },
      },
    });

    if (!user) {
      throw new Error("User not found");
    }

    // Calculate total spent (SUM of EXPENSE transactions)
    const totalSpentResult = await prisma.transaction.aggregate({
      where: { userId, type: "EXPENSE" },
      _sum: { amount: true },
    });

    // Calculate months active
    const createdDate = new Date(user.createdAt);
    const today = new Date();
    const monthsActive = Math.max(1, (today.getFullYear() - createdDate.getFullYear()) * 12 + (today.getMonth() - createdDate.getMonth()));

    return {
      ...user,
      subscriptionTier: "FREE", // Default tier
      stats: {
        totalTransactions: user._count.transactions,
        totalSpent: totalSpentResult._sum.amount || 0,
        monthsActive,
      },
    };
  }

  static async updateProfile(
    userId: string,
    data: { name?: string; avatar?: string; currency?: string }
  ) {
    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        currency: true,
        updatedAt: true,
      },
    });

    return user;
  }

  private static generateToken(payload: AuthPayload): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET is not configured");
    }

    return jwt.sign(payload, secret, {
      expiresIn: (process.env.JWT_EXPIRES_IN as any) || "7d",
    });
  }

  private static async seedDefaultCategories(userId: string) {
    const defaultCategories = [
      // Expense categories
      { name: "Electricity", icon: "⚡", color: "#f59e0b", type: "EXPENSE" as const },
      { name: "Water", icon: "💧", color: "#3b82f6", type: "EXPENSE" as const },
      { name: "Gas/Fuel", icon: "⛽", color: "#ef4444", type: "EXPENSE" as const },
      { name: "Food & Dining", icon: "🍔", color: "#f97316", type: "EXPENSE" as const },
      { name: "Transportation", icon: "🚗", color: "#8b5cf6", type: "EXPENSE" as const },
      { name: "Shopping", icon: "🛒", color: "#ec4899", type: "EXPENSE" as const },
      { name: "Healthcare", icon: "🏥", color: "#10b981", type: "EXPENSE" as const },
      { name: "Education", icon: "📚", color: "#6366f1", type: "EXPENSE" as const },
      { name: "Entertainment", icon: "🎬", color: "#a855f7", type: "EXPENSE" as const },
      { name: "Rent/Housing", icon: "🏠", color: "#14b8a6", type: "EXPENSE" as const },
      { name: "Internet/Phone", icon: "📱", color: "#64748b", type: "EXPENSE" as const },
      { name: "Insurance", icon: "🛡️", color: "#0ea5e9", type: "EXPENSE" as const },
      { name: "Other Expense", icon: "📦", color: "#78716c", type: "EXPENSE" as const },
      // Income categories
      { name: "Salary", icon: "💰", color: "#22c55e", type: "INCOME" as const },
      { name: "Freelance", icon: "💻", color: "#06b6d4", type: "INCOME" as const },
      { name: "Investment", icon: "📈", color: "#eab308", type: "INCOME" as const },
      { name: "Gift", icon: "🎁", color: "#f43f5e", type: "INCOME" as const },
      { name: "Other Income", icon: "💵", color: "#84cc16", type: "INCOME" as const },
    ];

    await prisma.category.createMany({
      data: defaultCategories.map((cat) => ({
        ...cat,
        userId,
        isDefault: true,
      })),
    });
  }
}
