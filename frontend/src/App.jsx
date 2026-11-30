import React, { useContext, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, AuthContext } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import AdminSidebar from './components/AdminSidebar';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';

// Pages
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import Register from './pages/Register';
import AdminRegister from './pages/AdminRegister';
import ChangePassword from './pages/ChangePassword';
import EmployeeDashboard from './pages/EmployeeDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ViewEmployee from './pages/ViewEmployee';
import Profile from './pages/Profile';
import Reports from './pages/Reports';
import Attendance from './pages/Attendance';
import LeaveManagement from './pages/LeaveManagement';
import AuditLogs from './pages/AuditLogs';
import Settings from './pages/Settings';
import BackupRestore from './pages/BackupRestore';
import AIAssistantDrawer from './components/AIAssistantDrawer';

const HomeRedirect = () => {
  const { user, loading } = useContext(AuthContext);

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: '30px',
          height: '30px',
          border: '3px solid rgba(255,255,255,0.1)',
          borderTopColor: 'var(--primary)',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  return <Navigate to="/dashboard" replace />;
};

function AppLayout() {
  const { user } = useContext(AuthContext);
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const authRoutes = ['/login', '/admin-login', '/register', '/admin-register'];
  const showAdminSidebar = user?.role === 'admin' && !authRoutes.includes(location.pathname);

  const routesElement = (
    <Routes>
      {/* Redirect Root Route based on Auth */}
      <Route path="/" element={<HomeRedirect />} />

      {/* Public Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/admin-login" element={<AdminLogin />} />
      <Route path="/register" element={<Register />} />
      <Route path="/admin-register" element={<AdminRegister />} />

      {/* Protected Employee Routes */}
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <EmployeeDashboard />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/change-password" 
        element={
          <ProtectedRoute>
            <ChangePassword />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/profile" 
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/attendance" 
        element={
          <ProtectedRoute>
            <Attendance />
          </ProtectedRoute>
        } 
      />
      <Route 
        path="/leaves" 
        element={
          <ProtectedRoute>
            <LeaveManagement />
          </ProtectedRoute>
        } 
      />

      {/* Protected Admin Routes */}
      <Route 
        path="/admin" 
        element={
          <AdminRoute>
            <AdminDashboard />
          </AdminRoute>
        } 
      />
      <Route 
        path="/admin/employees/:id" 
        element={
          <AdminRoute>
            <ViewEmployee />
          </AdminRoute>
        } 
      />
      <Route 
        path="/reports" 
        element={
          <AdminRoute>
            <Reports />
          </AdminRoute>
        } 
      />
      <Route 
        path="/audit-logs" 
        element={
          <AdminRoute>
            <AuditLogs />
          </AdminRoute>
        } 
      />
      <Route 
        path="/settings" 
        element={
          <AdminRoute>
            <Settings />
          </AdminRoute>
        } 
      />
      <Route 
        path="/backups" 
        element={
          <AdminRoute>
            <BackupRestore />
          </AdminRoute>
        } 
      />

      {/* Fallback Catch All */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );

  return (
    <>
      <Navbar onToggleAdminSidebar={() => setMobileSidebarOpen(prev => !prev)} />
      <AIAssistantDrawer />
      {showAdminSidebar ? (
        <div className="admin-shell">
          <AdminSidebar
            collapsed={sidebarCollapsed}
            setCollapsed={setSidebarCollapsed}
            mobileOpen={mobileSidebarOpen}
            setMobileOpen={setMobileSidebarOpen}
          />
          <main className="admin-main-content">
            {routesElement}
          </main>
        </div>
      ) : (
        routesElement
      )}
    </>
  );
}

function AppContent() {
  return (
    <Router>
      <AppLayout />
    </Router>
  );
}

function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <ToastProvider>
          <AppContent />
        </ToastProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}

export default App;
