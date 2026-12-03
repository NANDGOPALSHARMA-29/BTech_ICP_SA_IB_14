import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import AdminRoute from './components/AdminRoute';
import ProtectedRoute from './components/ProtectedRoute';
import SidebarLayout from './components/SidebarLayout';
import { AgentProvider } from './context/AgentContext';
import { AuthProvider } from './context/AuthContext';
import Admin from './pages/Admin';
import Allowlist from './pages/Allowlist';
import Dashboard from './pages/Dashboard';
import Devices from './pages/Devices';
import FocusSession from './pages/FocusSession';
import Insights from './pages/Insights';
import Landing from './pages/Landing';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import Schedules from './pages/Schedules';
import Settings from './pages/Settings';
import Signup from './pages/Signup';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AgentProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: '#FFFFFF',
                color: '#0F172A',
                border: '1px solid #E2E8F0',
                borderRadius: '12px',
                fontSize: '14px',
              },
            }}
          />

          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />

            {/* Authenticated Routes */}
            <Route element={<ProtectedRoute />}>
              {/* Full-screen Deep Indigo Focus Session */}
              <Route path="/focus" element={<FocusSession />} />

              {/* Role-Aware Sidebar Layout */}
              <Route element={<SidebarLayout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/schedules" element={<Schedules />} />
                <Route path="/allowlist" element={<Allowlist />} />
                <Route path="/devices" element={<Devices />} />
                <Route path="/insights" element={<Insights />} />
                <Route path="/settings" element={<Settings />} />

                {/* Convenience aliases */}
                <Route
                  path="/allowlists"
                  element={<Navigate to="/allowlist" replace />}
                />
                <Route
                  path="/pair"
                  element={<Navigate to="/devices" replace />}
                />

                {/* Admin-Only Routes */}
                <Route element={<AdminRoute />}>
                  <Route path="/admin" element={<Admin />} />
                </Route>
              </Route>
            </Route>

            {/* 404 Catch-All */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AgentProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
