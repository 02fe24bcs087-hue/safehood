import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LangProvider } from './context/LangContext';
import { ToastProvider } from './context/ToastContext';
import { ACTIVE_PANEL } from './utils/panelConfig';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import ComplaintDetailPage from './pages/ComplaintDetailPage';
import MapViewPage from './pages/MapViewPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';

// User Panel Pages
import UserDashboard from './pages/UserDashboard';
import UserReportIssuePage from './pages/UserReportIssuePage';
import UserMyReportsPage from './pages/UserMyReportsPage';

// Admin Panel Pages
import AdminDashboard from './pages/AdminDashboard';
import AdminComplaintsPage from './pages/AdminComplaintsPage';
import AdminWorkersPage from './pages/AdminWorkersPage';
import AdminTeamsPage from './pages/AdminTeamsPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminAnalyticsPage from './pages/AdminAnalyticsPage';

// Management (Worker) Panel Pages
import ManagementDashboard from './pages/ManagementDashboard';
import ManagementTasksPage from './pages/ManagementTasksPage';
import ManagementCompletedPage from './pages/ManagementCompletedPage';

function Guarded({ children }) {
  return (
    <ProtectedRoute
      allowedRole={ACTIVE_PANEL.role}
      panelName={ACTIVE_PANEL.defaultTitle}
    >
      {children}
    </ProtectedRoute>
  );
}

export default function App() {
  const key = ACTIVE_PANEL.key;

  return (
    <ToastProvider>
      <AuthProvider>
        <LangProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              {key === 'user' && (
                <>
                  <Route path="/" element={<Guarded><UserDashboard /></Guarded>} />
                  <Route path="/report" element={<Guarded><UserReportIssuePage /></Guarded>} />
                  <Route path="/reports" element={<Guarded><UserMyReportsPage /></Guarded>} />
                  <Route path="/map" element={<Guarded><MapViewPage /></Guarded>} />
                </>
              )}

              {key === 'admin' && (
                <>
                  <Route path="/" element={<Guarded><AdminDashboard /></Guarded>} />
                  <Route path="/complaints" element={<Guarded><AdminComplaintsPage /></Guarded>} />
                  <Route path="/workers" element={<Guarded><AdminWorkersPage /></Guarded>} />
                  <Route path="/teams" element={<Guarded><AdminTeamsPage /></Guarded>} />
                  <Route path="/users" element={<Guarded><AdminUsersPage /></Guarded>} />
                  <Route path="/analytics" element={<Guarded><AdminAnalyticsPage /></Guarded>} />
                </>
              )}

              {key === 'management' && (
                <>
                  <Route path="/" element={<Guarded><ManagementDashboard /></Guarded>} />
                  <Route path="/tasks" element={<Guarded><ManagementTasksPage /></Guarded>} />
                  <Route path="/map" element={<Guarded><MapViewPage /></Guarded>} />
                  <Route path="/completed" element={<Guarded><ManagementCompletedPage /></Guarded>} />
                </>
              )}

              <Route path="/complaints/:id" element={<Guarded><ComplaintDetailPage /></Guarded>} />
              <Route path="/notifications" element={<Guarded><NotificationsPage /></Guarded>} />
              <Route path="/profile" element={<Guarded><ProfileSettingsPage /></Guarded>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </LangProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
