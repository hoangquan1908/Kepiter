import { genAI, GEMINI_MODEL, SYSTEM_PROMPT } from "../config.js";

interface PredictionResult {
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

interface HistoricalTransaction {
  type: string;
  amount: number;
  category: string;
  date: string;
}

/**
 * Generate cost predictions based on historical spending data
 */
export async function generatePredictions(
  historicalData: HistoricalTransaction[],
  categories?: string[],
  months = 3
): Promise<PredictionResult> {
  if (historicalData.length === 0) {
    return {
      predictions: [],
      insights:
        "Not enough historical data to make predictions. Add more transactions first.",
    };
  }

  // Calculate next months
  const now = new Date();
  const futureMonths = [];
  for (let i = 1; i <= months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    futureMonths.push({
      period: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    });
  }

  const categoryFilter = categories?.length
    ? `Focus on these categories: ${categories.join(", ")}`
    : "Analyze all spending categories";

  const prompt = `${SYSTEM_PROMPT}

Based on the user's historical transaction data, predict future spending.

${categoryFilter}

Historical transaction data (last 12 months):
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

  const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });

  const response = await model.generateContent(prompt);
  const responseText = response.response.text();

  try {
    const parsed = JSON.parse(responseText);
    return {
      predictions: parsed.predictions || [],
      insights: parsed.insights || "Analysis complete",
    };
  } catch (error) {
    console.error("Failed to parse prediction response:", responseText);
    throw new Error("Failed to generate predictions");
  }
}
