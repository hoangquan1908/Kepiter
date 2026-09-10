'use client'

import { useState, useRef, useEffect } from 'react'
import { GlassCard } from '@/components/GlassCard'
import { 
  Send, 
  Sparkles, 
  TrendingUp, 
  PieChart, 
  Calendar, 
  Image as ImageIcon, 
  Upload, 
  X,
  Home,
  History,
  User,
  Check,
  Loader2
} from 'lucide-react'
import Link from 'next/link'
import { aiAPI, invoicesAPI, transactionsAPI, categoriesAPI } from '@/lib/api'

interface Message {
  id: string
  role: 'USER' | 'ASSISTANT' | 'SYSTEM'
  content: string
  suggestedActions?: string[]
  imageUrl?: string
  extractedData?: {
    id?: string
    amount: number
    description: string
    category: string
    date: string
    confidence: number
  }
}

const navItems = [
  { path: '/dashboard', icon: Home, label: 'Trang chủ' },
  { path: '/chat', icon: Sparkles, label: 'AI' },
  { path: '/history', icon: History, label: 'Lịch sử' },
  { path: '/stats', icon: TrendingUp, label: 'Thống kê' },
  { path: '/profile', icon: User, label: 'Cá nhân' },
]

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'SYSTEM',
      content: 'Xin chào! Tôi là trợ lý AI của Kepiter. Tôi giúp bạn trích xuất hóa đơn và phân tích chi tiêu.',
    }
  ])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [categories, setCategories] = useState<any[]>([])
  const [conversationId, setConversationId] = useState<string | undefined>(undefined)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchCategories()
    fetchHistory()
  }, [])

  const fetchHistory = async () => {
    try {
      const savedId = localStorage.getItem('lastConversationId')
      const res = await aiAPI.getChatHistory(savedId || undefined)
      if (res.success && res.data.length > 0) {
        // Find if we have a conversationId in the results
        const lastMsg = res.data[res.data.length - 1]
        if (lastMsg.conversationId) {
          setConversationId(lastMsg.conversationId)
          localStorage.setItem('lastConversationId', lastMsg.conversationId)
        }

        // Map DB messages to UI format
        const historyMsgs = res.data.map((m: any) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          imageUrl: m.imageUrl
        }))
        
        setMessages(prev => [...prev, ...historyMsgs])
      }
    } catch (err) {
      console.error('Failed to fetch chat history:', err)
    }
  }

  const fetchCategories = async () => {
    try {
      const res = await categoriesAPI.getAll()
      if (res.success) setCategories(res.data)
    } catch (err) {
      console.error('Failed to fetch categories:', err)
    }
  }

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleImageUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return
    const file = files[0]
    setSelectedFile(file)
    
    const reader = new FileReader()
    reader.onload = (e) => setImagePreview(e.target?.result as string)
    reader.readAsDataURL(file)
  }

  const handleSend = async () => {
    if (!input.trim() && !selectedFile) return

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'USER',
      content: selectedFile ? `[Đã tải lên: ${selectedFile.name}]` : input,
      imageUrl: imagePreview || undefined
    }

    setMessages(prev => [...prev, userMsg])
    setInput('')
    setIsTyping(true)

    try {
      if (selectedFile) {
        const res = await invoicesAPI.upload(selectedFile)
        console.log('📦 Tải lên thành công, dữ liệu nhận được:', res.data)
        if (res.success) {
          const aiMsg: Message = {
            id: (Date.now() + 1).toString(),
            role: 'ASSISTANT',
            content: `✅ Đã trích xuất hóa đơn:\n- Mô tả: ${res.data.description}\n- Số tiền: ${res.data.amount.toLocaleString()} VND\n- Danh mục: ${res.data.category}\n- Ngày: ${res.data.date || 'Không rõ'}`,
            extractedData: {
              ...res.data,
              date: res.data.date || new Date().toISOString().split('T')[0],
              id: res.data.id
            },
            suggestedActions: ['Lưu giao dịch', 'Chỉnh sửa', 'Hủy']
          }
          setMessages(prev => [...prev, aiMsg])
        } else {
          // Upload/parse thất bại: báo cho người dùng thay vì im lặng.
          setMessages(prev => [...prev, {
            id: (Date.now() + 1).toString(),
            role: 'ASSISTANT',
            content: `⚠️ Không đọc được hóa đơn: ${res.message || 'lỗi không xác định'}`
          }])
        }
      } else {
        const res = await aiAPI.chat(input, conversationId, messages)
        if (res.data?.conversationId && !conversationId) {
          setConversationId(res.data.conversationId)
          localStorage.setItem('lastConversationId', res.data.conversationId)
        }
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: 'ASSISTANT',
          content: res.data?.reply || 'Xin lỗi, không có phản hồi.'
        }
        setMessages(prev => [...prev, aiMsg])
      }
    } catch (error: any) {
      console.error('Chat error:', error)
      // Trước đây lỗi chỉ ghi ra console nên giao diện im lặng, người dùng
      // tưởng trợ lý không trả lời. Nay mọi lỗi đều hiện thành một tin nhắn.
      const detail =
        error?.response?.data?.message ||
        error?.message ||
        'không kết nối được máy chủ'
      setMessages(prev => [...prev, {
        id: (Date.now() + 2).toString(),
        role: 'ASSISTANT',
        content: `⚠️ Đã xảy ra lỗi: ${detail}. Bạn thử lại giúp nhé.`
      }])
    } finally {
      setIsTyping(false)
      setSelectedFile(null)
      setImagePreview(null)
    }
  }

  const handleAction = async (action: string, msg: Message) => {
    if (action === 'Lưu giao dịch' && msg.extractedData) {
      setIsTyping(true)
      try {
        // Send a message to AI to handle the saving through Context
        // Format date and log it
        const dateToSave = msg.extractedData.date || new Date().toISOString()
        console.log('Ngày sẽ lưu:', dateToSave)

        const saveRequest = `Lưu giao dịch này cho tôi: 
        - Mô tả: ${msg.extractedData.description}
        - Số tiền: ${msg.extractedData.amount}
        - Danh mục: ${msg.extractedData.category}
        - Ngày: ${new Date(dateToSave).toISOString()}`

        // Add user request to messages
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'USER',
          content: 'Lưu giao dịch này cho tôi'
        }])

        const res = await aiAPI.chat(saveRequest, conversationId, [...messages, {
          id: Date.now().toString(),
          role: 'USER',
          content: saveRequest
        }])

        if (res.data?.conversationId && !conversationId) {
          setConversationId(res.data.conversationId)
          localStorage.setItem('lastConversationId', res.data.conversationId)
        }

        if (res.success) {
          setMessages(prev => [...prev, {
            id: Date.now().toString(),
            role: 'ASSISTANT',
            content: res.data?.reply || '✅ Đã lưu giao dịch!'
          }])
        }
      } catch (err) {
        console.error(err)
      } finally {
        setIsTyping(false)
      }
    }
  }

  return (
    <div className="min-h-screen flex flex-col pb-20 max-w-screen-xl mx-auto w-full">
      <div className="p-4 pt-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-primary" />
          Trợ lý AI
        </h1>
        <p className="text-muted-foreground text-sm">Gửi ảnh hóa đơn để AI tự động nhập dữ liệu</p>
      </div>

      <GlassCard className="flex-1 mx-4 mb-4 flex flex-col overflow-hidden relative border-glass-border">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map(m => (
            <div key={m.id} className={`flex ${m.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] md:max-w-[70%]`}>
                {m.role === 'SYSTEM' ? (
                  <div className="text-center py-2"><span className="px-3 py-1 bg-muted/30 text-[10px] text-muted-foreground rounded-full border border-glass-border uppercase tracking-wider">{m.content}</span></div>
                ) : (
                  <div className={`p-3 rounded-2xl text-sm leading-relaxed ${m.role === 'USER' ? 'bg-primary text-primary-foreground ml-auto' : 'bg-muted/40 border border-glass-border'}`}>
                    {m.imageUrl && <img src={m.imageUrl} className="w-full rounded-xl mb-3 max-h-48 object-cover border border-white/10" />}
                    <div className="whitespace-pre-wrap">{m.content}</div>
                    
                    {m.suggestedActions && (
                      <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-glass-border">
                        {m.suggestedActions.map(a => (
                          <button 
                            key={a} 
                            onClick={() => handleAction(a, m)}
                            className="px-3 py-1 rounded-full bg-primary/10 hover:bg-primary/20 text-primary text-[10px] font-bold uppercase transition-colors"
                          >
                            {a}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-muted/40 border border-glass-border rounded-2xl px-4 py-3">
                <Loader2 className="w-4 h-4 text-primary animate-spin" />
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-glass-border bg-muted/20 backdrop-blur-md">
          {imagePreview && (
            <div className="mb-3 relative inline-block">
              <img src={imagePreview} className="h-16 rounded-lg border border-glass-border" />
              <button onClick={() => {setSelectedFile(null); setImagePreview(null)}} className="absolute -top-2 -right-2 p-1 bg-expense rounded-full text-white shadow-lg"><X className="w-3 h-3" /></button>
            </div>
          )}
          <div className="flex gap-2">
            <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e.target.files)} />
            <button onClick={() => fileInputRef.current?.click()} className="p-3 bg-muted/30 hover:bg-muted/50 rounded-xl border border-glass-border transition-colors"><ImageIcon className="w-5 h-5 text-muted-foreground" /></button>
            <input 
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              placeholder="Nhập mô tả..." 
              className="flex-1 bg-input-background border border-glass-border rounded-xl px-4 text-sm focus:outline-none focus:border-primary transition-colors" 
            />
            <button onClick={handleSend} disabled={!input.trim() && !selectedFile} className="p-3 bg-primary hover:bg-primary/90 text-white rounded-xl transition-colors shadow-lg shadow-primary/20 disabled:opacity-50"><Send className="w-5 h-5" /></button>
          </div>
        </div>
      </GlassCard>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50">
        <div className="backdrop-blur-xl bg-glass-bg border-t border-glass-border">
          <div className="flex items-center justify-around px-4 py-3 max-w-screen-lg mx-auto">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = item.path === '/chat'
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
