'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { GlassCard } from '@/components/GlassCard'
import { 
  DollarSign, 
  Calendar, 
  Tag, 
  ChevronLeft,
  Loader2
} from 'lucide-react'
import { transactionsAPI, categoriesAPI } from '@/lib/api'

type TransactionType = 'INCOME' | 'EXPENSE'

export default function EditTransactionPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const [type, setType] = useState<TransactionType>('EXPENSE')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('')
  const [categories, setCategories] = useState<any[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    fetchCategories()
    fetchTransaction()
  }, [])

  const fetchCategories = async () => {
    try {
      const res = await categoriesAPI.getAll()
      if (res.success) setCategories(res.data)
    } catch (err) {
      console.error('Failed to fetch categories:', err)
    }
  }

  const fetchTransaction = async () => {
    try {
      const res = await transactionsAPI.getById(id)
      if (res.success) {
        const t = res.data
        setType(t.type)
        setDescription(t.description)
        setAmount(t.amount.toString())
        setDate(t.date ? new Date(t.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0])
        setSelectedCategoryId(t.categoryId || '')
      }
    } catch (err) {
      console.error('Failed to fetch transaction:', err)
      alert('Không tìm thấy giao dịch!')
      router.push('/history')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!amount || !selectedCategoryId || !description) return

    setIsSubmitting(true)
    try {
      const res = await transactionsAPI.update(id, {
        description,
        amount: parseFloat(amount),
        categoryId: selectedCategoryId,
        date: new Date(date).toISOString(),
        type
      })
      if (res.success) {
        router.push('/history')
      }
    } catch (err) {
      console.error(err)
      alert("Cập nhật thất bại")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen p-4 max-w-screen-xl mx-auto w-full pb-10">
      <div className="pt-4 mb-6">
        <button onClick={() => router.back()} className="flex items-center gap-1 text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Quay lại
        </button>
        <h1 className="text-2xl font-bold">Sửa giao dịch</h1>
      </div>

      <GlassCard className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="flex gap-2 overflow-hidden rounded-xl border border-glass-border">
            <button type="button" onClick={() => setType('INCOME')} className={`flex-1 py-3 text-sm font-bold transition-colors ${type === 'INCOME' ? 'bg-income text-white' : 'bg-muted/20 text-muted-foreground hover:bg-muted/40'}`}>THU NHẬP</button>
            <button type="button" onClick={() => setType('EXPENSE')} className={`flex-1 py-3 text-sm font-bold transition-colors ${type === 'EXPENSE' ? 'bg-expense text-white' : 'bg-muted/20 text-muted-foreground hover:bg-muted/40'}`}>CHI TIÊU</button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest pl-1">Mô tả</label>
              <div className="relative">
                <Tag className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground/50" />
                <input value={description} onChange={e => setDescription(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-input-background border border-glass-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10 transition-all text-sm" required />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest pl-1">Số tiền (VND)</label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground/50" />
                <input type="number" value={amount} onChange={e => setAmount(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-input-background border border-glass-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10 transition-all text-sm font-mono" required />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest pl-1">Ngày giao dịch</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground/50" />
                <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-input-background border border-glass-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10 transition-all text-sm" required />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest pl-1">Danh mục</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {categories.map(cat => (
                  <button 
                    key={cat.id} 
                    type="button" 
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`py-3 px-2 rounded-xl border text-[10px] font-bold uppercase transition-all ${selectedCategoryId === cat.id ? 'bg-primary/20 border-primary text-primary' : 'bg-muted/20 border-glass-border text-muted-foreground hover:bg-muted/40'}`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button type="submit" disabled={isSubmitting} className="w-full py-4 rounded-xl bg-primary text-white font-bold text-sm uppercase tracking-widest shadow-lg shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2">
            {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'CẬP NHẬT GIAO DỊCH'}
          </button>
        </form>
      </GlassCard>
    </div>
  )
}
