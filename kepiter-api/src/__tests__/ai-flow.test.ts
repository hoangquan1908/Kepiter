import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Mock dependencies trước khi import app
vi.mock('../services/ai.service', () => ({
  AIService: {
    chat: vi.fn(),
  }
}));

import app from '../index';
import { AIService } from '../services/ai.service';

describe('Integration Test: Workflow AI Chat (Pattern A)', () => {
  const JWT_SECRET = process.env.JWT_SECRET || 'kepiter_secret_key_for_testing';
  let validToken: string;
  let testUserId = 'test-user-id';

  beforeEach(() => {
    vi.clearAllMocks();
    // Tạo token thật để test luồng: UI -> [JWT] -> Backend
    validToken = jwt.sign({ userId: testUserId, role: 'user' }, JWT_SECRET, { expiresIn: '1h' });
    process.env.JWT_SECRET = JWT_SECRET;
  });

  it('Step 1 & 2: Backend chặn request không có JWT hoặc JWT sai', async () => {
    const res = await request(app).post('/api/ai/chat').send({ message: 'Hello' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('Step 3 & 4: Backend nhận JWT hợp lệ và gọi AI Service thành công', async () => {
    const testMessage = 'Tôi vừa nạp 100k tiền điện thoại';
    const mockAIResponse = {
      success: true,
      data: {
        text: 'Đã lưu giao dịch tiền điện thoại 100k',
        conversationId: 'conv-123'
      }
    };

    // MOCK: Bước này giả lập quá trình AI trả `toolCalls` -> Backend gọi MCP -> MCP gọi Postgres thành công.
    // Việc này giúp test chạy trong 0.1s thay vì 10s và KHÔNG tốn phí gọi Gemini API.
    vi.mocked(AIService.chat).mockResolvedValue(mockAIResponse as any);

    const res = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ message: testMessage });

    // Bắt buộc status 200 HTTP (Nghĩa là JWT Pass)
    expect(res.status).toBe(200);

    // Kiểm tra Backend ĐÃ gọi hàm chat của AIService với đúng UserId bóc được từ JWT
    expect(AIService.chat).toHaveBeenCalledWith(testUserId, testMessage, undefined, undefined);

    // Kiểm tra API trả về đúng mock
    expect(res.body.data.text).toBe('Đã lưu giao dịch tiền điện thoại 100k');
  });
});
