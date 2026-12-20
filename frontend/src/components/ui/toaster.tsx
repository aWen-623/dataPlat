import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '@/components/ui/toast'
import { useToast } from '@/components/ui/use-toast'

/**
 * Toast 渲染容器
 *
 * `@/components/ui/use-toast` 中的 `toast()` 是一个模块级函数，只有在某个组件
 * 调用 `useToast()` 之后才会拿到真正的状态更新函数。此前项目里没有任何组件
 * 挂载 Toaster，导致所有 `toast({...})` 调用只输出一条 console.warn，
 * 用户界面上看不到任何成功/失败提示。这里提供统一容器，并在 Layout 中挂载一次。
 */
export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(({ id, title, description, variant }) => (
        <Toast key={id} variant={variant ?? 'default'}>
          <div className="grid gap-1">
            {title ? <ToastTitle>{title}</ToastTitle> : null}
            {description ? <ToastDescription>{description}</ToastDescription> : null}
          </div>
          <ToastClose />
        </Toast>
      ))}
      <ToastViewport />
    </ToastProvider>
  )
}