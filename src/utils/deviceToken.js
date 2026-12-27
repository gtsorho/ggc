// Stores the attendance device token in this browser.
// Storage can be blocked (private mode, strict settings), so every access is guarded;
// the server also keeps an HttpOnly cookie copy as a fallback.
const KEY = 'ggc_device_token'

export function getDeviceToken() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function saveDeviceToken(token) {
  if (!token) return
  try {
    localStorage.setItem(KEY, token)
  } catch {
    /* storage unavailable — the server cookie still identifies this device */
  }
}

export function clearDeviceToken() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
