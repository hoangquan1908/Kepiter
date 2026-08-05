import prisma from "./utils/prisma";
import bcrypt from "bcryptjs";

async function main() {
  console.log("🌱 Seeding database...");

  // Create a demo user
  const hashedPassword = await bcrypt.hash("Demo@1234", 12);

  const user = await prisma.user.upsert({
    where: { email: "demo@kepiter.com" },
    update: {},
    create: {
      email: "demo@kepiter.com",
      password: hashedPassword,
      name: "Demo User",
      currency: "VND",
    },
  });

  console.log("✅ Demo user created:", user.email);

  // Create default categories (Global - userId: null)
  const defaultCategories = [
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
    { name: "Salary", icon: "💰", color: "#22c55e", type: "INCOME" as const },
    { name: "Freelance", icon: "💻", color: "#06b6d4", type: "INCOME" as const },
    { name: "Investment", icon: "📈", color: "#eab308", type: "INCOME" as const },
    { name: "Gift", icon: "🎁", color: "#f43f5e", type: "INCOME" as const },
    { name: "Other Income", icon: "💵", color: "#84cc16", type: "INCOME" as const },
  ];

  for (const cat of defaultCategories) {
    // Check if global category already exists
    const existingGlobal = await prisma.category.findFirst({
      where: { name: cat.name, userId: null }
    });

    if (!existingGlobal) {
      await prisma.category.create({
        data: {
          ...cat,
          userId: null,
          isDefault: true,
        },
      });
    }
  }

  console.log("✅ Default global categories created");

  // Get category IDs for sample transactions (prioritize global ones)
  const allCategories = await prisma.category.findMany({
    where: { 
      OR: [
        { userId: user.id },
        { userId: null, isDefault: true }
      ]
    }
  });

  const catMap = new Map(allCategories.map((c: any) => [c.name, c.id]));

  // Create sample transactions (last 3 months)
  const now = new Date();
  const sampleTransactions = [
    // Income
    { type: "INCOME" as const, amount: 15000000, description: "Monthly Salary - March", category: "Salary", daysAgo: 5 },
    { type: "INCOME" as const, amount: 15000000, description: "Monthly Salary - February", category: "Salary", daysAgo: 35 },
    { type: "INCOME" as const, amount: 15000000, description: "Monthly Salary - January", category: "Salary", daysAgo: 65 },
    { type: "INCOME" as const, amount: 3000000, description: "Freelance web project", category: "Freelance", daysAgo: 15 },
    { type: "INCOME" as const, amount: 500000, description: "Birthday gift from family", category: "Gift", daysAgo: 20 },

    // Expenses
    { type: "EXPENSE" as const, amount: 850000, description: "Electricity bill - March", category: "Electricity", daysAgo: 3 },
    { type: "EXPENSE" as const, amount: 780000, description: "Electricity bill - February", category: "Electricity", daysAgo: 33 },
    { type: "EXPENSE" as const, amount: 920000, description: "Electricity bill - January", category: "Electricity", daysAgo: 63 },
    { type: "EXPENSE" as const, amount: 150000, description: "Water bill - March", category: "Water", daysAgo: 4 },
    { type: "EXPENSE" as const, amount: 130000, description: "Water bill - February", category: "Water", daysAgo: 34 },
    { type: "EXPENSE" as const, amount: 500000, description: "Gas/Fuel - Week 1 March", category: "Gas/Fuel", daysAgo: 2 },
    { type: "EXPENSE" as const, amount: 450000, description: "Gas/Fuel - Week 3 Feb", category: "Gas/Fuel", daysAgo: 25 },
    { type: "EXPENSE" as const, amount: 3500000, description: "Rent - March", category: "Rent/Housing", daysAgo: 1 },
    { type: "EXPENSE" as const, amount: 3500000, description: "Rent - February", category: "Rent/Housing", daysAgo: 31 },
    { type: "EXPENSE" as const, amount: 2500000, description: "Groceries + dining out", category: "Food & Dining", daysAgo: 7 },
    { type: "EXPENSE" as const, amount: 1800000, description: "Weekly groceries", category: "Food & Dining", daysAgo: 14 },
    { type: "EXPENSE" as const, amount: 350000, description: "Movie + snacks", category: "Entertainment", daysAgo: 10 },
    { type: "EXPENSE" as const, amount: 200000, description: "Internet bill", category: "Internet/Phone", daysAgo: 5 },
    { type: "EXPENSE" as const, amount: 1200000, description: "Online course - React Advanced", category: "Education", daysAgo: 18 },
    { type: "EXPENSE" as const, amount: 800000, description: "New headphones", category: "Shopping", daysAgo: 22 },
    { type: "EXPENSE" as const, amount: 500000, description: "Health checkup", category: "Healthcare", daysAgo: 40 },
  ];

  for (const tx of sampleTransactions) {
    const date = new Date(now);
    date.setDate(date.getDate() - tx.daysAgo);

    await prisma.transaction.create({
      data: {
        userId: user.id,
        type: tx.type,
        amount: tx.amount,
        currency: "VND",
        description: tx.description,
        categoryId: catMap.get(tx.category) || allCategories[0].id,
        date,
        source: "MANUAL",
      },
    });
  }

  console.log("✅ Sample transactions created");
  console.log("\n🎉 Database seeded successfully!");
  console.log("\n📧 Demo login: demo@kepiter.com / Demo@1234");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
