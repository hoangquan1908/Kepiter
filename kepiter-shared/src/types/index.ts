// ==================== Shared Types ====================
// These types are shared between kepiter-api, kepiter-brain, and kepiter-web

export type TransactionType = "INCOME" | "EXPENSE";
export type TransactionSource = "MANUAL" | "AI_TEXT" | "AI_IMAGE" | "OCR";
export type InvoiceStatus = "PENDING" | "PROCESSING" | "PARSED" | "FAILED";
export type ChatRole = "USER" | "ASSISTANT" | "SYSTEM";
export type CategoryType = "INCOME" | "EXPENSE" | "BOTH";

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string | null;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: CategoryType;
  isDefault: boolean;
  userId?: string | null;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  currency: string;
  description: string;
  note?: string | null;
  categoryId: string;
  category?: Pick<Category, "id" | "name" | "icon" | "color">;
  date: string;
  source: TransactionSource;
  metadata?: any;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  userId: string;
  imageUrl?: string | null;
  cloudinaryId?: string | null;
  rawText?: string | null;
  parsedData?: any;
  status: InvoiceStatus;
  transactionId?: string | null;
  transaction?: Transaction | null;
  createdAt: string;
  updatedAt: string;
}

export interface Prediction {
  id: string;
  userId: string;
  category: string;
  predictedAmount: number;
  period: string;
  periodLabel: string;
  confidence: number;
  basedOnMonths: number;
  reasoning?: string | null;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  conversationId: string;
  role: ChatRole;
  content: string;
  metadata?: any;
  createdAt: string;
}

export interface Budget {
  id: string;
  userId: string;
  category: string;
  amount: number;
  period: "weekly" | "monthly" | "yearly";
  startDate: string;
  endDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

// ==================== API Response Types ====================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AuthResponse {
  user: Omit<User, "updatedAt">;
  token: string;
}

export interface StatsOverview {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  savingsRate: number;
  transactionCount: number;
}

export interface CategoryBreakdown {
  category: Pick<Category, "id" | "name" | "icon" | "color"> | undefined;
  totalAmount: number;
  transactionCount: number;
}

export interface TrendData {
  date: string;
  income: number;
  expense: number;
  balance: number;
}

export interface MonthlyComparison {
  current: StatsOverview;
  previous: StatsOverview;
  incomeChange: number;
  expenseChange: number;
}
