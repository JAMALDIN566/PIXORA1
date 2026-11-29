import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, configured, signOut } = useAuth();
  const location = useLocation();

  if (!configured) {
    return <Navigate to="/setup" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-zinc-300 border-t-indigo-600 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-zinc-500">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (profile?.is_suspended) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] px-4">
        <div className="max-w-md w-full bg-white border border-zinc-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-zinc-900">Account Suspended</h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Your account has been restricted by an administrator. Uploads, management, and public
            links associated with this account are disabled.
          </p>
          <button
            type="button"
            onClick={() => signOut()}
            className="w-full py-2.5 px-4 min-h-[44px] text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, configured } = useAuth();
  const location = useLocation();

  if (!configured) {
    return <Navigate to="/setup" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-zinc-300 border-t-indigo-600 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-zinc-500">Checking administrator permissions...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!profile || (profile.role !== 'admin' && profile.role !== 'super_admin')) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
