import { genAI, GEMINI_MODEL, SYSTEM_PROMPT } from "../config.js";

interface ChatContext {
  recentTransactions?: Array<{
    type: string;
    amount: number;
    description: string;
    category: string;
    date: string;
  }>;
}

interface ChatResult {
  reply: string;
  metadata?: {
    suggestedActions?: string[];
    relatedCategories?: string[];
  };
}

/**
 * Handle AI chat conversations about finances
 */
export async function handleChat(
  message: string,
  context?: ChatContext
): Promise<ChatResult> {
  const transactionContext = context?.recentTransactions?.length
    ? `\n\nUser's recent transactions for reference (most recent first):\n${JSON.stringify(
        context.recentTransactions.slice(0, 20),
        null,
        2
      )}`
    : "\n\nNo transaction history available yet.";

  const prompt = `${SYSTEM_PROMPT}

${transactionContext}

Respond to the user's message about their finances. Be helpful, concise, and provide actionable advice.
If they ask about specific spending, reference their actual transaction data.
If they ask for analysis, provide detailed breakdowns.

Return a JSON object:
{
  "reply": "<your helpful response in markdown format>",
  "metadata": {
    "suggestedActions": ["<follow-up action 1>", "<follow-up action 2>"],
    "relatedCategories": ["<related category 1>"]
  }
}

User's message: "${message}"`;

  const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });

  const response = await model.generateContent(prompt);
  const responseText = response.response.text();

  try {
    const parsed = JSON.parse(responseText);
    return {
      reply: parsed.reply || "I'm sorry, I couldn't process that request.",
      metadata: parsed.metadata,
    };
  } catch (error) {
    console.error("Failed to parse chat response:", responseText);
    return {
      reply: "I encountered an error processing your request. Please try again.",
    };
  }
}
