import axios from 'axios'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'
const BRAIN_URL = process.env.NEXT_PUBLIC_BRAIN_URL || 'http://localhost:4001'

// Create axios instance with default config
const api = axios.create({
  baseURL: API_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add request interceptor to include auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Add response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized - redirect to login
      localStorage.removeItem('token')
      window.location.href = '/auth/login'
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  login: async (email: string, password: string) => {
    const response = await api.post('/api/auth/login', { email, password })
    return response.data
  },
  
  register: async (userData: {
    email: string
    password: string
    name: string
  }) => {
    const response = await api.post('/api/auth/register', userData)
    return response.data
  },
  
  logout: async () => {
    const response = await api.post('/api/auth/logout')
    return response.data
  },
  
  getProfile: async () => {
    const response = await api.get('/api/auth/me')
    return response.data
  },

  updateProfile: async (data: { name?: string; avatar?: string; currency?: string }) => {
    const response = await api.put('/api/auth/me', data)
    return response.data
  },

  verifyToken: async () => {
    const response = await api.get('/api/auth/verify')
    return response.data
  },
}

// Transactions API
export const transactionsAPI = {
  getAll: async (params?: {
    page?: number
    limit?: number
    category?: string
    type?: string
  }) => {
    const response = await api.get('/api/transactions', { params })
    return response.data
  },
  
  getById: async (id: string) => {
    const response = await api.get(`/api/transactions/${id}`)
    return response.data
  },
  
  create: async (transactionData: {
    type: 'INCOME' | 'EXPENSE'
    amount: number
    description: string
    categoryId: string
    date: string
  }) => {
    const response = await api.post('/api/transactions', transactionData)
    return response.data
  },
  
  update: async (id: string, transactionData: Partial<{
    type: 'INCOME' | 'EXPENSE'
    amount: number
    description: string
    categoryId: string
    date: string
  }>) => {
    const response = await api.put(`/api/transactions/${id}`, transactionData)
    return response.data
  },
  
  delete: async (id: string) => {
    const response = await api.delete(`/api/transactions/${id}`)
    return response.data
  },
  
  parseText: async (text: string) => {
    const response = await api.post('/api/transactions/parse', { text })
    return response.data
  },
}

// Categories API
export const categoriesAPI = {
  getAll: async () => {
    const response = await api.get('/api/categories')
    return response.data
  },
  
  create: async (categoryData: {
    name: string
    type: 'INCOME' | 'EXPENSE'
    color?: string
    icon?: string
  }) => {
    const response = await api.post('/api/categories', categoryData)
    return response.data
  },
  
  update: async (id: string, categoryData: Partial<{
    name: string
    type: 'INCOME' | 'EXPENSE'
    color: string
    icon: string
  }>) => {
    const response = await api.put(`/api/categories/${id}`, categoryData)
    return response.data
  },
  
  delete: async (id: string) => {
    const response = await api.delete(`/api/categories/${id}`)
    return response.data
  },
}

// AI Chat API
export const aiAPI = {
  chat: async (message: string, conversationId?: string, history?: any[]) => {
    const response = await api.post('/api/ai/chat', {
      message,
      conversationId,
      history,
    })
    return response.data
  },
  
  getChatHistory: async (conversationId?: string, limit?: number) => {
    const params = new URLSearchParams()
    if (conversationId) params.append('conversationId', conversationId)
    if (limit) params.append('limit', limit.toString())
    
    const response = await api.get(`/api/ai/chat/history?${params}`)
    return response.data
  },
  
  getPredictions: async () => {
    const response = await api.get('/api/ai/predictions')
    return response.data
  },
  
  generatePredictions: async (categories?: string[], months?: number) => {
    const response = await api.post('/api/ai/predictions/generate', {
      categories,
      months,
    })
    return response.data
  },
}

// Invoices API
export const invoicesAPI = {
  getAll: async () => {
    const response = await api.get('/api/invoices')
    return response.data
  },
  
  getById: async (id: string) => {
    const response = await api.get(`/api/invoices/${id}`)
    return response.data
  },
  
  upload: async (file: File) => {
    const formData = new FormData()
    formData.append('image', file)
    
    const response = await api.post('/api/invoices/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  },
  
  parseImage: async (imageUrl: string) => {
    const response = await api.post('/api/invoices/parse', { imageUrl })
    return response.data
  },
}

// Stats API
export const statsAPI = {
  getOverview: async (period?: string) => {
    const params = period ? { period } : {}
    const response = await api.get('/api/stats/overview', { params })
    return response.data
  },
  
  getSpendingByCategory: async (period?: string) => {
    const params = period ? { period } : {}
    const response = await api.get('/api/stats/category-breakdown', { params })
    return response.data
  },
  
  getSpendingTrend: async (period?: string) => {
    const params = period ? { period } : {}
    const response = await api.get('/api/stats/trend', { params })
    return response.data
  },
}

export default api
