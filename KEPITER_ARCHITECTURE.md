# Kepiter — Kiến trúc và luồng hoạt động

> Tài liệu kỹ thuật mô tả cấu trúc hệ thống, luồng chạy và chức năng từng hàm.
> Nguồn: đọc trực tiếp mã nguồn dự án Kepiter. Mọi con số trong tài liệu đều lấy từ code, không suy đoán.
>
> | | |
> |---|---|
> | Phiên bản tài liệu | 1.0 |
> | Người lập | Hoàng Hồng Quân |
> | Đối tượng đọc | Lập trình viên tiếp nhận dự án, người phân tích nghiệp vụ, người kiểm thử |

---

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [Bản đồ thư mục](#2-bản-đồ-thư-mục)
3. [Kiến trúc: 3 gói mã nguồn, 4 tiến trình](#3-kiến-trúc-3-gói-mã-nguồn-4-tiến-trình)
4. [Luồng hoạt động](#4-luồng-hoạt-động)
5. [Mô tả hàm — kepiter-api](#5-mô-tả-hàm--kepiter-api)
6. [Mô tả hàm — kepiter-brain](#6-mô-tả-hàm--kepiter-brain)
7. [Mô tả hàm — kepiter-web](#7-mô-tả-hàm--kepiter-web)
8. [Mô hình dữ liệu](#8-mô-hình-dữ-liệu)
9. [Cấu hình và biến môi trường](#9-cấu-hình-và-biến-môi-trường)
10. [Điểm tồn đọng phát hiện khi đọc code](#10-điểm-tồn-đọng-phát-hiện-khi-đọc-code)

---

## 1. Tổng quan

Kepiter là ứng dụng Web quản lý tài chính và chi tiêu cá nhân. Nguyên tắc thiết kế cốt lõi: **trí tuệ nhân tạo là
cổng nhập liệu**. Người dùng không điền biểu mẫu nhiều trường mà mô tả bằng một câu hoặc chụp ảnh hoá đơn; hệ thống
tự chuyển thành dữ liệu có cấu trúc.

Hai chế độ nhập liệu:

| Chế độ | Người dùng làm | Hệ thống xử lý |
|---|---|---|
| Văn bản tự do | Gõ `"Sáng mua xăng 200k, trưa ăn cơm 50k"` | Gemini tách thành từng giao dịch, gán loại thu/chi, số tiền, danh mục, ngày |
| Ảnh hoá đơn | Chụp hoặc tải ảnh hoá đơn điện, nước, xăng, phiếu lương | Tesseract.js trích xuất văn bản, Gemini Vision phân tích ảnh kèm văn bản đó |

Kết quả bóc tách **luôn là đề xuất** — chỉ trở thành giao dịch chính thức sau khi người dùng xác nhận.

---

## 2. Bản đồ thư mục

```
Kepiter-main/
├── kepiter-web/          Giao diện — Next.js 14 App Router
│   └── src/
│       ├── app/          Các trang: dashboard, history, stats, chat, profile, transactions, auth
│       ├── components/   GlassCard + ui/{badge,button,card}
│       ├── lib/          api.ts (lớp gọi API), utils.ts
│       └── middleware.ts Chặn route khi chưa đăng nhập
│
├── kepiter-api/          Dịch vụ nghiệp vụ — Express 4
│   └── src/
│       ├── index.ts      Điểm khởi động, đăng ký middleware và route
│       ├── routes/       6 tệp định tuyến
│       ├── controllers/  6 tệp — nhận request, gọi service, trả response
│       ├── services/     6 tệp — toàn bộ quy tắc nghiệp vụ
│       ├── middleware/   auth, validate, upload, error
│       ├── validators/   Khuôn kiểm tra dữ liệu bằng Zod
│       ├── utils/        prisma, cloudinary, response
│       ├── types/        Kiểu dùng chung trong gói
│       └── seed.ts       Nạp dữ liệu mẫu
│
├── kepiter-brain/        Dịch vụ AI — Express 4 + máy chủ MCP
│   └── src/
│       ├── index.ts      Một app Express phục vụ CẢ REST lẫn MCP
│       ├── mcp-server.ts Bản tách riêng của phần MCP
│       ├── config.ts     Khởi tạo Gemini, hằng số mô hình và câu lệnh hệ thống
│       ├── tools/        text-parser, ocr-processor, gemini-vision, predictor, chat-handler
│       └── utils/        prisma
│
├── kepiter-shared/       Kiểu TypeScript dùng chung — không phải dịch vụ
├── requirements/         Tài liệu phân tích nghiệp vụ
├── docker-compose.yml    PostgreSQL 16 cho môi trường phát triển cục bộ
└── render.yaml           Khai báo 4 dịch vụ khi triển khai
```

---

## 3. Kiến trúc: 3 gói mã nguồn, 4 tiến trình

### 3.1. Điểm dễ hiểu nhầm nhất

**`kepiter-brain` và `kepiter-mcp` KHÔNG phải hai chương trình khác nhau.** Chúng là **cùng một tệp mã nguồn**.

Trong `kepiter-brain/src/index.ts` chỉ có **một** `app.listen()`, và ứng dụng Express đó đăng ký cả 7 đường dẫn:

| Đường dẫn | Vai trò |
|---|---|
| `GET /api/health` | brain — kiểm tra tình trạng |
| `POST /api/parse-text` | brain — bóc tách văn bản |
| `POST /api/parse-image` | brain — OCR + đọc ảnh |
| `POST /api/chat` | brain — **không ai gọi tới, xem mục 10** |
| `POST /api/predict` | brain — dự báo chi phí |
| `GET /sse` | mcp — mở kênh Server-Sent Events |
| `POST /message` | mcp — nhận thông điệp MCP theo phiên |

Bốn lệnh trong `kepiter-brain/package.json` chỉ có hai nội dung, giống hệt nhau:

```
dev        = tsx watch src/index.ts
mcp        = tsx watch src/index.ts     ← y hệt dev
start      = node dist/index.js
start:mcp  = node dist/index.js         ← y hệt start
```

Trên Render, `render.yaml` khai báo `kepiter-brain` và `kepiter-mcp` là hai dịch vụ nhưng **cả hai đều có
`rootDir: kepiter-brain`** — tức là deploy cùng một chương trình hai lần, chỉ khác cổng (4001 và 3001). Lý do hợp
lý là tách tải: luồng chat gọi công cụ liên tục và cần phản hồi nhanh, trong khi OCR và đọc ảnh rất nặng; để chung
một tiến trình thì hai loại việc tranh nhau CPU.

**Khi chạy trên máy cá nhân chỉ cần một tiến trình**, vì `kepiter-api` mặc định gọi MCP vào
`http://localhost:4001/sse` — chính là cổng của brain.

### 3.2. Ai chịu trách nhiệm việc gì

| Thành phần | Cổng | Chịu trách nhiệm | Cố ý không làm |
|---|---|---|---|
| `kepiter-web` | 3000 | Hiển thị, thu nhận thao tác, chặn route khi chưa đăng nhập | Không chứa quy tắc nghiệp vụ, không nối thẳng cơ sở dữ liệu |
| `kepiter-api` | 4000 | Quy tắc nghiệp vụ, xác thực, kiểm tra dữ liệu, đọc ghi dữ liệu, **điều phối hội thoại** | Không tự xử lý ảnh, không tự phân tích văn bản |
| `kepiter-brain` | 4001 | Bóc tách văn bản, đọc ảnh hoá đơn, dự báo chi phí | Không ra quyết định nghiệp vụ |
| `kepiter-mcp` | 3001 | Công bố 5 công cụ cho mô hình tự gọi | Không tự quyết định gọi công cụ nào |

**Chat nằm ở `kepiter-api`, không nằm ở brain.** `ai.service.ts` chỉ gọi sang brain đúng ba đường:
`/api/parse-text`, `/api/parse-image`, `/api/predict`.

### 3.3. Hai cửa vào cùng một kho hàm

Gói `kepiter-brain` chứa các hàm xử lý AI. Có **hai cửa** cùng gọi vào chính các hàm đó:

```
                      ┌─────────────────────────┐
   kepiter-api ──────▶│  Cửa REST  /api/*       │──┐
   (chủ động gọi)     └─────────────────────────┘  │   ┌──────────────────┐
                                                    ├──▶│ text-parser      │
                      ┌─────────────────────────┐  │   │ ocr-processor    │
   Mô hình Gemini ───▶│  Cửa MCP   /sse         │──┘   │ gemini-vision    │
   (tự quyết định)    └─────────────────────────┘      │ predictor        │
                                                        └──────────────────┘
```

Khác nhau ở chỗ **ai bấm nút**, không phải làm gì. Cùng việc đọc ảnh hoá đơn: người dùng bấm tải ảnh thì api gọi
cửa REST; mô hình đang chat mà thấy cần đọc ảnh thì nó gọi cửa MCP.

### 3.4. Sơ đồ tầng

```
┌──────────── GIAO DIỆN ────────────────────────────────────────────┐
│  kepiter-web  ·  Next.js 14 · React 18 · TypeScript · Tailwind    │
└───────────────────────────┬───────────────────────────────────────┘
                            │  REST + JWT
┌───────────────────────────▼─── NGHIỆP VỤ ─────────────────────────┐
│  kepiter-api  ·  Express 4 · Prisma · Zod · JWT  —  cổng 4000     │
└──────┬──────────────────────────────────┬─────────────────────────┘
       │ REST nội bộ                      │ MCP qua SSE
┌──────▼──────────────┐          ┌────────▼────────────┐    ┌──────────────┐
│  kepiter-brain      │          │  kepiter-mcp        │    │  Gemini API  │
│  cổng 4001          │          │  cổng 3001          │◀──▶│  Cloudinary  │
│  (cùng mã nguồn ────┼──────────┼──── với kepiter-mcp)│    │ (dịch vụ ngoài)│
└──────────┬──────────┘          └──────────┬──────────┘    └──────────────┘
           │                                │
┌──────────▼────────────────────────────────▼─── DỮ LIỆU ───────────┐
│  Supabase — PostgreSQL  ·  Prisma ORM  ·  7 bảng, 5 enum          │
│  Kết nối qua connection pooler, bật SSL, tối đa 10 kết nối/tiến trình │
└───────────────────────────────────────────────────────────────────┘
```

---

## 4. Luồng hoạt động

### 4.1. Vòng đời một yêu cầu bất kỳ tới `kepiter-api`

Mọi endpoint đều đi qua đúng thứ tự năm chặng sau. Yêu cầu bị chặn ở chặng nào thì dừng ngay tại đó.

```
1. LỚP BẢO VỆ        helmet() đặt tiêu đề an toàn
                     cors() chỉ cho phép nguồn khai báo trong CORS_ORIGIN
                     rateLimit() 100 lượt / 15 phút mỗi địa chỉ
                     authLimiter  20 lượt / 15 phút cho nhóm /api/auth
                     express.json({ limit: "10mb" })
                            ↓
2. XÁC THỰC          authenticate() đọc tiêu đề Authorization: Bearer <token>
                     jwt.verify() → gắn req.user = { userId, email }
                     Thiếu / sai / hết hạn  →  401
                            ↓
3. KIỂM TRA DỮ LIỆU  validate(schema) chạy schema Zod trên req.body
                     Không đạt  →  400 kèm danh sách trường sai
                            ↓
4. CONTROLLER        Lấy req.user.userId, gọi service tương ứng
                            ↓
5. SERVICE           Áp quy tắc nghiệp vụ, mọi truy vấn ràng buộc theo userId
                     → Prisma → PostgreSQL
                            ↓
   PHẢN HỒI          sendSuccess / sendPaginated / sendError
                     Lỗi chưa bắt  →  errorHandler() dịch mã lỗi Prisma và Multer
```

### 4.2. Luồng nhập giao dịch bằng ảnh hoá đơn

```
kepiter-web
   │  POST /api/invoices/upload   (multipart, tối đa 10 MB)
   ▼
kepiter-api  ─ upload.single("image")   kiểm định dạng JPEG/PNG/WebP/HEIC
   │         ─ InvoiceService.uploadImage()
   │             └─ uploadBuffer()  → Cloudinary
   │             └─ tạo bản ghi invoices, status = PENDING
   │
   │  AIService.parseImage()  →  POST /api/parse-image
   ▼
kepiter-brain
   │  processOCR(imageUrl)          Tesseract.js, gói ngôn ngữ "eng+vie"
   │      └─ thất bại → ghi cảnh báo, KHÔNG dừng luồng
   │  analyzeWithVision(url, ocrText)   Gemini Vision, ảnh tải về và mã hoá base64
   ▼
kepiter-api
   │  Thành công → InvoiceService.updateParsedData(status = PARSED)
   │               trả về mô tả, số tiền, danh mục, ngày đề xuất
   │  Thất bại   → status = FAILED, lưu lý do, trả 422
   ▼
kepiter-web
      Hiển thị kết quả để người dùng soát và sửa
      Người dùng bấm lưu  →  POST /api/transactions  (source = AI_IMAGE)
```

Điểm đáng chú ý: bước OCR **được phép thất bại**. Gemini Vision mới là kênh phân tích chính, OCR chỉ đưa thêm văn
bản làm gợi ý. Toàn bộ luồng chạy **đồng bộ** — người dùng chờ tới khi có kết quả.

### 4.3. Luồng hội thoại với trợ lý (điều phối qua MCP)

```
kepiter-web ──POST /api/ai/chat──▶ kepiter-api
                                      │
                                      │ 1. Nạp lịch sử hội thoại (tối đa 10 lượt gần nhất)
                                      │ 2. Gọi Gemini kèm 3 khai báo hàm:
                                      │      get_user_transactions
                                      │      create_transaction
                                      │      get_categories
                                      ▼
                                   Gemini
                                      │ 3. Tự tính khoảng thời gian được nhắc tới
                                      │    ("ba tháng gần nhất" → ngày cụ thể)
                                      │ 4. Trả về yêu cầu gọi công cụ
                                      ▼
                                 kepiter-api
                                      │ 5. Mở MCP client tới /sse
                                      │    CHÈN userId của phiên vào tham số
                                      │    (mô hình không tự chọn được userId)
                                      ▼
                                 kepiter-mcp ──▶ PostgreSQL
                                      │ 6. Trả kết quả công cụ
                                      ▼
                                   Gemini  ──▶ lặp lại từ bước 3 nếu còn đòi công cụ
                                      ▼
                                 kepiter-api
                                      │ 7. Lưu cặp tin nhắn USER / ASSISTANT
                                      ▼
                                 kepiter-web
```

Cơ chế chịu lỗi: nếu lời gọi MCP thất bại, hệ thống **đóng client, tạo kết nối mới và thử lại đúng một lần**. Thời
gian chờ mỗi lời gọi là 30 giây. Vòng lặp gọi công cụ **không giới hạn số vòng**.

### 4.4. Luồng dự báo chi phí

```
kepiter-web ──POST /api/ai/predictions/generate──▶ kepiter-api
                                                      │ lấy tối đa 100 giao dịch gần nhất
                                                      ▼
                                                kepiter-brain  POST /api/predict
                                                      │ generatePredictions()
                                                      │ tính danh sách kỳ tương lai
                                                      │ Gemini sinh dự báo theo danh mục
                                                      ▼
                                                kepiter-api ──▶ trả thẳng về giao diện
                                                             ⚠ KHÔNG ghi vào bảng predictions
```

⚠ Vì không ghi, endpoint `GET /api/ai/predictions` — vốn đọc từ bảng `predictions` — **luôn trả về rỗng**. Xem
mục 10.

### 4.5. Trình tự khởi động

| Bước | Lệnh | Kết quả |
|---|---|---|
| 1 | `docker compose up -d` | PostgreSQL 16 chạy ở cổng 5432 (chỉ cần khi phát triển cục bộ) |
| 2 | `cd kepiter-api && npx prisma db push` | Tạo lược đồ trong cơ sở dữ liệu |
| 3 | `npm run seed` | Nạp 18 danh mục toàn cục và bộ giao dịch mẫu |
| 4 | `npm run dev` (kepiter-api) | Cổng 4000 |
| 5 | `npm run dev` (kepiter-brain) | Cổng 4001 — **phục vụ cả REST lẫn MCP** |
| 6 | `npm run dev` (kepiter-web) | Cổng 3000 |

---

## 5. Mô tả hàm — kepiter-api

### 5.1. `src/index.ts` — điểm khởi động

Không xuất hàm nào. Thực hiện tuần tự: nạp biến môi trường → `helmet()` → `cors()` → hai bộ giới hạn tần suất →
phân tích thân yêu cầu giới hạn 10 MB → đăng ký 6 nhóm route → xử lý 404 → `errorHandler` → `app.listen(PORT)`.

### 5.2. `src/middleware/`

| Hàm | Tệp | Chức năng |
|---|---|---|
| `authenticate(req, res, next)` | `auth.ts` | Đọc tiêu đề `Authorization: Bearer`, xác minh JWT bằng `JWT_SECRET`, gắn `req.user = { userId, email }`. Phân biệt ba lỗi: thiếu token, token hết hạn, token sai — đều trả 401 |
| `validate(schema)` | `validate.ts` | Trả về middleware chạy `schema.parse(req.body)`. Đạt thì **ghi đè `req.body` bằng dữ liệu đã chuẩn hoá**; không đạt thì gom mọi lỗi Zod thành một chuỗi `"trường: thông báo"` và trả 400 |
| `upload` | `upload.ts` | Multer dùng `memoryStorage`. Chỉ nhận `image/jpeg`, `image/png`, `image/webp`, `image/heic`. Giới hạn 10 MB, mỗi lần một tệp |
| `errorHandler(err, req, res, next)` | `error.ts` | Bắt lỗi chưa xử lý. Dịch mã Prisma: `P2002` → 409 trùng dữ liệu, `P2025` → 404 không tìm thấy, `P2003` → 400 tham chiếu sai. Dịch lỗi Multer: `LIMIT_FILE_SIZE` → 400. Ở môi trường production giấu chi tiết lỗi, chỉ trả "Internal server error" |

### 5.3. `src/utils/`

| Hàm | Tệp | Chức năng |
|---|---|---|
| `sendSuccess(res, data, message?, statusCode=200)` | `response.ts` | Trả `{ success: true, data, message }` |
| `sendPaginated(res, data, { page, limit, total })` | `response.ts` | Như trên và thêm khối phân trang, **tự tính `totalPages`** bằng `Math.ceil(total / limit)` |
| `sendError(res, message, statusCode=400, error?)` | `response.ts` | Trả `{ success: false, message, error }` |
| `getPrisma()` | `prisma.ts` | Tạo `PrismaClient` một lần. **Tự phân tích `DATABASE_URL` bằng đối tượng `URL`** thay vì truyền thẳng cho Prisma, vì tên người dùng của connection pooler Supabase có chứa dấu chấm. Tạo `pg.Pool` tối đa 10 kết nối, bật SSL với `rejectUnauthorized: false`, bọc bằng `PrismaPg`. Ngoài production thì giữ đối tượng trên `globalThis` để không tạo lại khi nạp nóng |
| `uploadBuffer(buffer)` | `cloudinary.ts` | Đẩy dữ liệu ảnh trong bộ nhớ lên Cloudinary, trả về `secure_url` và `public_id` |
| `uploadImage(...)` | `cloudinary.ts` | Bản tải lên theo đường dẫn tệp |
| `deleteImage(publicId)` | `cloudinary.ts` | Xoá ảnh khỏi Cloudinary theo mã định danh |

### 5.4. `src/validators/index.ts`

Định nghĩa khuôn Zod và kiểu TypeScript suy ra từ khuôn đó.

| Khuôn | Ràng buộc chính |
|---|---|
| `registerSchema` | email đúng định dạng · mật khẩu ≥ 8 ký tự, có chữ hoa, chữ thường và chữ số · họ tên 2–100 ký tự |
| `loginSchema` | email đúng định dạng · mật khẩu không rỗng |
| `createTransactionSchema` | loại thu/chi · **số tiền phải dương** · mô tả ≤ 500 ký tự · ghi chú ≤ 1000 · ngày hợp lệ · nguồn tạo mặc định `MANUAL` |
| `updateTransactionSchema` | Bản `.partial()` của khuôn trên — mọi trường thành tuỳ chọn |
| `createCategorySchema` | tên ≤ 50 ký tự · màu đúng dạng `#` + 6 ký tự thập lục phân · loại mặc định `BOTH` |
| `parseTextSchema` | văn bản 1–10.000 ký tự |
| `chatSchema` | tin nhắn 1–5.000 ký tự · mã hội thoại tuỳ chọn |
| `predictionSchema` | số kỳ nguyên từ 1 đến 12, mặc định 3 |
| `budgetSchema` | **đã định nghĩa nhưng không route nào dùng** — xem mục 10 |

### 5.5. `src/services/auth.service.ts`

| Hàm | Chức năng |
|---|---|
| `register(input)` | Kiểm tra email đã tồn tại chưa → băm mật khẩu bằng bcrypt → tạo bản ghi người dùng → **gọi `seedDefaultCategories(user.id)`** → sinh token → trả về `{ user, token }` |
| `login(input)` | Tìm người dùng theo email → `bcrypt.compare()` → sinh token. Sai email hay sai mật khẩu đều trả cùng một thông báo, không tiết lộ email có tồn tại hay không |
| `getProfile(userId)` | Lấy hồ sơ, **không trả trường mật khẩu** |
| `updateProfile(userId, data)` | Cập nhật họ tên, ảnh đại diện, đơn vị tiền tệ |
| `generateToken(payload)` | Ký JWT bằng `JWT_SECRET`, hạn mặc định `7d` |
| `seedDefaultCategories(userId)` | ⚠ **Tạo 18 bản sao danh mục mặc định thuộc sở hữu của chính người dùng vừa đăng ký** (`userId` có giá trị, `isDefault = true`). Xem mục 10 |

### 5.6. `src/services/transaction.service.ts`

| Hàm | Chức năng |
|---|---|
| `create(userId, input)` | Kiểm tra danh mục thuộc về người dùng hoặc là danh mục hệ thống trước khi tạo giao dịch |
| `findAll(userId, filters)` | Dựng mệnh đề truy vấn động từ các bộ lọc: loại, danh mục, nguồn tạo, khoảng ngày, khoảng số tiền, từ khoá tìm trong mô tả **và** ghi chú. Sắp theo ngày giảm dần, phân trang bằng `skip`/`take`, trả kèm tổng số bản ghi |
| `findById(userId, id)` | Truy vấn theo **cặp** `{ id, userId }` — không tìm thấy nghĩa là không tồn tại hoặc không thuộc về người dùng, cả hai đều trả 404 |
| `update(userId, id, input)` | Kiểm tra quyền sở hữu, kiểm tra lại danh mục nếu có đổi, rồi cập nhật |
| `delete(userId, id)` | Kiểm tra quyền sở hữu rồi xoá |

### 5.7. `src/services/category.service.ts`

| Hàm | Chức năng |
|---|---|
| `findAll(userId)` | Truy vấn `OR: [{ userId }, { userId: null, isDefault: true }]` rồi **khử trùng lặp theo khoá `tên + loại`**, ưu tiên bản của người dùng. Kèm số giao dịch đang dùng mỗi danh mục |
| `create(userId, input)` | Chặn trùng tên trong phạm vi một tài khoản |
| `update(userId, id, input)` | Chỉ sửa được bản ghi có `userId` khớp. Danh mục toàn cục (`userId = null`) không sửa được |
| `delete(userId, id)` | **Đếm số giao dịch đang dùng danh mục; nếu lớn hơn 0 thì từ chối xoá** kèm thông báo số lượng cụ thể |
| `findByName(userId, name)` | Tìm theo tên không phân biệt hoa thường, lọc trong bộ nhớ. Phục vụ việc ánh xạ tên danh mục do AI sinh ra sang danh mục thật |

### 5.8. `src/services/invoice.service.ts`

| Hàm | Chức năng |
|---|---|
| `uploadImage(userId, file)` | Đẩy ảnh lên Cloudinary, tạo bản ghi hoá đơn trạng thái `PENDING`, lưu cả `imageUrl` lẫn `cloudinaryId` |
| `createFromText(userId, rawText)` | Tạo bản ghi hoá đơn từ văn bản thuần, không có ảnh |
| `updateParsedData(invoiceId, data)` | Ghi kết quả bóc tách, đổi trạng thái sang `PARSED` hoặc `FAILED`, gắn mã giao dịch nếu có |
| `findAll(userId, options)` | Danh sách hoá đơn, phân trang, lọc theo trạng thái, kèm giao dịch liên kết |
| `findById(userId, id)` | Chi tiết một hoá đơn của chính người dùng |
| `delete(userId, id)` | **Xoá ảnh trên Cloudinary trước, rồi mới xoá bản ghi.** Lỗi khi xoá ảnh chỉ ghi log, không chặn việc xoá bản ghi |

### 5.9. `src/services/stats.service.ts`

| Hàm | Chức năng |
|---|---|
| `getOverview(userId, query)` | Hai lệnh `aggregate` song song tính tổng thu và tổng chi, suy ra số dư |
| `getCategoryBreakdown(userId, query)` | `groupBy` theo danh mục trên các khoản chi, kèm tên, biểu tượng và màu để vẽ biểu đồ |
| `getIncomeBreakdown(userId, query)` | Như trên nhưng cho khoản thu |
| `getTrend(userId, query)` | Dựng chuỗi thời gian thu chi |
| `getRecentSummary(userId, days=30)` | Tóm tắt hoạt động trong N ngày gần nhất |
| `getMonthlyComparison(userId)` | So sánh tháng hiện tại với tháng liền trước |

### 5.10. `src/services/ai.service.ts` — trái tim của luồng chat

| Hàm | Chức năng |
|---|---|
| `getMcpClient()` | Tạo và **giữ lại một MCP client dùng chung**. Địa chỉ suy ra theo thứ tự ưu tiên: `BRAIN_MCP_URL` (bỏ qua nếu còn chứa `${` chưa thay) → `BRAIN_MCP_HOST` → `BRAIN_SERVICE_URL` + `/sse`. Tự thêm hậu tố `/sse` nếu thiếu |
| `chat(userId, message, conversationId?, history?)` | Điều phối toàn bộ hội thoại: dựng câu lệnh hệ thống kèm ngày hôm nay → khai báo **3 hàm** cho Gemini → nạp lịch sử → vòng lặp `while (call)` gọi công cụ qua MCP, **luôn tự chèn `userId`** vào tham số và ép kiểu số cho trường số tiền → khi lỗi thì đóng client, kết nối lại, thử lại một lần → lưu cặp tin nhắn vào `chat_messages` |
| `getChatHistoryForGemini(userId, conversationId?)` | Lấy tối đa 10 tin nhắn gần nhất, đổi sang định dạng Gemini (`USER` → `user`, `ASSISTANT` → `model`) |
| `parseText(userId, text)` | Chuyển tiếp sang brain `POST /api/parse-text`. Brain không phản hồi thì trả `"Brain service offline"` thay vì ném lỗi |
| `parseImage(userId, imageUrl, invoiceId)` | Chuyển tiếp sang brain `POST /api/parse-image` |
| `generatePredictions(userId, categories?, months=3)` | Lấy tối đa 100 giao dịch của người dùng rồi gửi sang brain `POST /api/predict`. ⚠ **Không ghi kết quả vào cơ sở dữ liệu** |
| `getChatHistory(userId, conversationId?, limit=50)` | Đọc lịch sử hội thoại từ cơ sở dữ liệu |
| `getPredictions(userId)` | Đọc bảng `predictions`. ⚠ Luôn rỗng vì không có nơi nào ghi vào bảng này |

### 5.11. `src/controllers/`

Controller không chứa quy tắc nghiệp vụ. Nhiệm vụ: kiểm tra `req.user` tồn tại → gọi service → chọn hàm phản hồi.

| Tệp | Các hàm |
|---|---|
| `auth.controller.ts` | `register` (201, trùng email → 409) · `login` (sai → 401) · `getProfile` · `updateProfile` |
| `transaction.controller.ts` | `create` (201) · `findAll` (dùng `sendPaginated`) · `findById` (404) · `update` · `delete` |
| `category.controller.ts` | `findAll` · `create` (201) · `update` · `delete` |
| `invoice.controller.ts` | `uploadImage` (**gọi AI đồng bộ và chờ kết quả**; thất bại → cập nhật `FAILED` rồi trả 422) · `parseText` · `findAll` · `findById` · `delete` |
| `stats.controller.ts` | `getOverview` · `getCategoryBreakdown` · `getIncomeBreakdown` · `getTrend` · `getRecentSummary` · `getMonthlyComparison` |
| `ai.controller.ts` | `chat` (brain lỗi → 503) · `getChatHistory` · `generatePredictions` (503) · `getPredictions` |

### 5.12. `src/seed.ts`

Nạp **18 danh mục toàn cục** (`userId = null`, `isDefault = true`) và một bộ giao dịch mẫu trải trong 65 ngày —
gồm lương ba tháng, hoá đơn điện nước ba tháng, tiền xăng, tiền thuê nhà — đủ để các màn hình thống kê và tính năng
dự báo có dữ liệu chạy thử.

---

## 6. Mô tả hàm — kepiter-brain

### 6.1. `src/config.ts`

Khởi tạo `genAI` từ `GEMINI_API_KEY`; **ném lỗi ngay khi nạp mô-đun nếu thiếu khoá**. Xuất hằng `GEMINI_MODEL` và
`SYSTEM_PROMPT` — câu lệnh hệ thống định nghĩa vai trò trợ lý tài chính, quy định trả JSON, mặc định tiền tệ VND và
liệt kê 13 danh mục chi cùng 5 danh mục thu.

### 6.2. `src/index.ts`

| Hàm | Chức năng |
|---|---|
| `createMcpServer()` | Tạo máy chủ MCP tên `kepiter-brain-server`. Đăng ký hai trình xử lý: liệt kê công cụ và thực thi công cụ. Mọi lỗi trong lúc thực thi được bọc lại thành phản hồi có cờ `isError` thay vì ném ra ngoài |
| `GET /sse` | Mỗi kết nối tạo một `SSEServerTransport` mới, thêm vào tập `activeTransports`, gỡ ra khi đóng |
| `POST /message` | Duyệt các transport đang mở, tìm đúng phiên theo `sessionId` để chuyển tiếp thông điệp. Không có transport nào thì trả 503 |
| `POST /api/parse-text` | Gọi `parseText()` |
| `POST /api/parse-image` | Gọi `processOCR()` trong khối `try` riêng — **thất bại thì chỉ ghi cảnh báo** — rồi gọi `analyzeWithVision()` |
| `POST /api/chat` | Gọi `handleChat()`. ⚠ Không thành phần nào gọi tới endpoint này |
| `POST /api/predict` | Gọi `generatePredictions()` |

### 6.3. Năm công cụ MCP

| Công cụ | Tham số bắt buộc | Việc thực hiện | Được dùng trong chat? |
|---|---|---|---|
| `get_user_transactions` | `userId` | Truy vấn giao dịch, lọc theo khoảng ngày, **giới hạn cứng 50 bản ghi** để không làm tràn ngữ cảnh mô hình | ✔ |
| `create_transaction` | `userId, type, amount, description, categoryId, date` | Ghi giao dịch mới, **nguồn tạo gán cứng là `AI_TEXT`** | ✔ |
| `get_categories` | `userId` | Lấy danh mục riêng và danh mục hệ thống | ✔ |
| `parse_financial_text` | `text` | Gọi chính hàm `parseText()` của brain | ✘ **không được khai báo cho mô hình** |
| `analyze_invoice_image` | `imageUrl` | Gọi chính hàm `analyzeWithVision()` của brain | ✘ **không được khai báo cho mô hình** |

### 6.4. `src/tools/`

| Hàm | Tệp | Chức năng |
|---|---|---|
| `parseText(text)` | `text-parser.ts` | Dựng câu lệnh từ `SYSTEM_PROMPT` + văn bản người dùng, đặt `responseMimeType: "application/json"` để Gemini buộc trả JSON, rồi `JSON.parse` kết quả thành danh sách giao dịch |
| `processOCR(imageUrl)` | `ocr-processor.ts` | `Tesseract.recognize()` với gói ngôn ngữ `"eng+vie"`, ghi log tiến độ theo phần trăm. Không trích được chữ nào thì ném lỗi |
| `analyzeWithVision(imageUrl, ocrText?)` | `gemini-vision.ts` | Tải ảnh về, mã hoá base64, gửi kèm văn bản OCR cho Gemini. Phân tích JSON theo **ba lớp dự phòng**: parse thẳng → gỡ rào ```` ``` ```` rồi parse → dò khối `{...}` đầu tiên bằng biểu thức chính quy |
| `generatePredictions(historicalData, categories?, months=3)` | `predictor.ts` | Không có dữ liệu thì trả thông báo thay vì con số. Tự tính danh sách kỳ tương lai kèm nhãn hiển thị, rồi để Gemini sinh dự báo có mức tin cậy và diễn giải |
| `handleChat(message, context?)` | `chat-handler.ts` | Nhét tối đa 20 giao dịch gần nhất vào câu lệnh làm ngữ cảnh, yêu cầu Gemini trả JSON gồm câu trả lời và gợi ý hành động tiếp theo. ⚠ **Mã chết** |

**Khác biệt cốt lõi giữa `handleChat` và `AIService.chat`:** `handleChat` nhồi sẵn dữ liệu vào câu lệnh và mô hình
chỉ đọc thụ động. `AIService.chat` cho mô hình **công cụ để tự đi lấy dữ liệu nó cần**. Cách thứ hai mạnh hơn hẳn,
và đó là lý do cách thứ nhất bị bỏ lại.

---

## 7. Mô tả hàm — kepiter-web

### 7.1. `src/middleware.ts`

Hàm `middleware(request)` chạy trước mọi điều hướng. Đọc cookie `token`:

- Vào trang cần đăng nhập (`/dashboard`, `/history`, `/stats`, `/profile`, `/chat`, `/transactions`) mà không có
  token → chuyển về `/auth/login`
- Đã có token mà vào `/auth/login` hoặc `/auth/register` → chuyển về `/dashboard`

⚠ Trang đăng ký thực tế nằm ở `/signup`, không phải `/auth/register` — xem mục 10.

### 7.2. `src/lib/api.ts`

Gom mọi lời gọi API thành sáu nhóm, mỗi nhóm là một đối tượng:

| Nhóm | Các hàm |
|---|---|
| `authAPI` | `login` · `register` · `logout` · `getProfile` · `updateProfile` · `verifyToken` |
| `transactionsAPI` | `getAll` · `getById` · `create` · `update` · `delete` · `parseText` |
| `categoriesAPI` | `getAll` · `create` · `update` · `delete` |
| `aiAPI` | `chat` · `getChatHistory` · `getPredictions` · `generatePredictions` |
| `invoicesAPI` | `getAll` · `getById` · `upload` · `parseImage` |
| `statsAPI` | `getOverview` · `getSpendingByCategory` · `getSpendingTrend` |

### 7.3. Các trang

| Đường dẫn | Tệp | Nội dung |
|---|---|---|
| `/` | `app/page.tsx` | Trang chủ, điều hướng vào ứng dụng |
| `/auth/login` | `app/auth/login/page.tsx` | Đăng nhập |
| `/signup` | `app/signup/page.tsx` | Đăng ký |
| `/dashboard` | `app/dashboard/page.tsx` | Số liệu tổng quan và biểu đồ chính |
| `/transactions/new` | `app/transactions/new/page.tsx` | Thêm giao dịch: nhập tay, nhập bằng văn bản, tải ảnh hoá đơn |
| `/transactions/edit/[id]` | `app/transactions/edit/[id]/page.tsx` | Sửa giao dịch |
| `/history` | `app/history/page.tsx` | Lịch sử, tìm kiếm và lọc |
| `/stats` | `app/stats/page.tsx` | Thống kê chi tiết |
| `/chat` | `app/chat/page.tsx` | Trợ lý hỏi đáp |
| `/profile` | `app/profile/page.tsx` | Hồ sơ cá nhân |

---

## 8. Mô hình dữ liệu

Bảy bảng, khoá chính đều là chuỗi sinh theo thuật toán `cuid`. Mọi bảng dữ liệu người dùng xoá theo tầng khi tài
khoản bị xoá.

```
users ──1:N──▶ categories ──1:N──▶ transactions ──1:1──▶ invoices
  │                                     ▲
  ├──1:N──▶ transactions ───────────────┘
  ├──1:N──▶ invoices
  ├──1:N──▶ predictions
  ├──1:N──▶ chat_messages
  └──1:N──▶ budgets            (bảng đã có, chức năng chưa triển khai)
```

**Năm enum:** `TransactionType` (thu / chi) · `TransactionSource` (nhập tay / từ văn bản / từ ảnh / từ OCR) ·
`InvoiceStatus` (chờ xử lý / đang xử lý / đã bóc tách / thất bại) · `ChatRole` (người dùng / trợ lý / hệ thống) ·
`CategoryType` (thu / chi / cả hai).

**Chỉ mục quan trọng:** `(userId, date)` cho truy vấn lịch sử theo thời gian · `(userId, type)` cho lọc thu chi ·
`(userId, categoryId)` cho lọc theo danh mục · `(userId, conversationId)` cho truy xuất hội thoại.

**Trường `source` trên bảng `transactions`** cho phép thống kê tỷ lệ giao dịch do AI tạo so với nhập tay — chính là
chỉ số đo mức độ thành công của nguyên tắc "AI là cổng nhập liệu".

---

## 9. Cấu hình và biến môi trường

Tài liệu này chỉ nêu **tên biến**, không nêu giá trị.

| Dịch vụ | Biến | Mục đích |
|---|---|---|
| kepiter-api | `PORT`, `NODE_ENV` | Cổng và chế độ chạy |
| kepiter-api | `DATABASE_URL` | Chuỗi kết nối PostgreSQL (Supabase pooler) |
| kepiter-api | `JWT_SECRET`, `JWT_EXPIRES_IN` | Khoá ký và thời hạn token |
| kepiter-api | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Lưu trữ ảnh |
| kepiter-api | `GEMINI_API_KEY`, `GEMINI_MODEL` | Truy cập mô hình |
| kepiter-api | `BRAIN_SERVICE_URL`, `BRAIN_MCP_URL`, `BRAIN_MCP_HOST` | Địa chỉ dịch vụ AI và máy chủ MCP |
| kepiter-api | `CORS_ORIGIN` | Nguồn được phép gọi API |
| kepiter-brain | `PORT`, `NODE_ENV`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_URL`, `API_SERVICE_URL` | Cấu hình dịch vụ AI |
| kepiter-web | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_BRAIN_URL` | Địa chỉ hai dịch vụ phía sau |

**Triển khai** theo `render.yaml`: 4 web service chạy Node 20 — `kepiter-api` (4000), `kepiter-brain` (4001),
`kepiter-mcp` (3001, cùng `rootDir` với brain), `kepiter-web`. `JWT_SECRET` do Render sinh tự động; `GEMINI_API_KEY`
và `DATABASE_URL` đặt thủ công.

---

## 10. Điểm tồn đọng phát hiện khi đọc code

| Mã | Nội dung | Mức độ |
|---|---|---|
| **OI-01** | **Dự báo không được lưu.** `AIService.generatePredictions()` trả kết quả thẳng về giao diện, không ghi vào bảng `predictions`; trong khi `getPredictions()` lại đọc từ bảng đó → `GET /api/ai/predictions` luôn rỗng | Cao |
| **OI-02** | **Chức năng ngân sách nửa vời.** Bảng `budgets` và `budgetSchema` đã có, nhưng không route, controller hay service nào dùng | Trung bình |
| **OI-03** | **Tên mô hình mặc định lệch nhau.** `index.ts` dùng `"gemini-2.5-flash"`, `config.ts` dùng `"gemini-3.1-flash-lite-preview"` | Trung bình |
| **OI-04** | **Middleware chặn sai đường dẫn.** Bảo vệ `/auth/register` trong khi trang đăng ký thật là `/signup` → người đã đăng nhập vẫn vào được trang đăng ký | Thấp |
| **OI-05** | **Hai tệp `schema.prisma` cho một cơ sở dữ liệu.** `kepiter-api` và `kepiter-brain` mỗi bên một bản, dễ lệch lược đồ | Trung bình |
| **OI-06** | **Tệp `.env` nằm trong cả ba thư mục dịch vụ,** chứa chuỗi kết nối Supabase và khoá Gemini. Cần kiểm tra chưa từng bị commit; nếu đã lộ phải đổi mật khẩu cơ sở dữ liệu và cấp lại khoá | Cao |
| **OI-07** | **`README.md` in sẵn tài khoản và mật khẩu demo** | Trung bình |
| **OI-08** | **Vòng lặp gọi công cụ không giới hạn số vòng** trong `AIService.chat()` | Thấp |
| **OI-09** | **Bóc tách ảnh chạy đồng bộ** — ảnh lớn có thể vượt thời gian chờ của trình duyệt | Trung bình |
| **OI-10** | **Chưa có kiểm thử tự động cho `kepiter-web`** | Thấp |
| **OI-11** | **`ssl.rejectUnauthorized = false`** — bỏ qua xác minh chứng chỉ máy chủ cơ sở dữ liệu | Trung bình |
| **OI-12** | **Row Level Security của Supabase không bật.** Toàn bộ việc cô lập dữ liệu dựa vào ràng buộc `userId` viết trong mã; chỉ cần một truy vấn quên điều kiện là dữ liệu lẫn giữa các tài khoản | Trung bình |
| **OI-13** | **Ba đoạn mã chết:** endpoint `POST /api/chat` cùng hàm `handleChat()` ở brain không ai gọi; hai công cụ MCP `parse_financial_text` và `analyze_invoice_image` không được khai báo cho mô hình nên không bao giờ được gọi | Thấp |
| **OI-14** | **Danh mục mặc định bị nhân bản.** `seed.ts` tạo 18 danh mục toàn cục (`userId = null`), đồng thời `register()` lại tạo thêm 18 bản sao riêng cho mỗi người dùng mới. Hệ quả: `findAll()` phải khử trùng lặp trong bộ nhớ để giấu việc này; và vì bản sao thuộc sở hữu người dùng nên **người dùng sửa và xoá được cả danh mục "mặc định"** — trái với ý định thiết kế | Trung bình |
| **OI-15** | **Chú thích lạc hậu.** `category.service.ts` còn ghi chú về hạn chế của SQLite, trong khi hệ thống đã chuyển sang PostgreSQL | Thấp |

---

## Phụ lục — Tra cứu nhanh các con số

| Hạng mục | Giá trị |
|---|---|
| Giới hạn tần suất chung | 100 lượt / 15 phút / địa chỉ |
| Giới hạn tần suất nhóm xác thực | 20 lượt / 15 phút / địa chỉ |
| Kích thước thân yêu cầu tối đa | 10 MB |
| Dung lượng ảnh hoá đơn tối đa | 10 MB, mỗi lần một tệp |
| Định dạng ảnh chấp nhận | JPEG, PNG, WebP, HEIC |
| Thời hạn token | 7 ngày |
| Độ dài mật khẩu tối thiểu | 8 ký tự, có chữ hoa, chữ thường, chữ số |
| Mô tả giao dịch tối đa | 500 ký tự |
| Ghi chú giao dịch tối đa | 1.000 ký tự |
| Văn bản bóc tách tối đa | 10.000 ký tự |
| Tin nhắn chat tối đa | 5.000 ký tự |
| Ngữ cảnh hội thoại nạp lại | 10 lượt gần nhất |
| Giới hạn truy vấn của công cụ MCP | 50 bản ghi |
| Dữ liệu đầu vào cho dự báo | 100 giao dịch gần nhất |
| Số kỳ dự báo | 1 đến 12, mặc định 3 |
| Thời gian chờ mỗi lời gọi MCP | 30 giây |
| Số kết nối tối đa trong pool | 10 mỗi tiến trình |
| Gói ngôn ngữ OCR | `eng+vie` |
| Số danh mục mặc định | 18 (13 chi, 5 thu) |
