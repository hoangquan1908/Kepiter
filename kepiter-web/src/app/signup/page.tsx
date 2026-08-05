'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { authAPI } from '@/lib/api'
import { Loader2 } from 'lucide-react'

export default function SignUpPage() {
  const router = useRouter()
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [passwordError, setPasswordError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setPasswordError('')
    setLoading(true)

    try {
      // Validate input
      if (!formData.username.match(/^[a-zA-Z0-9_]+$/)) {
        throw new Error('Tên người dùng chỉ được chứa chữ cái, số và dấu gạch dưới')
      }
      if (formData.password.length < 8) {
        throw new Error('password_validation:Mật khẩu phải dài tối thiểu 8 ký tự')
      }

      await authAPI.register({
        name: formData.username,
        email: formData.email,
        password: formData.password
      })

      // Try logging in instantly after registering
      const loginRes = await authAPI.login(formData.email, formData.password)
      if (loginRes.success && loginRes.data?.token) {
        localStorage.setItem('token', loginRes.data.token)
        localStorage.setItem('user', JSON.stringify(loginRes.data.user || {}))
        document.cookie = `token=${loginRes.data.token}; path=/; max-age=86400; SameSite=Lax`
        window.location.href = '/dashboard'
      } else {
        router.push('/auth/login?registered=true')
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.message || err.message || 'Đăng ký thất bại. Vui lòng thử lại.'
      if (errorMsg.includes('password') || errorMsg.includes('Password')) {
        setPasswordError(errorMsg.replace('password:', '').replace('Validation failed:', '').trim())
      } else {
        setError(errorMsg)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div 
      className="min-h-screen flex items-center justify-center p-4 font-sans text-white"
      style={{ background: 'radial-gradient(circle at 70% 50%, #1a1b3a 0%, #0a0b1e 60%)' }}
    >
      <main className="w-full max-w-lg">
        <section 
          className="rounded-[2.5rem] p-8 md:p-12 relative overflow-hidden"
          style={{
            backgroundColor: 'rgba(19, 22, 42, 0.8)',
            backdropFilter: 'blur(10px)',
            border: '1px solid #1f2442',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
          }}
        >
          <header className="text-center mb-10">
            <h1 className="text-4xl font-bold tracking-tight mb-2 text-[#6366f1]">Kepiter</h1>
            <p className="text-[#8e9aaf] text-sm md:text-base">Quản lý tài chính thông minh với AI</p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/50 rounded-xl text-red-400 text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#d1d5db] mb-2" htmlFor="username">Tên người dùng</label>
              <input 
                id="username" 
                name="username" 
                type="text"
                placeholder="username123"
                value={formData.username}
                onChange={e => setFormData({...formData, username: e.target.value})}
                required
                className="w-full bg-[#1a1d36] border border-[#1f2442] rounded-xl py-4 px-5 text-white placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#6366f1] focus:border-[#6366f1] transition-all"
              />
              <p className="text-xs text-[#64748b] mt-2">Chỉ được chứa chữ cái, số và dấu gạch dưới</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#d1d5db] mb-2" htmlFor="email">Email</label>
              <input 
                id="email" 
                name="email" 
                type="email"
                placeholder="email@example.com"
                value={formData.email}
                onChange={e => setFormData({...formData, email: e.target.value})}
                required
                className="w-full bg-[#1a1d36] border border-[#1f2442] rounded-xl py-4 px-5 text-white placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#6366f1] focus:border-[#6366f1] transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#d1d5db] mb-2" htmlFor="password">Mật khẩu</label>
              <input 
                id="password" 
                name="password" 
                type="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={e => setFormData({...formData, password: e.target.value})}
                required
                className={`w-full bg-[#1a1d36] border ${passwordError ? 'border-red-500' : 'border-[#1f2442]'} rounded-xl py-4 px-5 text-white placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#6366f1] focus:border-[#6366f1] transition-all`}
              />
              {passwordError ? (
                <p className="text-xs text-red-500 mt-2">{passwordError}</p>
              ) : (
                <p className="text-xs text-[#64748b] mt-2">Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số</p>
              )}
            </div>

            <div className="pt-4">
              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-4 rounded-2xl text-white font-semibold text-lg flex items-center justify-center gap-2 hover:shadow-[0_6px_24px_rgba(99,102,241,0.6)] transition-all duration-200"
                style={{
                  background: 'linear-gradient(135deg, #6366f1 0%, #7c3aed 100%)',
                  boxShadow: '0 4px 20px rgba(99, 102, 241, 0.4)',
                  transform: loading ? 'translateY(1px)' : 'none',
                  opacity: loading ? 0.8 : 1
                }}
              >
                {loading && <Loader2 className="w-5 h-5 animate-spin" />}
                {loading ? 'Đang xử lý...' : 'Đăng ký'}
              </button>
            </div>

            <div className="text-center pt-4">
              <Link href="/auth/login" className="text-sm text-[#8e9aaf] hover:text-[#6366f1] transition-colors">
                Đã có tài khoản? <span className="text-white font-medium">Đăng nhập</span>
              </Link>
            </div>
          </form>
        </section>
      </main>

      <div className="fixed bottom-6 right-6">
        <button aria-label="Help" className="w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white/60 transition-colors">
          <span className="text-sm font-bold">?</span>
        </button>
      </div>
    </div>
  )
}
