'use client'

import { useState, useEffect } from 'react'
import { GlassCard } from '@/components/GlassCard'
import { 
  Search, 
  Filter, 
  ChevronDown, 
  Edit2, 
  Trash2, 
  Save, 
  X,
  TrendingUp,
  TrendingDown,
  Home,
  Sparkles,
  History as HistoryIcon,
  User
} from 'lucide-react'
import Link from 'next/link'
import { transactionsAPI } from '@/lib/api'

const navItems = [
  { path: '/dashboard', icon: Home, label: 'Trang chủ' },
  { path: '/chat', icon: Sparkles, label: 'AI' },
  { path: '/history', icon: HistoryIcon, label: 'Lịch sử' },
  { path: '/stats', icon: TrendingUp, label: 'Thống kê' },
  { path: '/profile', icon: User, label: 'Cá nhân' },
]

export default function HistoryPage() {
  const [transactions, setTransactions] = useState<any[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null)

  useEffect(() => {
    fetchTransactions()
  }, [])

  const fetchTransactions = async () => {
    try {
      const res = await transactionsAPI.getAll({ limit: 100 })
      if (res.success) setTransactions(res.data)
    } catch (error) {
      console.error('Failed to fetch transactions:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (confirm('Bạn có chắc chắn muốn xóa giao dịch này không?')) {
      try {
        await transactionsAPI.delete(id)
        await fetchTransactions()
      } catch (error) {
        console.error('Failed to delete transaction:', error)
        alert('Xoá giao dịch thất bại!')
      }
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(Math.abs(amount))
  }

  const filteredTransactions = transactions.filter((t: any) =>
    t.description.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Group transactions by category
  const categoryGroups = filteredTransactions.reduce((acc: any, t: any) => {
    const category = typeof t.category === 'object' ? t.category.name : (t.category || 'Khác')
    if (!acc[category]) {
      acc[category] = {
        name: category,
        total: 0,
        count: 0,
        type: t.type,
        transactions: []
      }
    }
    acc[category].total += Math.abs(t.amount)
    acc[category].count += 1
    acc[category].transactions.push(t)
    return acc
  }, {})

  return (
    <div className="min-h-screen flex flex-col pb-20">
      <main className="flex-1 p-4 space-y-6 max-w-screen-xl mx-auto w-full">
        <div className="pt-4">
          <h1 className="text-2xl font-bold">Lịch sử giao dịch</h1>
          <p className="text-muted-foreground">{filteredTransactions?.length || 0} giao dịch</p>
        </div>

        {/* Search and Filter */}
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm giao dịch..."
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-input-background border border-glass-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm"
            />
          </div>
          <button className="px-4 py-3 rounded-xl bg-muted/50 border border-glass-border hover:bg-muted/70 transition-colors flex items-center gap-2">
            <Filter className="w-5 h-5" />
            <span className="hidden sm:inline">Bộ lọc</span>
          </button>
        </div>

        {/* Transaction List by Category */}
        <GlassCard className="p-4 sm:p-6 overflow-hidden">
          <div className="space-y-3">
            {Object.values(categoryGroups).map((group: any) => (
              <div key={group.name} className="overflow-hidden">
                <button
                  onClick={() => setExpandedCategory(expandedCategory === group.name ? null : group.name)}
                  className="w-full flex items-center gap-3 p-4 rounded-xl bg-muted/20 hover:bg-muted/40 transition-all border border-transparent hover:border-glass-border"
                >
                  <div className={`w-2 h-8 rounded-full ${group.type === 'INCOME' ? 'bg-income' : 'bg-expense'}`} />
                  <div className="flex-1 text-left">
                    <p className="font-semibold text-sm">{group.name}</p>
                    <p className="text-[10px] text-muted-foreground uppercase">{group.count} giao dịch</p>
                  </div>
                  <div className="text-right mr-2">
                    <p className={`font-bold text-sm ${group.type === 'INCOME' ? 'text-income' : 'text-expense'}`}>
                      {group.type === 'INCOME' ? '+' : '-'}{formatCurrency(group.total)}
                    </p>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${expandedCategory === group.name ? 'rotate-180' : ''}`} />
                </button>

                {expandedCategory === group.name && (
                  <div className="mt-2 space-y-2 pl-4 border-l border-glass-border ml-6">
                    {group.transactions.map((t: any) => (
                      <div key={t.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/30 transition-colors group">
                        <div className="flex-1">
                          <p className="font-medium text-xs">{t.description}</p>
                          <p className="text-[10px] text-muted-foreground">{new Date(t.date).toLocaleDateString('vi-VN')}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <p className={`font-semibold text-xs ${t.type === 'INCOME' ? 'text-income' : 'text-expense'}`}>
                            {t.type === 'INCOME' ? '+' : '-'}{formatCurrency(t.amount)}
                          </p>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Link href={`/transactions/edit/${t.id}`} className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20"><Edit2 className="w-3 h-3" /></Link>
                            <button onClick={() => handleDelete(t.id)} className="p-1.5 rounded-lg bg-expense/10 text-expense hover:bg-expense/20"><Trash2 className="w-3 h-3" /></button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {Object.keys(categoryGroups).length === 0 && !isLoading && (
              <div className="text-center py-12">
                <p className="text-muted-foreground text-sm">Không tìm thấy giao dịch nào</p>
              </div>
            )}
            
            {isLoading && (
              <div className="text-center py-12 animate-pulse">
                <p className="text-muted-foreground text-sm">Đang tải lịch sử...</p>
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
              const isActive = item.path === '/history'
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
