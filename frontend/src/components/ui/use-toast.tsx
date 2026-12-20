import { useState, useCallback } from 'react'

interface ToastOptions {
  title: string
  description?: string
  variant?: 'default' | 'destructive' | 'success'
}

// 简易 toast 实现（无需额外依赖）
let toastFn: ((options: ToastOptions) => void) | null = null

export function toast(options: ToastOptions) {
  if (toastFn) {
    toastFn(options)
  } else {
    console.warn('toast called before useToast initialized:', options)
  }
}

export function useToast() {
  const [toasts, setToasts] = useState<(ToastOptions & { id: number })[]>([])

  const toast = useCallback((options: ToastOptions) => {
    const id = Date.now()
    setToasts((prev) => [...prev, { ...options, id }])
    // 3 秒后自动消失
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3000)
  }, [])

  // Register toast function for standalone use
  toastFn = toast

  return { toast, toasts }
}
