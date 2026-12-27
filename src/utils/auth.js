import { reactive } from 'vue'
import axios from 'axios'

// The logged-in user ({ id, username, role }), loaded from /api/users/auth.
// This only drives what the UI shows; the server enforces access on every request.
export const authState = reactive({ user: null, loaded: false })

export function getToken() {
  const name = 'token='
  for (let c of document.cookie.split(';')) {
    c = c.trim()
    if (c.indexOf(name) === 0) {
      const value = c.substring(name.length)
      return value && value !== 'null' ? value : ''
    }
  }
  return ''
}

let pending = null

// Loads the current user once (cached). Pass force=true after logging in.
export async function loadUser(force = false) {
  if (authState.loaded && !force) return authState.user
  if (pending && !force) return pending
  const token = getToken()
  if (!token) {
    authState.user = null
    authState.loaded = true
    return null
  }
  pending = axios.get('/api/users/auth', { headers: { Authorization: `Bearer ${token}` } })
    .then(r => r.data)
    .catch(() => null)
    .then(user => {
      authState.user = user
      authState.loaded = true
      pending = null
      return user
    })
  return pending
}

export function clearUser() {
  authState.user = null
  authState.loaded = false
  pending = null
}

export function isAdmin() {
  return !!authState.user && authState.user.role === 'admin'
}

// Where each role lands after login (and when blocked from a page)
export function homeRoute() {
  return isAdmin() ? { name: 'dashboards' } : { name: 'overview' }
}
