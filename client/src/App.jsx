import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AdminRoute from './components/AdminRoute';
import ProtectedRoute from './components/ProtectedRoute';
import SidebarLayout from './components/SidebarLayout';
import { AgentProvider } from './context/AgentContext';
import { AuthProvider } from './context/AuthContext';
import DashboardPlaceholder from './pages/DashboardPlaceholder';
import Landing from './pages/Landing';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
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

            {/* Authenticated Routes with Role-Aware Sidebar Layout */}
            <Route element={<ProtectedRoute />}>
              <Route element={<SidebarLayout />}>
                <Route
                  path="/dashboard"
                  element={<DashboardPlaceholder title="Dashboard" />}
                />
                <Route
                  path="/focus"
                  element={<DashboardPlaceholder title="Focus Session" />}
                />
                <Route
                  path="/allowlists"
                  element={<DashboardPlaceholder title="Allowlists" />}
                />
                <Route
                  path="/pair"
                  element={<DashboardPlaceholder title="Pair Desktop Agent" />}
                />

                {/* Admin-Only Routes */}
                <Route element={<AdminRoute />}>
                  <Route
                    path="/admin"
                    element={<DashboardPlaceholder title="Admin Console" />}
                  />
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
