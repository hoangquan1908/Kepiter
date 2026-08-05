# Kepiter - AI-Powered Financial Management

> Smart financial management platform with AI-powered invoice parsing, spending analysis, and cost prediction.

## Architecture

```
kepiter-web/     → Next.js Frontend (React + TailwindCSS)
kepiter-api/     → Express Backend (REST API + Prisma ORM)
kepiter-brain/   → AI Service (Gemini + Tesseract.js OCR)
kepiter-shared/  → Shared TypeScript types
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js, React, TypeScript, TailwindCSS |
| Backend | Node.js, Express, TypeScript, Prisma |
| AI Engine | Google Gemini API, Tesseract.js |
| Database | PostgreSQL |
| Image Storage | Cloudinary |

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 16+ (or Docker)
- Gemini API Key
- Cloudinary Account

### 1. Start Database

```bash
docker compose up -d
```

### 2. Setup API Server

```bash
cd kepiter-api
npm install
cp .env.example .env    # Edit with your credentials
npx prisma generate
npx prisma db push
npm run seed            # Seed demo data
npm run dev             # Starts on port 4000
```

### 3. Setup Brain Service

```bash
cd kepiter-brain
npm install
cp .env.example .env    # Add your GEMINI_API_KEY
npm run dev             # Starts on port 4001
```

### 4. Demo Login

```
Email: demo@kepiter.com
Password: Demo@1234
```

## API Endpoints

### Auth
- `POST /api/auth/register` - Register
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get profile
- `PUT /api/auth/me` - Update profile

### Transactions
- `GET /api/transactions` - List (with filters, search, pagination)
- `POST /api/transactions` - Create
- `GET /api/transactions/:id` - Get by ID
- `PUT /api/transactions/:id` - Update
- `DELETE /api/transactions/:id` - Delete

### Categories
- `GET /api/categories` - List all
- `POST /api/categories` - Create custom
- `PUT /api/categories/:id` - Update
- `DELETE /api/categories/:id` - Delete

### Statistics
- `GET /api/stats/overview` - Financial overview
- `GET /api/stats/category-breakdown` - Expense by category
- `GET /api/stats/income-breakdown` - Income by category
- `GET /api/stats/trend` - Time-series trends
- `GET /api/stats/recent` - Recent activity
- `GET /api/stats/monthly-comparison` - Month vs month

### Invoices
- `POST /api/invoices/upload` - Upload invoice image
- `POST /api/invoices/parse-text` - Parse text invoice
- `GET /api/invoices` - List invoices
- `GET /api/invoices/:id` - Get invoice
- `DELETE /api/invoices/:id` - Delete invoice

### AI
- `POST /api/ai/chat` - Chat with AI
- `GET /api/ai/chat/history` - Chat history
- `POST /api/ai/predictions/generate` - Generate predictions
- `GET /api/ai/predictions` - Get predictions

## License

MIT
