'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { GlassCard } from '@/components/GlassCard'
import { 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  Zap, 
  Upload, 
  ChevronDown,
  Home,
  Sparkles,
  History,
  User,
  Plus
} from 'lucide-react'
import { 
  LineChart, 
  Line, 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from 'recharts'
import { statsAPI, transactionsAPI } from '@/lib/api'

// Metadata simulation
const navItems = [
  { path: '/dashboard', icon: Home, label: 'Trang chủ' },
  { path: '/chat', icon: Sparkles, label: 'AI' },
  { path: '/history', icon: History, label: 'Lịch sử' },
  { path: '/stats', icon: TrendingUp, label: 'Thống kê' },
  { path: '/profile', icon: User, label: 'Cá nhân' },
]

export default function DashboardPage() {
  const [stats, setStats] = useState<any>(null)
  const [transactions, setTransactions] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      const [statsRes, transRes] = await Promise.all([
        statsAPI.getOverview('current_month'),
        transactionsAPI.getAll({ limit: 10 })
      ])

      if (statsRes.success) setStats(statsRes.data)
      if (transRes.success) setTransactions(transRes.data)
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      notation: 'compact'
    }).format(Math.abs(amount))
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Zap className="h-12 w-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Khởi tạo bảng điều khiển...</p>
        </div>
      </div>
    )
  }

  // Real stats or fallback to mocks if API is empty
  const displayStats = stats || {
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    monthOverMonth: 0
  }

  return (
    <div className="min-h-screen flex flex-col pb-20">
      <main className="flex-1 p-4 space-y-6 max-w-screen-xl mx-auto w-full">
        {/* Header */}
        <div className="pt-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Chào mừng trở lại</h1>
            <p className="text-muted-foreground">Tháng {new Date().getMonth() + 1}, {new Date().getFullYear()}</p>
          </div>
          <button
            onClick={() => router.push('/transactions/new')}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground transition-colors flex items-center gap-2 shadow-lg shadow-primary/20"
          >
            <Plus className="w-4 h-4" />
            Giao dịch mới
          </button>
        </div>

        {/* Balance Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <GlassCard className="p-6" hover>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Số dư</p>
                <p className="text-2xl font-bold mt-1">{formatCurrency(displayStats.balance)}</p>
                <div className="flex items-center gap-1 mt-2 text-income">
                  <TrendingUp className="w-4 h-4" />
                  <span className="text-sm">+{displayStats.monthOverMonth}% vs trước</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-primary/10 text-primary">
                <Zap className="w-6 h-6" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6" hover>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Thu nhập</p>
                <p className="text-2xl font-bold mt-1 text-income">{formatCurrency(displayStats.totalIncome)}</p>
                <div className="flex items-center gap-1 mt-2 text-income text-xs">
                  Theo dõi thu nhập tự động
                </div>
              </div>
              <div className="p-3 rounded-lg bg-income/10 text-income">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6" hover>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Chi tiêu</p>
                <p className="text-2xl font-bold mt-1 text-expense">{formatCurrency(displayStats.totalExpense)}</p>
                <div className="flex items-center gap-1 mt-2 text-expense text-xs">
                  Tăng nhẹ so với dự kiến
                </div>
              </div>
              <div className="p-3 rounded-lg bg-expense/10 text-expense">
                <TrendingDown className="w-6 h-6" />
              </div>
            </div>
          </GlassCard>
        </div>

        {/* AI Insight Card */}
        <GlassCard className="p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Sparkles className="w-24 h-24 text-primary" />
          </div>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-lg bg-primary/10 flex-shrink-0">
              <AlertCircle className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold">Cảnh báo AI</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
                Chi tiêu ăn uống tháng này tăng 15% so với tháng trước. AI đề xuất: Hãy thử nấu ăn tại nhà nhiều hơn để tiết kiệm khoảng 1.2 triệu đồng/tháng.
              </p>
            </div>
          </div>
        </GlassCard>

        {/* Recent Transactions List */}
        <GlassCard className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-semibold">Giao dịch gần đây</h3>
            <Link href="/history" className="text-xs text-primary hover:underline">Xem tất cả</Link>
          </div>
          <div className="space-y-4">
            {transactions && transactions.length > 0 ? (
              transactions.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-muted/30 transition-colors group">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${t.type === 'INCOME' ? 'bg-income/10 text-income' : 'bg-expense/10 text-expense'}`}>
                      {t.type === 'INCOME' ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{t.description}</p>
                      <p className="text-[10px] text-muted-foreground uppercase">{t.category?.name || 'Khác'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${t.type === 'INCOME' ? 'text-income' : 'text-expense'}`}>
                      {t.type === 'INCOME' ? '+' : '-'}{formatCurrency(t.amount)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{new Date(t.date).toLocaleDateString('vi-VN')}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground text-sm">Chưa có giao dịch nào được ghi lại</p>
                <button className="mt-4 px-6 py-2 rounded-xl bg-primary text-white text-xs font-bold uppercase transition-all hover:scale-105 active:scale-95" onClick={() => router.push('/chat')}>Sử dụng AI để thêm</button>
              </div>
            )}
          </div>
        </GlassCard>
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50">
        <div className="backdrop-blur-xl bg-glass-bg border-t border-glass-border">
          <div className="flex items-center justify-around px-4 py-3 max-w-screen-lg mx-auto">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = item.path === '/dashboard'
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors ${
                    isActive
                      ? 'text-primary'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="w-6 h-6" />
                  <span className="text-xs">{item.label}</span>
                </Link>
              )
            })}
          </div>
        </div>
      </nav>
    </div>
  )
}
