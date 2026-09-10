import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

/**
 * Các công cụ AI xử lý ảnh, văn bản và dự báo.
 *
 * Trước đây ba việc này nằm ở dịch vụ riêng "kepiter-brain" và API gọi sang
 * qua HTTP bằng biến BRAIN_SERVICE_URL. Khi toàn bộ hệ thống chuyển sang chạy
 * không máy chủ trên Vercel, một dịch vụ thường trú riêng vừa không còn chỗ
 * đứng vừa thêm một điểm có thể hỏng, trong khi cả ba việc đều chỉ gọi thẳng
 * Gemini chứ không dùng tài nguyên nào riêng của dịch vụ đó. Vì vậy chúng được
 * đưa về chạy ngay trong tiến trình của API — cùng lý do đã bỏ MCP trước đó.
 */

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export const SYSTEM_PROMPT = `You are Kepiter AI, a smart financial assistant. You help users manage their finances by:
1. Parsing and extracting financial data from text and images
2. Analyzing spending patterns and providing insights
3. Predicting future costs based on historical data
4. Answering financial questions

Always respond in a structured, helpful manner. When extracting transaction data, return it in JSON format.
Currency is in VND (Vietnamese Dong) by default unless specified otherwise.

Available expense categories: Electricity, Water, Gas/Fuel, Food & Dining, Transportation, Shopping, Healthcare, Education, Entertainment, Rent/Housing, Internet/Phone, Insurance, Other Expense

Available income categories: Salary, Freelance, Investment, Gift, Other Income`;

// ==================== Kiểu dữ liệu ====================

export interface ParsedTransaction {
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string;
  category: string;
  date: string;
}

export interface VisionResult {
  extractedText: string;
  parsedData: {
    transactions: ParsedTransaction[];
    summary: string;
    invoiceDetails?: {
      vendor?: string;
      invoiceNumber?: string;
      totalAmount?: number;
      date?: string;
      items?: Array<{
        name: string;
        quantity?: number;
        unitPrice?: number;
        total: number;
      }>;
    };
  };
}

export interface TextParseResult {
  parsedData: {
    transactions: ParsedTransaction[];
    summary: string;
  };
}

export interface PredictionResult {
  predictions: Array<{
    category: string;
    predictedAmount: number;
    period: string;
    periodLabel: string;
    confidence: number;
    reasoning: string;
  }>;
  insights: string;
}

// ==================== Tiện ích ====================

/** Gemini đôi khi bọc JSON trong khối mã markdown; hàm này bóc lớp bọc đó. */
function parseJsonLoose(raw: string): any {
  let text = raw.trim();
  if (text.startsWith("```json")) {
    text = text.replace(/^```json/, "").replace(/```$/, "").trim();
  } else if (text.startsWith("```")) {
    text = text.replace(/^```/, "").replace(/```$/, "").trim();
  }
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON found in response");
    return JSON.parse(match[0]);
  }
}

// ==================== Đọc ảnh hoá đơn ====================

/**
 * Dùng Gemini Vision đọc thẳng ảnh hoá đơn.
 *
 * Luồng cũ chạy Tesseract.js để lấy chữ trước rồi mới đưa cho mô hình. Bước đó
 * đã bỏ vì Tesseract phải nạp vài chục MB dữ liệu ngôn ngữ mỗi lần khởi động
 * nguội, không phù hợp môi trường serverless, trong khi Gemini Vision vốn đã là
 * đường xử lý chính nên kết quả không đổi.
 */
export async function analyzeWithVision(
  imageUrl: string,
  ocrText?: string
): Promise<VisionResult> {
  const contextNote = ocrText
    ? `\n\nOCR-extracted text for reference (may be imperfect):\n"""\n${ocrText}\n"""`
    : "";

  const prompt = `${SYSTEM_PROMPT}

Analyze this invoice/receipt image and extract all financial information. ${contextNote}

Return a JSON object with this exact structure:
{
  "extractedText": "<the text content visible in the image>",
  "transactions": [
    {
      "type": "INCOME" or "EXPENSE",
      "amount": <number in VND>,
      "description": "<what the expense/income is for>",
      "category": "<one of the available categories>",
      "date": "<YYYY-MM-DD, use today if not visible>"
    }
  ],
  "summary": "<brief summary of the invoice>",
  "invoiceDetails": {
    "vendor": "<store/company name if visible>",
    "invoiceNumber": "<invoice number if visible>",
    "totalAmount": <total amount>,
    "date": "<date on invoice>",
    "items": [
      {
        "name": "<item name>",
        "quantity": <qty>,
        "unitPrice": <price per unit>,
        "total": <line total>
      }
    ]
  }
}

Important:
- If it's a utility bill (electricity, water, gas), categorize accordingly
- If amounts are in other currencies, convert to VND (approximate is fine)
- Today's date: ${new Date().toISOString().split("T")[0]}
- Return valid JSON only`;

  // Tải ảnh từ Cloudinary rồi mã hoá base64 để gửi kèm lời nhắc.
  const imageResponse = await fetch(imageUrl);
  if (!imageResponse.ok) {
    throw new Error(`Không tải được ảnh từ kho lưu trữ (HTTP ${imageResponse.status})`);
  }
  const imageBuffer = await imageResponse.arrayBuffer();
  const base64Image = Buffer.from(imageBuffer).toString("base64");
  const mimeType = imageResponse.headers.get("content-type") || "image/jpeg";

  const model = genAI.getGenerativeModel({
    model: GEMINI_MODEL,
    generationConfig: { responseMimeType: "application/json" },
  });

  const response = await model.generateContent([
    { inlineData: { mimeType, data: base64Image } },
    prompt,
  ]);

  const responseText = response.response.text();

  try {
    const parsed = parseJsonLoose(responseText);
    return {
      extractedText: parsed.extractedText || ocrText || "",
      parsedData: {
        transactions: parsed.transactions || [],
        summary: parsed.summary || "Image analyzed",
        invoiceDetails: parsed.invoiceDetails,
      },
    };
  } catch (error) {
    console.error("Failed to parse Gemini Vision response:", responseText);
    throw new Error(
      `Failed to parse AI vision response: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

// ==================== Đọc văn bản tự do ====================

export async function parseFinancialText(text: string): Promise<TextParseResult> {
  const prompt = `${SYSTEM_PROMPT}

Analyze the following financial text and extract all transactions. Return a JSON object with this exact structure:
{
  "transactions": [
    {
      "type": "INCOME" or "EXPENSE",
      "amount": <number in VND>,
      "description": "<brief description>",
      "category": "<one of the available categories>",
      "date": "<YYYY-MM-DD format, use today if not specified>"
    }
  ],
  "summary": "<brief summary of what was extracted>"
}

Important rules:
- If the text mentions "lương" or "salary", it's INCOME with category "Salary"
- If the text mentions "điện" or "electricity", it's EXPENSE with category "Electricity"
- If the text mentions "nước" or "water", it's EXPENSE with category "Water"
- If the text mentions "xăng" or "gas/fuel", it's EXPENSE with category "Gas/Fuel"
- Convert any currency mentioned to VND if possible
- If no date is mentioned, use today's date: ${new Date().toISOString().split("T")[0]}
- Always return valid JSON only, no markdown formatting

User's financial text:
"""
${text}
"""`;

  const model = genAI.getGenerativeModel({
    model: GEMINI_MODEL,
    generationConfig: { responseMimeType: "application/json" },
  });

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();

  try {
    const parsed = parseJsonLoose(responseText);
    return {
      parsedData: {
        transactions: parsed.transactions || [],
        summary: parsed.summary || "Text parsed successfully",
      },
    };
  } catch (error) {
    console.error("Failed to parse Gemini response:", responseText);
    throw new Error("Failed to parse AI response");
  }
}

// ==================== Dự báo chi tiêu ====================

export interface HistoricalTransaction {
  type: string;
  amount: number;
  category: string;
  date: string;
}

export async function generatePredictionData(
  historicalData: HistoricalTransaction[],
  categories?: string[],
  months = 3
): Promise<PredictionResult> {
  if (historicalData.length === 0) {
    return {
      predictions: [],
      insights:
        "Chưa đủ dữ liệu lịch sử để dự báo. Hãy thêm giao dịch trước đã.",
    };
  }

  const now = new Date();
  const futureMonths = [];
  for (let i = 1; i <= months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    futureMonths.push({
      period: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    });
  }

  const categoryFilter = categories?.length
    ? `Focus on these categories: ${categories.join(", ")}`
    : "Analyze all spending categories";

  const prompt = `${SYSTEM_PROMPT}

Based on the user's historical transaction data, predict future spending.

${categoryFilter}

Historical transaction data:
${JSON.stringify(historicalData, null, 2)}

Predict spending for these future periods:
${futureMonths.map((m) => `- ${m.label} (${m.period})`).join("\n")}

Return a JSON object:
{
  "predictions": [
    {
      "category": "<category name>",
      "predictedAmount": <predicted amount in VND>,
      "period": "<YYYY-MM format>",
      "periodLabel": "<e.g., April 2026>",
      "confidence": <0.0 to 1.0>,
      "reasoning": "<brief explanation of the prediction>"
    }
  ],
  "insights": "<overall financial insights and recommendations>"
}

Rules:
- Consider seasonal patterns (e.g., higher electricity in summer)
- Factor in trends (increasing/decreasing spending)
- Provide confidence scores (higher = more data, clearer pattern)
- Include actionable insights
- Return valid JSON only`;

  const model = genAI.getGenerativeModel({
    model: GEMINI_MODEL,
    generationConfig: { responseMimeType: "application/json" },
  });

  const response = await model.generateContent(prompt);
  const responseText = response.response.text();

  try {
    const parsed = parseJsonLoose(responseText);
    return {
      predictions: parsed.predictions || [],
      insights: parsed.insights || "Analysis complete",
    };
  } catch (error) {
    console.error("Failed to parse prediction response:", responseText);
    throw new Error("Failed to generate predictions");
  }
}
