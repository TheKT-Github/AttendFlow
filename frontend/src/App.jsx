import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';

// Pages
import LoginPage from './pages/auth/LoginPage';
import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import MyLeavesPage from './pages/employee/MyLeavesPage';
import ManagerDashboard from './pages/manager/ManagerDashboard';
import LeaveApprovalsPage from './pages/manager/LeaveApprovalsPage';
import TeamAvailabilityPage from './pages/manager/TeamAvailabilityPage';
import EscalationCenterPage from './pages/manager/EscalationCenterPage';
import LeaveAnalyticsPage from './pages/manager/LeaveAnalyticsPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import EmployeeManagementPage from './pages/admin/EmployeeManagementPage';
import DepartmentManagementPage from './pages/admin/DepartmentManagementPage';
import PolicyManagementPage from './pages/admin/PolicyManagementPage';
import AuditTrailPage from './pages/admin/AuditTrailPage';
import AccessDeniedPage from './pages/auth/AccessDeniedPage';

// Smart Home Dispatcher based on authenticated role
const HomeRedirect = () => {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  if (user?.role === 'manager') return <Navigate to="/manager" replace />;
  return <Navigate to="/employee" replace />;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth & Access Denied */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<AccessDeniedPage />} />

          {/* Root Redirect */}
          <Route path="/" element={<HomeRedirect />} />

          {/* Protected Application Workspace */}
          <Route element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }>
            {/* Employee Routes */}
            <Route path="/employee" element={
              <ProtectedRoute allowedRoles={['employee']}>
                <EmployeeDashboard />
              </ProtectedRoute>
            } />
            <Route path="/employee/leaves" element={
              <ProtectedRoute allowedRoles={['employee']}>
                <MyLeavesPage />
              </ProtectedRoute>
            } />

            {/* Manager Routes */}
            <Route path="/manager" element={
              <ProtectedRoute allowedRoles={['manager']}>
                <ManagerDashboard />
              </ProtectedRoute>
            } />
            <Route path="/manager/approvals" element={
              <ProtectedRoute allowedRoles={['manager', 'admin']}>
                <LeaveApprovalsPage />
              </ProtectedRoute>
            } />

            {/* Shared Operational Features (All Roles / Manager & Admin) */}
            <Route path="/availability" element={
              <ProtectedRoute allowedRoles={['employee', 'manager', 'admin']}>
                <TeamAvailabilityPage />
              </ProtectedRoute>
            } />
            <Route path="/escalations" element={
              <ProtectedRoute allowedRoles={['manager', 'admin']}>
                <EscalationCenterPage />
              </ProtectedRoute>
            } />
            <Route path="/analytics" element={
              <ProtectedRoute allowedRoles={['manager', 'admin']}>
                <LeaveAnalyticsPage />
              </ProtectedRoute>
            } />

            {/* Admin Routes */}
            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            } />
            <Route path="/admin/employees" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <EmployeeManagementPage />
              </ProtectedRoute>
            } />
            <Route path="/admin/departments" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DepartmentManagementPage />
              </ProtectedRoute>
            } />
            <Route path="/admin/policies" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <PolicyManagementPage />
              </ProtectedRoute>
            } />
            <Route path="/admin/audit" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AuditTrailPage />
              </ProtectedRoute>
            } />
          </Route>

          {/* 404 Fallback */}
          <Route path="*" element={<HomeRedirect />} />
        </Routes>

        <ToastContainer
          position="top-right"
          autoClose={3500}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
          theme="colored"
        />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
