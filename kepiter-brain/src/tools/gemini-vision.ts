import { genAI, GEMINI_MODEL, SYSTEM_PROMPT } from "../config.js";

interface VisionResult {
  extractedText: string;
  parsedData: {
    transactions: Array<{
      type: "INCOME" | "EXPENSE";
      amount: number;
      description: string;
      category: string;
      date: string;
    }>;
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

/**
 * Use Gemini Vision to analyze invoice images directly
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

  // Fetch the image and convert to base64
  const imageResponse = await fetch(imageUrl);
  const imageBuffer = await imageResponse.arrayBuffer();
  const base64Image = Buffer.from(imageBuffer).toString("base64");
  const mimeType = imageResponse.headers.get("content-type") || "image/jpeg";

  const model = genAI.getGenerativeModel({ 
    model: GEMINI_MODEL,
    generationConfig: { responseMimeType: "application/json" }
  });

  const response = await model.generateContent([
    {
      inlineData: {
        mimeType,
        data: base64Image,
      },
    },
    prompt,
  ]);

  const responseText = response.response.text();

  try {
    // Attempt cleaning extra characters (like markdown code blocks)
    let cleanedText = responseText.trim();
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText.replace(/^```json/, "").replace(/```$/, "").trim();
    } else if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.replace(/^```/, "").replace(/```$/, "").trim();
    }

    // Attempt direct parse, then fallback to regex if still failing
    let parsed;
    try {
      parsed = JSON.parse(cleanedText);
    } catch (e) {
      const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found in response");
      parsed = JSON.parse(jsonMatch[0]);
    }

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
    throw new Error(`Failed to parse AI vision response: ${error instanceof Error ? error.message : String(error)}`);
  }
}
