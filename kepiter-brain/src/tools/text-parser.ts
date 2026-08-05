import { genAI, GEMINI_MODEL, SYSTEM_PROMPT } from "../config.js";

interface ParsedTransaction {
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string;
  category: string;
  date: string;
}

interface TextParseResult {
  parsedData: {
    transactions: ParsedTransaction[];
    summary: string;
  };
}

/**
 * Parse plain text financial input using Gemini
 */
export async function parseText(text: string): Promise<TextParseResult> {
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
    generationConfig: { responseMimeType: "application/json" }
  });

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();

  try {
    const parsed = JSON.parse(responseText);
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
