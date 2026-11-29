import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/src/context/AuthContext';
import { AdminRoute, ProtectedRoute } from '@/src/components/ProtectedRoute';
import { LandingPage } from '@/src/pages/LandingPage';
import {
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SignupPage,
} from '@/src/pages/AuthPages';
import { DashboardOverview } from '@/src/pages/DashboardOverview';
import { UploadImagePage } from '@/src/pages/UploadImagePage';
import { MyImagesPage } from '@/src/pages/MyImagesPage';
import { AccountSettingsPage } from '@/src/pages/AccountSettingsPage';
import { PublicImagePage } from '@/src/pages/PublicImagePage';
import { AdminDashboard } from '@/src/pages/AdminDashboard';
import { SetupGuidePage } from '@/src/pages/SetupGuidePage';

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-zinc-200 rounded-2xl p-8 text-center space-y-4">
        <p className="font-mono text-xs font-semibold text-zinc-500">404</p>
        <h1 className="font-display text-2xl font-bold text-zinc-900">Page not found</h1>
        <p className="text-sm text-zinc-600">
          The page you requested does not exist or has been moved.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/setup" element={<SetupGuidePage />} />

          {/* Public Shareable Image Viewing Page */}
          <Route path="/i/:imageId" element={<PublicImagePage />} />

          {/* Protected User Dashboard */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardOverview />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/upload"
            element={
              <ProtectedRoute>
                <UploadImagePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/images"
            element={
              <ProtectedRoute>
                <MyImagesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/settings"
            element={
              <ProtectedRoute>
                <AccountSettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Role-Protected Admin Panel */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
