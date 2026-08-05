import { describe, it, expect, vi, beforeEach } from 'vitest';
import { parseText } from '../tools/text-parser';

// BƯỚC 1: MOCK PHỤ THUỘC BÊN NGOÀI
// MCP Server kepiter-brain phụ thuộc rất lớn vào Gemini. 
// Chúng ta sẽ chặn không cho hàm getGenerativeModel thực hiện kết nối mạng để tiết kiệm tiền và thời gian chạy CI.
vi.mock('../config', () => {
  return {
    GEMINI_MODEL: 'gemini-1.5-flash',
    SYSTEM_PROMPT: 'You are Kepiter AI...',
    genAI: {
      getGenerativeModel: vi.fn(),
    }
  };
});

import { genAI } from '../config';

describe('MCP Server Tool: parse_financial_text', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Flow 1 (Bình thường): Nhận prompt từ user -> AI sinh JSON -> Parse đúng object -> Trả về kết quả', async () => {
    const rawInputText = "Hôm qua mua vé xem phim hết 120k";
    
    // Giả lập kết quả chính xác của Gemini sau khi xử lý lệnh bằng System Prompt
    const mockGeminiResponse = {
      transactions: [
        {
          type: "EXPENSE",
          amount: 120000,
          description: "mua vé xem phim",
          category: "Entertainment",
          date: "2026-04-01"
        }
      ],
      summary: "Đã trích xuất 1 khoản chi tiêu"
    };

    // Thiết lập cho genAI luôn trả về JSON giả lập trên thay vì suy nghĩ thật
    const mockModel = {
      generateContent: vi.fn().mockResolvedValue({
        response: {
          text: () => JSON.stringify(mockGeminiResponse)
        }
      })
    };
    
    vi.mocked(genAI.getGenerativeModel).mockReturnValue(mockModel as any);

    // BƯỚC 2: THỰC THI HÀM TOOL CỦA MCP
    const result = await parseText(rawInputText);

    // BƯỚC 3: KIỂM TRA ĐIỀU KIỆN
    // Kiểm tra xem Tool MCP có lấy đúng câu text của User ghép vào system prompt để gửi cho Gemini không?
    expect(mockModel.generateContent).toHaveBeenCalledTimes(1);
    const passedPrompt = mockModel.generateContent.mock.calls[0][0] as string;
    expect(passedPrompt).toContain(rawInputText);

    // Kiểm tra array trả về có chính xác số lượng và cấu trúc ko (giúp Backend không bị sập khi đọc sai kiểu dữ liệu)
    expect(result.parsedData.transactions).toHaveLength(1);
    expect(result.parsedData.transactions[0].amount).toBe(120000);
    expect(result.parsedData.summary).toBe("Đã trích xuất 1 khoản chi tiêu");
  });

  it('Flow 2 (Bảo vệ lỗi): Xử lý an toàn khi Gemini bị ảo giác nhả rác không chuẩn JSON', async () => {
    // Tình huống xấu: API Google bị chập mạch trả về Markdown hoặc đoạn chat bình thường thay vì object cấu trúc JSON.
    const mockModel = {
      generateContent: vi.fn().mockResolvedValue({
        response: {
          text: () => "This is not JSON"
        }
      })
    };
    vi.mocked(genAI.getGenerativeModel).mockReturnValue(mockModel as any);

    // Hành vi mong đợi của MCP Tool: Phải Ném ra lỗi (Reject) thay vì crash Server.
    // Lỗi này sẽ bị `switch case` trong file `mcp-server.ts` gom vào mục `isError: true` và báo về Backend an toàn.
    await expect(parseText("Đây là một text ngẫu nhiên")).rejects.toThrow("Failed to parse AI response");
  });
});
