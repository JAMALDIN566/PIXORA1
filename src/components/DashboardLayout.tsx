import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { useAuth } from '@/src/context/AuthContext';

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  primaryAction?: React.ReactNode;
  children: React.ReactNode;
}

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/upload', label: 'Upload Image', icon: Upload, end: false },
  { to: '/dashboard/images', label: 'My Images', icon: Images, end: false },
  { to: '/dashboard/settings', label: 'Account Settings', icon: Settings, end: false },
];

export function DashboardLayout({
  title,
  subtitle,
  primaryAction,
  children,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const isAdmin = profile?.role === 'admin' || profile?.role === 'super_admin';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-zinc-200">
      <div className="h-16 px-5 flex items-center justify-between border-b border-zinc-200">
        <Link to="/" className="inline-flex items-center gap-2.5 text-base font-bold text-zinc-900">
          <BrandMark className="w-6 h-6" />
          <span className="font-display">PIXORA</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-2 rounded-lg text-zinc-500 hover:bg-zinc-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 min-h-[42px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        {isAdmin && (
          <div className="pt-4 mt-4 border-t border-zinc-100">
            <NavLink
              to="/admin"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 min-h-[42px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-700 hover:text-zinc-900 hover:bg-zinc-50'
                }`
              }
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>Admin Console</span>
            </NavLink>
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-zinc-200 space-y-3">
        <div className="px-2">
          <p className="text-sm font-medium text-zinc-900 truncate">
            {profile?.display_name || user?.email || 'Account'}
          </p>
          <p className="text-xs text-zinc-500 truncate">
            {user?.email} · {profile?.role === 'super_admin' ? 'Super Admin' : profile?.role === 'admin' ? 'Admin' : 'Member'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[42px] rounded-lg text-sm font-medium text-zinc-600 hover:text-red-700 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-zinc-950/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-[270px] max-w-[85vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-zinc-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar navigation"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-700 hover:bg-zinc-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Link to="/dashboard" className="hover:text-zinc-900">
                  Workspace
                </Link>
                <span aria-hidden="true">/</span>
                <span className="text-zinc-800 font-medium truncate">{title}</span>
              </div>
            </div>
          </div>

          {primaryAction && <div className="shrink-0">{primaryAction}</div>}
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 max-w-[1180px] w-full mx-auto">
          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-zinc-600">{subtitle}</p>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
