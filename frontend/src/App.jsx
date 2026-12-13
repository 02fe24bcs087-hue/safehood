import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LangProvider } from './context/LangContext';
import { ToastProvider } from './context/ToastContext';
import { ACTIVE_PANEL } from './utils/panelConfig';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import SkeletonCard from './components/SkeletonCard';

// Code-split interior pages so Login opens fast without downloading Map/Charts upfront
const ComplaintDetailPage = lazy(() => import('./pages/ComplaintDetailPage'));
const MapViewPage = lazy(() => import('./pages/MapViewPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const ProfileSettingsPage = lazy(() => import('./pages/ProfileSettingsPage'));

// User Panel Pages
const UserDashboard = lazy(() => import('./pages/UserDashboard'));
const UserReportIssuePage = lazy(() => import('./pages/UserReportIssuePage'));
const UserMyReportsPage = lazy(() => import('./pages/UserMyReportsPage'));

// Admin Panel Pages
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminComplaintsPage = lazy(() => import('./pages/AdminComplaintsPage'));
const AdminWorkersPage = lazy(() => import('./pages/AdminWorkersPage'));
const AdminTeamsPage = lazy(() => import('./pages/AdminTeamsPage'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'));
const AdminAnalyticsPage = lazy(() => import('./pages/AdminAnalyticsPage'));

// Management (Worker) Panel Pages
const ManagementDashboard = lazy(() => import('./pages/ManagementDashboard'));
const ManagementTasksPage = lazy(() => import('./pages/ManagementTasksPage'));
const ManagementCompletedPage = lazy(() => import('./pages/ManagementCompletedPage'));

function Guarded({ children }) {
  return (
    <ProtectedRoute
      allowedRole={ACTIVE_PANEL.role}
      panelName={ACTIVE_PANEL.defaultTitle}
    >
      <Suspense fallback={<SkeletonCard count={2} />}>{children}</Suspense>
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
