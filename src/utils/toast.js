import { reactive } from 'vue'

// App-wide toast notifications. Use this.$toast.success('Saved') in components
// (registered in main.js) or import { toast } from '@/utils/toast'.
export const toastState = reactive({ items: [] })

let nextId = 1

function push(type, message, timeout) {
  const id = nextId++
  toastState.items.push({ id, type, message: String(message || '') })
  // Cap the stack so a burst of errors doesn't fill the screen
  if (toastState.items.length > 4) toastState.items.shift()
  if (timeout) setTimeout(() => dismiss(id), timeout)
  return id
}

export function dismiss(id) {
  const i = toastState.items.findIndex(t => t.id === id)
  if (i !== -1) toastState.items.splice(i, 1)
}

// Turns an axios error into something readable
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const data = error && error.response && error.response.data
  if (typeof data === 'string' && data.trim()) return data
  if (data && typeof data.message === 'string') return data.message
  if (error && error.message && !error.response) return error.message
  return fallback
}

export const toast = {
  success: (message, timeout = 3500) => push('success', message, timeout),
  info: (message, timeout = 3500) => push('info', message, timeout),
  error: (messageOrError, timeout = 6000) =>
    push('error', typeof messageOrError === 'string' ? messageOrError : errorMessage(messageOrError), timeout)
}
