import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ loading: true, user: null, org: null })
  const [config, setConfig] = useState({ googleClientId: null, demoMode: false })

  useEffect(() => {
    api('/config').then(setConfig).catch(() => {})
    api('/auth/me')
      .then((d) => setSession({ loading: false, ...d }))
      .catch(() => setSession({ loading: false, user: null, org: null }))
  }, [])

  const signedIn = useCallback((d) => setSession({ loading: false, user: d.user, org: d.org }), [])

  const value = {
    ...session,
    config,
    login: async (email, password) => signedIn(await api('/auth/login', { method: 'POST', body: { email, password } })),
    register: async (form) => signedIn(await api('/auth/register', { method: 'POST', body: form })),
    google: async (credential, extra = {}) => signedIn(await api('/auth/google', { method: 'POST', body: { credential, ...extra } })),
    logout: async () => {
      await api('/auth/logout', { method: 'POST' }).catch(() => {})
      setSession({ loading: false, user: null, org: null })
    },
    refresh: async () => signedIn(await api('/auth/me')),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

export const can = (user, action) => {
  const r = user?.role
  if (action === 'edit') return r === 'admin' || r === 'editor'
  if (action === 'admin') return r === 'admin'
  if (action === 'signoff') return r === 'admin' || r === 'verifier'
  return false
}

export const ROLE_LABELS = { admin: 'Admin', editor: 'Editor', verifier: 'Verifier' }
