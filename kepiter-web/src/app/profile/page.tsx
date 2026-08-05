'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { GlassCard } from '@/components/GlassCard'
import { 
  User, 
  Mail, 
  Lock, 
  LogOut, 
  Tag, 
  Settings as SettingsIcon, 
  Edit2, 
  Trash2, 
  Save, 
  X, 
  Plus,
  Shield,
  CreditCard,
  Download,
  DollarSign,
  TrendingUp,
  History,
  Sparkles,
  Home,
  ChevronRight,
  ArrowLeft
} from 'lucide-react'
import { authAPI, categoriesAPI } from '@/lib/api'

interface UserProfile {
  id: string
  email: string
  name: string
  createdAt: string
  lastLogin: string
  subscriptionTier: 'FREE' | 'PREMIUM' | 'ENTERPRISE'
  stats: {
    totalTransactions: number
    totalSpent: number
    monthsActive: number
  }
}

const navItems = [
  { path: '/dashboard', icon: Home, label: 'Trang chủ' },
  { path: '/chat', icon: Sparkles, label: 'AI' },
  { path: '/history', icon: History, label: 'Lịch sử' },
  { path: '/stats', icon: TrendingUp, label: 'Thống kê' },
  { path: '/profile', icon: User, label: 'Cá nhân' },
]

type Tab = 'account' | 'categories' | 'security'

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('account')
  const [isEditing, setIsEditing] = useState(false)
  const [editForm, setEditForm] = useState({ name: '', email: '' })
  const [isSaving, setIsSaving] = useState(false)
  const router = useRouter()

  // Categories management state
  const [categories, setCategories] = useState<any[]>([])
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const [categoryModalType, setCategoryModalType] = useState<'add' | 'edit'>('add')
  const [editingCategory, setEditingCategory] = useState<any>(null)
  const [catForm, setCatForm] = useState({
    name: '',
    type: 'EXPENSE' as 'INCOME' | 'EXPENSE',
    color: '#10b981',
    icon: '📦'
  })

  useEffect(() => {
    fetchProfile()
  }, [])

  useEffect(() => {
    if (activeTab === 'categories') {
      fetchCategories()
    }
  }, [activeTab])

  const fetchCategories = async () => {
    try {
      const response = await categoriesAPI.getAll()
      if (response.success) {
        // Double deduplicate by ID on frontend to be 100% sure
        const uniqueItems = Array.from(
          new Map(response.data.map((item: any) => [item.id, item])).values()
        )
        setCategories(uniqueItems)
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error)
    }
  }

  const handleOpenAddModal = () => {
    setCategoryModalType('add')
    setEditingCategory(null)
    setCatForm({ name: '', type: 'EXPENSE', color: '#10b981', icon: '📦' })
    setIsCategoryModalOpen(true)
  }

  const handleOpenEditModal = (cat: any) => {
    if (cat.isDefault && !cat.userId) {
      alert('Không thể sửa danh mục mặc định của hệ thống.')
      return
    }
    setCategoryModalType('edit')
    setEditingCategory(cat)
    setCatForm({ 
      name: cat.name, 
      type: cat.type as 'INCOME' | 'EXPENSE', 
      color: cat.color || '#10b981', 
      icon: cat.icon || '📦' 
    })
    setIsCategoryModalOpen(true)
  }

  const handleSaveCategory = async () => {
    if (!catForm.name) return
    setIsSaving(true)
    try {
      if (categoryModalType === 'add') {
        await categoriesAPI.create(catForm)
      } else {
        await categoriesAPI.update(editingCategory.id, catForm)
      }
      setIsCategoryModalOpen(false)
      fetchCategories()
    } catch (error) {
      console.error('Failed to save category:', error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Bạn có chắc muốn xóa danh mục này?')) return
    try {
      await categoriesAPI.delete(id)
      fetchCategories()
    } catch (error) {
      console.error('Failed to delete category:', error)
    }
  }

  const fetchProfile = async () => {
    try {
      const response = await authAPI.getProfile()
      if (response.success) {
        setProfile(response.data)
        setEditForm({ name: response.data.name, email: response.data.email })
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error)
      router.push('/auth/login')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSaveProfile = async () => {
    setIsSaving(true)
    try {
      // Mock API call
      await new Promise(resolve => setTimeout(resolve, 1000))
      setProfile((prev: UserProfile | null) => prev ? { ...prev, ...editForm } : null)
      setIsEditing(false)
    } catch (error) {
      console.error('Failed to save profile:', error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleLogout = async () => {
    if (!confirm('Bạn có chắc muốn đăng xuất?')) return
    try {
      await authAPI.logout()
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      document.cookie = "token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT"
      router.push('/auth/login')
    } catch (error) {
       console.error('Logout failed:', error)
       localStorage.removeItem('token')
       localStorage.removeItem('user')
       document.cookie = "token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT"
       router.push('/auth/login')
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(amount)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <User className="h-12 w-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Đang tải hồ sơ...</p>
        </div>
      </div>
    )
  }

  if (!profile) return null

  return (
    <div className="min-h-screen flex flex-col pb-20 overflow-x-hidden">
      <main className="flex-1 p-4 space-y-6 max-w-screen-xl mx-auto w-full">
        {/* Header */}
        <div className="pt-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <button onClick={() => router.push('/dashboard')} className="p-2 rounded-lg bg-muted hover:bg-muted/70 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl font-bold">Cài đặt</h1>
              <p className="text-muted-foreground">Hồ sơ & Tuỳ chọn</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="p-3 rounded-lg bg-expense/10 text-expense hover:bg-expense/20 transition-colors"
            title="Đăng xuất"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Card Summary */}
        <GlassCard className="p-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary to-indigo-400 flex items-center justify-center border-4 border-glass-border">
                <User className="w-12 h-12 text-white" />
              </div>
              <button className="absolute bottom-0 right-0 p-2 bg-primary rounded-full border-2 border-background text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                <Edit2 className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 text-center md:text-left">
              <h2 className="text-xl font-bold">{profile?.name}</h2>
              <p className="text-muted-foreground text-sm flex items-center justify-center md:justify-start gap-1">
                <Mail className="w-3 h-3" /> {profile?.email}
              </p>
              <div className="mt-2 flex flex-wrap justify-center md:justify-start gap-2">
                <span className={`px-2 py-1 rounded-md text-[10px] font-bold tracking-wider ${
                  profile?.subscriptionTier === 'PREMIUM' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-muted text-muted-foreground'
                }`}>
                  {profile?.subscriptionTier}
                </span>
                <span className="px-2 py-1 rounded-md text-[10px] font-bold tracking-wider bg-green-500/20 text-green-400">
                  {profile?.stats?.monthsActive ?? 0} THÁNG HOẠT ĐỘNG
                </span>
              </div>
            </div>
            <div className="hidden md:grid grid-cols-2 gap-4 border-l border-border/50 pl-6">
              <div className="text-center">
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Giao dịch</p>
                <p className="text-xl font-bold">{profile?.stats?.totalTransactions ?? 0}</p>
              </div>
              <div className="text-center">
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Tổng chi</p>
                <p className="text-xl font-bold">
                  {profile?.stats?.totalSpent 
                    ? (profile.stats.totalSpent / 1000000).toFixed(1) + 'M' 
                    : '0M'}
                </p>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Tab Navigation */}
        <div className="flex gap-2 p-1 bg-muted/30 rounded-xl w-full max-w-md mx-auto">
          {(['account', 'categories', 'security'] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                activeTab === tab
                  ? 'bg-glass-bg text-primary shadow-sm ring-1 ring-white/10'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab === 'account' && 'Tài khoản'}
              {tab === 'categories' && 'Danh mục'}
              {tab === 'security' && 'Bảo mật'}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="space-y-6">
          {activeTab === 'account' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <GlassCard className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-semibold flex items-center gap-2">
                    <User className="w-5 h-5 text-primary" />
                    Thông tin cá nhân
                  </h3>
                  {!isEditing && (
                    <button onClick={() => setIsEditing(true)} className="text-xs text-primary hover:underline">
                      Chỉnh sửa
                    </button>
                  )}
                </div>
                
                {isEditing ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs text-muted-foreground font-medium">Họ và tên</label>
                      <input
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl bg-input-background border border-border focus:border-primary focus:outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-muted-foreground font-medium">Email</label>
                      <input
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl bg-input-background border border-border focus:border-primary focus:outline-none transition-all"
                      />
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button
                        onClick={handleSaveProfile}
                        disabled={isSaving}
                        className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold hover:bg-primary/90 transition-all disabled:opacity-50"
                      >
                        {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
                      </button>
                      <button
                        onClick={() => setIsEditing(false)}
                        className="px-6 py-3 rounded-xl bg-muted hover:bg-muted/70 transition-all"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/20 border border-border/30">
                      <p className="text-sm text-muted-foreground">Tên</p>
                      <p className="font-medium">{profile.name}</p>
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/20 border border-border/30">
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="font-medium">{profile.email}</p>
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/20 border border-border/30">
                      <p className="text-sm text-muted-foreground">Gói tài khoản</p>
                      <p className="font-medium text-primary">{profile.subscriptionTier}</p>
                    </div>
                  </div>
                )}
              </GlassCard>

              {/* Stats & Activity (Small Cards) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <GlassCard className="p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Ví điện tử</p>
                      <p className="font-semibold text-sm">Đã kết nối</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </GlassCard>
                <GlassCard className="p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-blue-500/10 text-blue-400">
                      <Download className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Dữ liệu cá nhân</p>
                      <p className="font-semibold text-sm">Xuất file JSON/CSV</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </GlassCard>
              </div>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <GlassCard className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Tag className="w-5 h-5 text-primary" />
                    Quản lý danh mục
                  </h3>
                  <button 
                    onClick={handleOpenAddModal}
                    className="p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-all"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {categories.map((cat) => (
                    <div 
                      key={cat.id} 
                      className={`flex items-center gap-3 p-4 rounded-xl bg-muted/20 border border-border/30 hover:bg-muted/40 transition-all group ${(!cat.userId && cat.isDefault) ? 'opacity-70 grayscale-[0.3]' : 'cursor-pointer'}`}
                      onClick={() => !(!cat.userId && cat.isDefault) && handleOpenEditModal(cat)}
                    >
                      <div className="text-2xl transition-transform group-hover:scale-110 duration-300" style={{ color: cat.color }}>
                        {cat.icon || (cat.type === 'INCOME' ? '💰' : '📦')}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm">{cat.name}</p>
                          {cat.isDefault && !cat.userId && (
                            <span className="text-[8px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground uppercase font-bold">Hệ thống</span>
                          )}
                        </div>
                        <p className={`text-[10px] uppercase tracking-wider font-bold ${cat.type === 'INCOME' ? 'text-green-500' : 'text-expense'}`}>
                          {cat.type === 'INCOME' ? 'THU NHẬP' : 'CHI TIÊU'}
                        </p>
                      </div>
                      {!(!cat.userId && cat.isDefault) && (
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                          <button 
                            className="p-2 text-muted-foreground hover:text-primary transition-all"
                            onClick={(e) => { e.stopPropagation(); handleOpenEditModal(cat); }}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            className="p-2 text-muted-foreground hover:text-expense transition-all"
                            onClick={(e) => { e.stopPropagation(); handleDeleteCategory(cat.id); }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {categories.length === 0 && (
                    <div className="col-span-full py-20 text-center text-muted-foreground italic">
                      Chưa có danh mục nào. Hãy nhấn "+" để tạo.
                    </div>
                  )}
                </div>
              </GlassCard>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <GlassCard className="p-6">
                <h3 className="font-semibold flex items-center gap-2 mb-6">
                  <Shield className="w-5 h-5 text-primary" />
                  Bảo mật tài khoản
                </h3>
                <div className="space-y-4">
                  <button className="w-full flex items-center justify-between p-4 rounded-xl bg-muted/20 border border-border/30 hover:border-primary/50 transition-all group">
                    <div className="flex items-center gap-4 text-left">
                      <div className="p-3 rounded-lg bg-muted text-muted-foreground group-hover:text-primary transition-colors">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-medium">Đổi mật khẩu</p>
                        <p className="text-xs text-muted-foreground">Thay đổi mật khẩu đăng nhập hiện tại</p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </button>
                  <button className="w-full flex items-center justify-between p-4 rounded-xl bg-muted/20 border border-border/30 hover:border-primary/50 transition-all group">
                    <div className="flex items-center gap-4 text-left">
                      <div className="p-3 rounded-lg bg-muted text-muted-foreground group-hover:text-primary transition-colors">
                        <Shield className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-medium">Xác thực 2 yếu tố (2FA)</p>
                        <p className="text-xs text-muted-foreground">Chưa kích hoạt</p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </button>
                </div>
              </GlassCard>
            </div>
          )}
        </div>
      </main>

      <CategoryModal 
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        type={categoryModalType}
        form={catForm}
        setForm={setCatForm}
        onSave={handleSaveCategory}
        isSaving={isSaving}
      />

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50">
        <div className="backdrop-blur-xl bg-glass-bg border-t border-glass-border">
          <div className="flex items-center justify-around px-4 py-3 max-w-screen-lg mx-auto">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = item.path === '/profile'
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

function CategoryModal({ isOpen, onClose, type, form, setForm, onSave, isSaving }: any) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-300" 
        onClick={onClose} 
      />
      
      <GlassCard className="relative w-full max-w-[340px] p-6 animate-in zoom-in-95 fade-in duration-300 shadow-2xl rounded-[24px] border border-white/10 overflow-hidden bg-[#111827]/90 text-white">
        <div className="space-y-5">
          {type === 'add' && (
            <h2 className="text-sm font-medium text-gray-400">Danh mục mới</h2>
          )}

          <div className="space-y-4">
            {/* Icon Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-gray-500 font-medium ml-1">Icon (emoji)</label>
              <div className="flex items-center bg-black/40 rounded-full px-4 py-2 hover:bg-black/60 transition-all border border-white/5">
                <span className="text-xl mr-3">{form.icon}</span>
                <input
                  value={form.icon}
                  onChange={(e) => setForm({ ...form, icon: e.target.value })}
                  placeholder="Emoji..."
                  className="w-full bg-transparent border-none text-sm focus:outline-none placeholder:text-gray-700"
                />
              </div>
            </div>

            {/* Name Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-gray-500 font-medium ml-1">Tên danh mục</label>
              <div className="bg-black/40 rounded-full px-4 py-3 hover:bg-black/60 transition-all border border-white/5">
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Nhập tên..."
                  className="w-full bg-transparent border-none text-sm focus:outline-none placeholder:text-gray-700 font-medium"
                />
              </div>
            </div>

            {/* Color Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-gray-500 font-medium ml-1">Màu (Hex)</label>
              <div className="flex items-center bg-black/40 rounded-full px-4 py-2 hover:bg-black/60 transition-all border border-white/5">
                <div 
                  className="w-5 h-5 rounded-[4px] shadow-sm mr-3 border border-white/10" 
                  style={{ backgroundColor: form.color }}
                />
                <input
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  placeholder="#000000"
                  className="w-full bg-transparent border-none text-sm focus:outline-none font-mono text-gray-300"
                />
              </div>
            </div>

            {/* Type Toggles */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-gray-500 font-medium ml-1">Loại</label>
              <div className="flex gap-2 p-1 bg-black/40 rounded-full border border-white/5">
                {(['EXPENSE', 'INCOME'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setForm({ ...form, type: t })}
                    className={`flex-1 py-1.5 rounded-full text-[10px] font-bold transition-all ${form.type === t ? 'bg-white/10 text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}
                  >
                    {t === 'INCOME' ? 'THU NHẬP' : 'CHI TIÊU'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              onClick={onSave}
              disabled={isSaving || !form.name}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#6366f1] text-white font-bold text-sm hover:bg-[#5558e3] transition-all disabled:opacity-50 shadow-lg shadow-[#6366f1]/20 active:scale-[0.98]"
            >
              {!isSaving && <Save className="w-4 h-4" />}
              {isSaving ? 'ĐANG LƯU...' : 'Lưu'}
            </button>
            <button 
              onClick={onClose}
              className="p-3.5 rounded-full bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white transition-all active:scale-[0.98]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </GlassCard>
    </div>
  )
}
