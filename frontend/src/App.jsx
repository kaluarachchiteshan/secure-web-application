import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { MainLayout } from './layouts/MainLayout';
import { ErrorBoundary } from './components/ErrorBoundary';

/** Code-splits each page into its own chunk. */
const page = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));

const Home = page(() => import('./pages/Home'), 'Home');
const Login = page(() => import('./pages/Login'), 'Login');
const Register = page(() => import('./pages/Register'), 'Register');
const ForgotPassword = page(() => import('./pages/ForgotPassword'), 'ForgotPassword');
const ResetPassword = page(() => import('./pages/ResetPassword'), 'ResetPassword');
const Dashboard = page(() => import('./pages/Dashboard'), 'Dashboard');
const Websites = page(() => import('./pages/Websites'), 'Websites');
const WebsiteDetails = page(() => import('./pages/WebsiteDetails'), 'WebsiteDetails');
const SecurityScanner = page(() => import('./pages/SecurityScanner'), 'SecurityScanner');
const Reports = page(() => import('./pages/Reports'), 'Reports');
const Alerts = page(() => import('./pages/Alerts'), 'Alerts');
const KnowledgeCenter = page(() => import('./pages/KnowledgeCenter'), 'KnowledgeCenter');
const AdminPanel = page(() => import('./pages/AdminPanel'), 'AdminPanel');
const Profile = page(() => import('./pages/Profile'), 'Profile');
const NotFound = page(() => import('./pages/NotFound'), 'NotFound');

const Loader = ({ label = 'Loading...' }) => (
  <div className="min-h-[50vh] flex items-center justify-center font-mono text-xs text-cyber-cyan">{label}</div>
);

const ProtectedRoute = ({ children, admin = false }) => {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader label="Verifying session..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (admin && !isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
};

/** Pages that make no sense once signed in (login, register...). */
const GuestRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
};

const protect = (element, admin) => <ProtectedRoute admin={admin}>{element}</ProtectedRoute>;
const guest = (element) => <GuestRoute>{element}</GuestRoute>;

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <ErrorBoundary>
          <Suspense fallback={<Loader />}>
            <Routes>
              <Route path="/" element={<MainLayout />}>
                <Route index element={<Home />} />
                <Route path="login" element={guest(<Login />)} />
                <Route path="register" element={guest(<Register />)} />
                <Route path="forgot-password" element={guest(<ForgotPassword />)} />
                <Route path="reset-password" element={guest(<ResetPassword />)} />
                <Route path="knowledge" element={<KnowledgeCenter />} />

                <Route path="dashboard" element={protect(<Dashboard />)} />
                <Route path="websites" element={protect(<Websites />)} />
                <Route path="websites/:id" element={protect(<WebsiteDetails />)} />
                <Route path="scanner" element={protect(<SecurityScanner />)} />
                <Route path="reports" element={protect(<Reports />)} />
                <Route path="alerts" element={protect(<Alerts />)} />
                <Route path="profile" element={protect(<Profile />)} />
                <Route path="admin" element={protect(<AdminPanel />, true)} />

                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </AuthProvider>
    </ToastProvider>
  );
}
