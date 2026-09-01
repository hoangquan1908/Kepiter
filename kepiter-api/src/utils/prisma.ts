import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const getPrisma = () => {
  if (!globalForPrisma.prisma) {
    // Skip validation in test environment
    if (process.env.NODE_ENV !== 'test') {
      const databaseUrl = process.env.DATABASE_URL;
      if (!databaseUrl) {
        throw new Error("DATABASE_URL is not set in environment variables");
      }
    }

    // Parse URL manually to handle usernames with dots (Supabase pooler)
    const dbUrl = new URL(process.env.DATABASE_URL!);
    const pool = new pg.Pool({
      host: dbUrl.hostname,
      port: parseInt(dbUrl.port) || 5432,
      database: dbUrl.pathname.replace('/', ''),
      user: decodeURIComponent(dbUrl.username),
      password: decodeURIComponent(dbUrl.password),
      ssl: { rejectUnauthorized: false },
      // Trên nền tảng serverless mỗi request có thể chạy trong một bản sao
      // riêng, nên mỗi bản chỉ giữ 1 kết nối để không vắt kiệt pooler Supabase.
      // Khi chạy như một tiến trình thường trú, đặt DB_POOL_MAX=10.
      max: Number(process.env.DB_POOL_MAX) || 1,
    });

    const adapter = new PrismaPg(pool);

    globalForPrisma.prisma = new PrismaClient({
      // @ts-ignore - Prisma 7 IDE type mismatch
      adapter,
      log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
    });
  }
  return globalForPrisma.prisma;
};

export const prisma = getPrisma();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;