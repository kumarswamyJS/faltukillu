import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import LoginPage from './pages/LoginPage';
import CitizenOverviewPage from './pages/citizen/CitizenOverviewPage';
import CitizenReportPage from './pages/citizen/CitizenReportPage';
import CitizenComplaintsPage from './pages/citizen/CitizenComplaintsPage';
import CitizenAnalyticsPage from './pages/citizen/CitizenAnalyticsPage';
import CitizenNotificationsPage from './pages/citizen/CitizenNotificationsPage';
import CitizenProfilePage from './pages/citizen/CitizenProfilePage';
import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import AdminComplaintsPage from './pages/admin/AdminComplaintsPage';
import AdminMapHotspotsPage from './pages/admin/AdminMapHotspotsPage';
import AdminDepartmentsPage from './pages/admin/AdminDepartmentsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f3f7f9] flex items-center justify-center gap-2 text-sm text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#0f7686]" />
        <span>Loading Davangere Civic Portal...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  if (user.role === 'official') {
    return (
      <Routes>
        <Route path="/admin/dashboard" element={<AdminOverviewPage />} />
        <Route path="/admin/complaints" element={<AdminComplaintsPage />} />
        <Route
          path="/admin/map-analytics"
          element={<AdminMapHotspotsPage title="Map & Analytics" />}
        />
        <Route
          path="/admin/hotspots"
          element={<AdminMapHotspotsPage title="Hotspot Analysis" />}
        />
        <Route path="/admin/departments" element={<AdminDepartmentsPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/reports" element={<AdminReportsPage />} />
        <Route path="/admin/settings" element={<AdminSettingsPage />} />
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/citizen/dashboard" element={<CitizenOverviewPage />} />
      <Route path="/citizen/report" element={<CitizenReportPage />} />
      <Route path="/citizen/my-complaints" element={<CitizenComplaintsPage mode="list" />} />
      <Route path="/citizen/track" element={<CitizenComplaintsPage mode="track" />} />
      <Route path="/citizen/analytics" element={<CitizenAnalyticsPage />} />
      <Route path="/citizen/notifications" element={<CitizenNotificationsPage />} />
      <Route path="/citizen/profile" element={<CitizenProfilePage />} />
      <Route path="*" element={<Navigate to="/citizen/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
