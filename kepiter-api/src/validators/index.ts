import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain at least one uppercase, one lowercase letter, and one number"
    ),
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const createTransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.number().positive("Amount must be positive"),
  currency: z.string().default("VND"),
  description: z.string().min(1, "Description is required").max(500),
  note: z.string().max(1000).optional(),
  categoryId: z.string().min(1, "Category is required"),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date format",
  }),
  source: z.enum(["MANUAL", "AI_TEXT", "AI_IMAGE", "OCR"]).default("MANUAL"),
  metadata: z.any().optional(),
});

export const updateTransactionSchema = createTransactionSchema.partial();

export const createCategorySchema = z.object({
  name: z.string().min(1, "Name is required").max(50),
  icon: z.string().default("📦"),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color format").default("#6366f1"),
  type: z.enum(["INCOME", "EXPENSE", "BOTH"]).default("BOTH"),
});

export const parseTextSchema = z.object({
  text: z.string().min(1, "Text is required").max(10000),
});

export const chatSchema = z.object({
  message: z.string().min(1, "Message is required").max(5000),
  conversationId: z.string().optional(),
});

export const predictionSchema = z.object({
  categories: z.array(z.string()).optional(),
  months: z.number().int().min(1).max(12).default(3),
});

export const budgetSchema = z.object({
  category: z.string().min(1, "Category is required"),
  amount: z.number().positive("Amount must be positive"),
  period: z.enum(["weekly", "monthly", "yearly"]),
  startDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date format",
  }),
  endDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    })
    .optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type ParseTextInput = z.infer<typeof parseTextSchema>;
export type ChatInput = z.infer<typeof chatSchema>;
export type PredictionInput = z.infer<typeof predictionSchema>;
export type BudgetInput = z.infer<typeof budgetSchema>;
