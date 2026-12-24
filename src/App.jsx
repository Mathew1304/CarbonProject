import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, can, useAuth } from './auth.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import AppShell from './pages/AppShell.jsx'
import Dashboard from './components/Dashboard.jsx'
import DataEntry from './components/DataEntry.jsx'
import AuditTrail from './components/AuditTrail.jsx'
import Report from './components/Report.jsx'
import Users from './components/Users.jsx'
import Settings from './components/Settings.jsx'
import Account from './components/Account.jsx'

function RequireAuth({ children, role }) {
  const { loading, user } = useAuth()
  const loc = useLocation()
  if (loading) return <p className="loading">Loading…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  if (role && !can(user, role)) return <Navigate to="/app" replace />
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/app"
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="data" element={<DataEntry />} />
            <Route path="audit" element={<AuditTrail />} />
            <Route path="report" element={<Report />} />
            <Route path="account" element={<Account />} />
            <Route
              path="users"
              element={
                <RequireAuth role="admin">
                  <Users />
                </RequireAuth>
              }
            />
            <Route
              path="settings"
              element={
                <RequireAuth role="admin">
                  <Settings />
                </RequireAuth>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
