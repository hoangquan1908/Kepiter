import prisma from "../utils/prisma";
import { StatsQuery } from "../types";

export class StatsService {
  /**
   * Get overview statistics: total income, total expense, balance, transaction count
   */
  static async getOverview(userId: string, query: StatsQuery) {
    const dateFilter = this.buildDateFilter(query);

    const [incomeResult, expenseResult, transactionCount] = await Promise.all([
      prisma.transaction.aggregate({
        where: { userId, type: "INCOME", ...dateFilter },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { userId, type: "EXPENSE", ...dateFilter },
        _sum: { amount: true },
      }),
      prisma.transaction.count({
        where: { userId, ...dateFilter },
      }),
    ]);

    const totalIncome = incomeResult._sum.amount || 0;
    const totalExpense = expenseResult._sum.amount || 0;

    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      savingsRate:
        totalIncome > 0
          ? ((totalIncome - totalExpense) / totalIncome) * 100
          : 0,
      transactionCount,
    };
  }

  /**
   * Get spending by category (for pie/donut charts)
   */
  static async getCategoryBreakdown(userId: string, query: StatsQuery) {
    const dateFilter = this.buildDateFilter(query);

    const breakdown = await prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId, type: "EXPENSE", ...dateFilter },
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: "desc" } },
    });

    // Get category details
    const categoryIds = breakdown.map((b: any) => b.categoryId);
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true, icon: true, color: true },
    });

    const categoryMap = new Map(categories.map((c: any) => [c.id, c]));

    const totalExpense = breakdown.reduce((acc: number, b: any) => acc + (b._sum.amount || 0), 0);

    return breakdown.map((b: any) => {
      const amount = b._sum.amount || 0;
      return {
        category: categoryMap.get(b.categoryId)?.name || "Khác",
        amount: amount,
        percentage: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
        transactionCount: b._count,
      };
    });
  }

  /**
   * Get income by category
   */
  static async getIncomeBreakdown(userId: string, query: StatsQuery) {
    const dateFilter = this.buildDateFilter(query);

    const breakdown = await prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId, type: "INCOME", ...dateFilter },
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: "desc" } },
    });

    const categoryIds = breakdown.map((b: any) => b.categoryId);
    const categories = await prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true, icon: true, color: true },
    });

    const categoryMap = new Map(categories.map((c: any) => [c.id, c]));

    const totalIncome = breakdown.reduce((acc: number, b: any) => acc + (b._sum.amount || 0), 0);

    return breakdown.map((b: any) => {
      const amount = b._sum.amount || 0;
      return {
        category: categoryMap.get(b.categoryId)?.name || "Khác",
        amount: amount,
        percentage: totalIncome > 0 ? Math.round((amount / totalIncome) * 100) : 0,
        transactionCount: b._count,
      };
    });
  }

  /**
   * Get trend data over time (for line/bar charts)
   */
  static async getTrend(userId: string, query: StatsQuery) {
    const dateFilter = this.buildDateFilter(query);
    const period = query.period || "monthly";

    const transactions = await prisma.transaction.findMany({
      where: { userId, ...dateFilter },
      select: { type: true, amount: true, date: true },
      orderBy: { date: "asc" },
    });

    // Group by period
    const grouped = new Map<
      string,
      { income: number; expense: number; date: string }
    >();

    for (const tx of transactions) {
      const key = this.getDateKey(tx.date, period);
      const existing = grouped.get(key) || {
        income: 0,
        expense: 0,
        date: key,
      };

      if (tx.type === "INCOME") {
        existing.income += tx.amount;
      } else {
        existing.expense += tx.amount;
      }

      grouped.set(key, existing);
    }

    return Array.from(grouped.values()).map((g) => ({
      ...g,
      balance: g.income - g.expense,
    }));
  }

  /**
   * Get recent transactions summary
   */
  static async getRecentSummary(userId: string, days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const [recentTransactions, topExpenses] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId, date: { gte: startDate } },
        include: {
          category: {
            select: { name: true, icon: true, color: true },
          },
        },
        orderBy: { date: "desc" },
        take: 10,
      }),
      prisma.transaction.findMany({
        where: { userId, type: "EXPENSE", date: { gte: startDate } },
        include: {
          category: {
            select: { name: true, icon: true, color: true },
          },
        },
        orderBy: { amount: "desc" },
        take: 5,
      }),
    ]);

    return { recentTransactions, topExpenses };
  }

  /**
   * Get monthly comparison (current vs previous month)
   */
  static async getMonthlyComparison(userId: string) {
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonthStart = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1
    );

    const [currentMonth, previousMonth] = await Promise.all([
      this.getOverview(userId, {
        startDate: currentMonthStart.toISOString(),
        endDate: now.toISOString(),
      }),
      this.getOverview(userId, {
        startDate: previousMonthStart.toISOString(),
        endDate: currentMonthStart.toISOString(),
      }),
    ]);

    return {
      current: currentMonth,
      previous: previousMonth,
      incomeChange:
        previousMonth.totalIncome > 0
          ? ((currentMonth.totalIncome - previousMonth.totalIncome) /
              previousMonth.totalIncome) *
            100
          : 0,
      expenseChange:
        previousMonth.totalExpense > 0
          ? ((currentMonth.totalExpense - previousMonth.totalExpense) /
              previousMonth.totalExpense) *
            100
          : 0,
    };
  }

  // ===== Helper methods =====

  private static buildDateFilter(query: StatsQuery) {
    const filter: any = {};
    if (query.startDate || query.endDate) {
      filter.date = {};
      if (query.startDate) filter.date.gte = new Date(query.startDate);
      if (query.endDate) filter.date.lte = new Date(query.endDate);
    }
    return filter;
  }

  private static getDateKey(
    date: Date,
    period: "daily" | "weekly" | "monthly" | "yearly"
  ): string {
    switch (period) {
      case "daily":
        return date.toISOString().split("T")[0];
      case "weekly": {
        const d = new Date(date);
        d.setDate(d.getDate() - d.getDay());
        return d.toISOString().split("T")[0];
      }
      case "monthly":
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      case "yearly":
        return `${date.getFullYear()}`;
      default:
        return date.toISOString().split("T")[0];
    }
  }
}
