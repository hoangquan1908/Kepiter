'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { GlassCard } from '@/components/GlassCard'
import { 
  ArrowLeft, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Calendar,
  PieChart,
  BarChart3,
  Download,
  Filter,
  Home,
  Sparkles,
  History,
  User
} from 'lucide-react'
import { statsAPI } from '@/lib/api'
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend,
  Cell
} from 'recharts'

interface StatsOverview {
  totalIncome: number
  totalExpense: number
  balance: number
  transactionCount: number
  monthOverMonth: number
}

interface CategorySpending {
  category: string
  amount: number
  percentage: number
  transactionCount: number
}

interface SpendingTrend {
  date: string
  income: number
  expense: number
  net: number
}

const navItems = [
  { path: '/dashboard', icon: Home, label: 'Trang chủ' },
  { path: '/chat', icon: Sparkles, label: 'AI' },
  { path: '/history', icon: History, label: 'Lịch sử' },
  { path: '/stats', icon: TrendingUp, label: 'Thống kê' },
  { path: '/profile', icon: User, label: 'Cá nhân' },
]

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16']

export default function StatsPage() {
  const [overview, setOverview] = useState<StatsOverview | null>(null)
  const [categorySpending, setCategorySpending] = useState<CategorySpending[]>([])
  const [spendingTrend, setSpendingTrend] = useState<SpendingTrend[]>([])
  const [selectedPeriod, setSelectedPeriod] = useState('current_month')
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    fetchStats()
  }, [selectedPeriod])

  const fetchStats = async () => {
    setIsLoading(true)
    try {
      const [overviewResponse, categoryResponse, trendResponse] = await Promise.all([
        statsAPI.getOverview(selectedPeriod),
        statsAPI.getSpendingByCategory(selectedPeriod),
        statsAPI.getSpendingTrend(selectedPeriod)
      ])

      if (overviewResponse.success) {
        setOverview(overviewResponse.data)
      }

      if (categoryResponse.success) {
        setCategorySpending(categoryResponse.data)
      }

      if (trendResponse.success) {
        setSpendingTrend(trendResponse.data)
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      notation: 'compact'
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit'
    })
  }

  const exportStats = () => {
    const csv = [
      ['Metric', 'Value'],
      ['Total Income', overview?.totalIncome.toString() || '0'],
      ['Total Expense', overview?.totalExpense.toString() || '0'],
      ['Balance', overview?.balance.toString() || '0'],
      ['Transaction Count', overview?.transactionCount.toString() || '0'],
      [],
      ['Category', 'Amount', 'Percentage', 'Transactions'],
      ...categorySpending.map((cat: CategorySpending) => [
        cat.category,
        cat.amount.toString(),
        `${cat.percentage}%`,
        cat.transactionCount.toString()
      ])
    ].map(row => row.join(',')).join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `stats-${selectedPeriod}-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <BarChart3 className="h-12 w-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Đang tải thống kê...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col pb-20">
      <main className="flex-1 p-4 space-y-6 max-w-screen-xl mx-auto w-full">
        {/* Header */}
        <div className="pt-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/dashboard')} className="p-2 rounded-lg bg-muted hover:bg-muted/70 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl font-bold">Thống kê</h1>
              <p className="text-muted-foreground">Phân tích chi tiêu & thu nhập</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-4 py-2 rounded-lg bg-input-background border border-border focus:border-primary focus:outline-none text-sm"
            >
              <option value="current_month">Tháng này</option>
              <option value="last_month">Tháng trước</option>
              <option value="current_quarter">Quý này</option>
              <option value="current_year">Năm nay</option>
            </select>
            <button 
              onClick={exportStats}
              className="p-2 rounded-lg bg-muted hover:bg-muted/70 transition-colors"
              title="Xuất CSV"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Overview Cards */}
        {overview && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <GlassCard className="p-4" hover>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">Thu nhập</p>
                <TrendingUp className="w-4 h-4 text-income" />
              </div>
              <p className="text-lg font-bold mt-1 text-income">{formatCurrency(overview.totalIncome)}</p>
              <p className="text-[10px] text-muted-foreground mt-1">
                {overview.monthOverMonth > 0 ? '+' : ''}{overview.monthOverMonth}% so với trước
              </p>
            </GlassCard>
            <GlassCard className="p-4" hover>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">Chi tiêu</p>
                <TrendingDown className="w-4 h-4 text-expense" />
              </div>
              <p className="text-lg font-bold mt-1 text-expense">{formatCurrency(overview.totalExpense)}</p>
              <p className="text-[10px] text-muted-foreground mt-1">Theo dõi chi tiêu</p>
            </GlassCard>
            <GlassCard className="p-4" hover>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">Số dư</p>
                <DollarSign className="w-4 h-4 text-primary" />
              </div>
              <p className={`text-lg font-bold mt-1 ${overview.balance >= 0 ? 'text-primary' : 'text-expense'}`}>
                {formatCurrency(overview.balance)}
              </p>
            </GlassCard>
            <GlassCard className="p-4" hover>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">Số GD</p>
                <Calendar className="w-4 h-4 text-purple-400" />
              </div>
              <p className="text-lg font-bold mt-1 text-purple-400">{overview.transactionCount}</p>
            </GlassCard>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Main Chart */}
          <GlassCard className="p-6">
            <h3 className="font-semibold mb-6 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              Thu nhập vs Chi tiêu
            </h3>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={spendingTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis 
                    dataKey="date" 
                    stroke="#94a3b8" 
                    fontSize={12}
                    tickFormatter={(val: string) => val.split('-').slice(-1)[0]}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={12}
                    tickFormatter={(val: number) => formatCurrency(val)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(17, 24, 39, 0.95)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '12px',
                      color: '#e4e4f0',
                    }}
                    cursor={{ fill: 'transparent' }}
                    formatter={(value: number) => formatCurrency(value)}
                  />
                  <Legend iconType="circle" />
                  <Bar dataKey="income" fill="var(--income)" name="Thu nhập" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expense" fill="var(--expense)" name="Chi tiêu" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          {/* Category Breakdown */}
          <GlassCard className="p-6">
            <h3 className="font-semibold mb-6 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-primary" />
              Phân bổ chi tiêu
            </h3>
            <div className="space-y-6">
              {categorySpending.length > 0 ? (
                categorySpending.map((item: CategorySpending, index: number) => (
                  <div key={item.category}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                         <div 
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        <span className="text-sm font-medium">{item.category}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-semibold">{formatCurrency(item.amount)}</span>
                        <span className="text-[10px] text-muted-foreground ml-2">({item.percentage}%)</span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ 
                          width: `${item.percentage}%`,
                          backgroundColor: COLORS[index % COLORS.length]
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">Không có dữ liệu chi tiêu</p>
                </div>
              )}
            </div>
          </GlassCard>
        </div>

        {/* AI Insights Card */}
        <GlassCard className="p-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Sparkles className="w-24 h-24 text-primary" />
          </div>
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Thông tin chi tiết AI
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-4 rounded-xl bg-primary/5 border border-primary/10">
              <h4 className="text-xs text-muted-foreground mb-1">Hạng mục chi nhiều nhất</h4>
              <p className="text-lg font-bold text-foreground">{categorySpending[0]?.category || 'N/A'}</p>
              <p className="text-xs text-primary mt-1">
                {categorySpending[0] ? formatCurrency(categorySpending[0].amount) : '0đ'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-income/5 border border-income/10">
              <h4 className="text-xs text-muted-foreground mb-1">Chi tiêu trung bình ngày</h4>
              <p className="text-lg font-bold text-foreground">
                {overview ? formatCurrency(overview.totalExpense / 30) : '0đ'}
              </p>
              <p className="text-xs text-income mt-1">Dựa trên tháng này</p>
            </div>
            <div className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/10">
              <h4 className="text-xs text-muted-foreground mb-1">Tỷ lệ tiết kiệm</h4>
              <p className="text-lg font-bold text-foreground">
                {overview && overview.totalIncome > 0 
                  ? `${Math.round((overview.balance / overview.totalIncome) * 100)}%`
                  : '0%'
                }
              </p>
              <p className="text-xs text-purple-400 mt-1">Trên tổng thu nhập</p>
            </div>
          </div>
        </GlassCard>
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50">
        <div className="backdrop-blur-xl bg-glass-bg border-t border-glass-border">
          <div className="flex items-center justify-around px-4 py-3 max-w-screen-lg mx-auto">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = item.path === '/stats'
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
