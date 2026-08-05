# Kepiter Web Frontend

Modern financial management application built with Next.js 14, TypeScript, and Tailwind CSS.

## 🚀 Features

- **Dashboard** - Financial overview with charts and stats
- **AI Chat** - Intelligent financial assistant powered by Gemini
- **Transaction Management** - Track income and expenses
- **Statistics** - Detailed spending analytics
- **Profile** - User settings and preferences
- **Responsive Design** - Mobile-first approach

## 🛠️ Tech Stack

- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS + shadcn/ui
- **Icons**: Lucide React
- **Charts**: Recharts
- **State Management**: Zustand
- **API Client**: Axios
- **Form Handling**: React Hook Form + Zod

## 📦 Installation

1. Clone the repository
```bash
git clone <repository-url>
cd kepiter-web
```

2. Install dependencies
```bash
npm install
# or
yarn install
```

3. Setup environment variables
```bash
cp .env.example .env.local
```

4. Start development server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## 🔧 Environment Variables

Create a `.env.local` file with the following variables:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_BRAIN_URL=http://localhost:4001
```

## 📱 Pages & Routes

- `/` - Landing page
- `/dashboard` - Main dashboard
- `/auth/login` - Authentication
- `/chat` - AI assistant
- `/history` - Transaction history
- `/stats` - Statistics & analytics
- `/invoices` - Invoice management
- `/profile` - User settings

## 🎨 Design System

The application uses a modern design system with:

- **Color Palette**: Blue primary with semantic colors
- **Typography**: Clean, readable fonts
- **Components**: Consistent shadcn/ui components
- **Dark Mode**: Support for light/dark themes

## 🚀 Deployment

### Vercel (Recommended)

1. Push to GitHub repository
2. Connect repository to Vercel
3. Set environment variables in Vercel dashboard
4. Deploy automatically

### Render

1. Push to GitHub repository
2. Create new Web Service on Render
3. Connect GitHub repository
4. Set build command: `npm run build`
5. Set start command: `npm start`
6. Add environment variables

### Docker

```bash
# Build image
docker build -t kepiter-web .

# Run container
docker run -p 3000:3000 kepiter-web
```

## 🔗 API Integration

The frontend connects to:

- **Kepiter API** (port 4000) - REST API for data
- **Kepiter Brain** (port 4001) - AI chat service

## 📊 Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## 🤝 Contributing

1. Fork the repository
2. Create feature branch
3. Make your changes
4. Add tests if applicable
5. Submit pull request

## 📝 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions, please contact the development team.
