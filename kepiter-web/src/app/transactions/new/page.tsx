'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { GlassCard } from '@/components/GlassCard'
import { 
  DollarSign, 
  Calendar, 
  Tag, 
  Upload, 
  Type,
  ChevronLeft,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles
} from 'lucide-react'
import { transactionsAPI, invoicesAPI, categoriesAPI } from '@/lib/api'

type TransactionType = 'INCOME' | 'EXPENSE'
type InputMethod = 'TEXT' | 'UPLOAD'

export default function NewTransactionPage() {
  const [inputMethod, setInputMethod] = useState<InputMethod>('TEXT')
  const [type, setType] = useState<TransactionType>('EXPENSE')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('')
  const [categories, setCategories] = useState<any[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const router = useRouter()

  useEffect(() => {
    fetchCategories()
  }, [])

  const fetchCategories = async () => {
    try {
      const res = await categoriesAPI.getAll()
      if (res.success) {
        // Deduplicate categories by name + type to match profile page logic
        const categoryMap = new Map()
        res.data.forEach((cat: any) => {
          const key = `${cat.name.toLowerCase().trim()}_${cat.type}`
          const existing = categoryMap.get(key)
          if (!existing || (!existing.userId && cat.userId)) {
            categoryMap.set(key, cat)
          }
        })
        setCategories(Array.from(categoryMap.values()))
      }
    } catch (err) {
      console.error('Failed to fetch categories:', err)
    }
  }

  // Reset selected category if it doesn't match the new type
  useEffect(() => {
    if (!selectedCategoryId) return
    const currentCat = categories.find(c => c.id === selectedCategoryId)
    if (currentCat) {
      const isIncome = type === 'INCOME'
      const isMatch = isIncome ? (currentCat.type === 'INCOME' || currentCat.type === 'BOTH') : (currentCat.type === 'EXPENSE' || currentCat.type === 'BOTH')
      if (!isMatch) setSelectedCategoryId('')
    }
  }, [type, categories, selectedCategoryId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!amount || !selectedCategoryId || !description) return

    setIsSubmitting(true)
    try {
      const res = await transactionsAPI.create({
        description,
        amount: parseFloat(amount),
        categoryId: selectedCategoryId,
        date: new Date(date).toISOString(),
        type
      })
      if (res.success) {
        router.push('/dashboard')
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const file = files[0]
    setIsUploading(true)
    try {
      const res = await invoicesAPI.upload(file)
      if (res.success) {
        const data = res.data // Use res.data directly instead of res.data.data
        setDescription(data.description)
        setAmount(data.amount.toString())
        const categoryMatch = categories.find(c => c.name.toLowerCase() === data.category?.toLowerCase())
        if (categoryMatch) {
          setSelectedCategoryId(categoryMatch.id)
        }
        setInputMethod('TEXT')
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="min-h-screen p-4 max-w-screen-xl mx-auto w-full pb-10">
      <div className="pt-4 mb-6">
        <button onClick={() => router.back()} className="flex items-center gap-1 text-muted-foreground hover:text-foreground mb-4 transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Quay lại
        </button>
        <h1 className="text-2xl font-bold">Thêm giao dịch</h1>
        <p className="text-muted-foreground text-sm font-medium tracking-tight">Ghi lại các hoạt động tài chính của bạn</p>
      </div>

      <div className="flex gap-2 mb-6">
        <button onClick={() => setInputMethod('TEXT')} className={`flex-1 py-3 rounded-xl flex items-center justify-center gap-2 transition-all border ${inputMethod === 'TEXT' ? 'bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20' : 'bg-muted/30 text-muted-foreground border-glass-border'}`}>
          <Type className="w-4 h-4" />
          <span className="text-sm font-bold">NHẬP LIỆU</span>
        </button>
        <button onClick={() => setInputMethod('UPLOAD')} className={`flex-1 py-3 rounded-xl flex items-center justify-center gap-2 transition-all border ${inputMethod === 'UPLOAD' ? 'bg-primary text-primary-foreground border-primary shadow-lg shadow-primary/20' : 'bg-muted/30 text-muted-foreground border-glass-border'}`}>
          <Upload className="w-4 h-4" />
          <span className="text-sm font-bold">TẢI HÓA ĐƠN</span>
        </button>
      </div>

      {inputMethod === 'TEXT' ? (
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
                  <input value={description} onChange={e => setDescription(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-input-background border border-glass-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10 transition-all text-sm" placeholder="VD: Ăn phở, Mua xăng..." required />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest pl-1">Số tiền (VND)</label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground/50" />
                  <input type="number" value={amount} onChange={e => setAmount(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-input-background border border-glass-border focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10 transition-all text-sm font-mono" placeholder="0" required />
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
                  {categories
                    .filter(cat => type === 'INCOME' ? (cat.type === 'INCOME' || cat.type === 'BOTH') : (cat.type === 'EXPENSE' || cat.type === 'BOTH'))
                    .map(cat => (
                      <button 
                        key={cat.id} 
                        type="button" 
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className={`py-3 px-2 rounded-xl border text-[10px] font-bold uppercase transition-all ${selectedCategoryId === cat.id ? 'bg-primary/20 border-primary text-primary' : 'bg-muted/20 border-glass-border text-muted-foreground hover:bg-muted/40'}`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  {categories.length === 0 && <p className="text-[10px] text-muted-foreground italic">Đang tải danh mục...</p>}
                </div>
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="w-full py-4 rounded-xl bg-primary text-white font-bold text-sm uppercase tracking-widest shadow-lg shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'LƯU GIAO DỊCH'}
            </button>
          </form>
        </GlassCard>
      ) : (
        <GlassCard className="p-10 border-dashed border-2 flex flex-col items-center justify-center text-center group active:scale-[0.98] transition-all cursor-pointer hover:bg-primary/5 hover:border-primary/50 relative overflow-hidden" onClick={() => !isUploading && document.getElementById('invoice-upload')?.click()}>
          {isUploading && (
            <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-10 flex flex-col items-center justify-center space-y-4">
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
              <p className="text-sm font-bold text-primary animate-pulse uppercase tracking-widest">AI ĐANG PHÂN TÍCH...</p>
            </div>
          )}
          <Upload className="w-16 h-16 text-muted-foreground/30 mb-6 group-hover:text-primary transition-colors" />
          <h3 className="text-lg font-bold mb-2">TẢI LÊN HÓA ĐƠN</h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">Kéo thả ảnh hoặc nhấn để chọn (Hỗ trợ JPG, PNG, PDF)</p>
          <input id="invoice-upload" type="file" className="hidden" accept="image/*,.pdf" onChange={(e) => handleFileUpload(e.target.files)} />
          <div className="flex gap-4 mb-4">
             <div className="flex items-center gap-1 text-[10px] font-bold text-income"><CheckCircle2 className="w-3 h-3" /> CHÍNH XÁC</div>
             <div className="flex items-center gap-1 text-[10px] font-bold text-primary"><Sparkles className="w-3 h-3" /> TRÍ TUỆ NHÂN TẠO</div>
          </div>
        </GlassCard>
      )}
    </div>
  )
}
