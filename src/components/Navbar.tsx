import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { useAuth } from '@/src/context/AuthContext';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, profile } = useAuth();
  const location = useLocation();
  const isHome = location.pathname === '/';

  const handleAnchor = (sectionId: string) => {
    setMobileOpen(false);
    if (!isHome) return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand wordmark */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-md"
        >
          <BrandMark className="w-6 h-6 shrink-0" />
          <span className="font-display">PIXORA</span>
        </Link>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
          <Link
            to="/"
            onClick={() => handleAnchor('top')}
            className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Home
          </Link>
          <a
            href="/#features"
            onClick={(e) => {
              if (isHome) {
                e.preventDefault();
                handleAnchor('features');
              }
            }}
            className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Features
          </a>
          <a
            href="/#how-it-works"
            onClick={(e) => {
              if (isHome) {
                e.preventDefault();
                handleAnchor('how-it-works');
              }
            }}
            className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 py-1"
          >
            How It Works
          </a>
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 py-1"
              >
                Dashboard
              </Link>
              {(profile?.role === 'admin' || profile?.role === 'super_admin') && (
                <Link
                  to="/admin"
                  className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 py-1"
                >
                  Admin
                </Link>
              )}
            </>
          ) : (
            <Link
              to="/login"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Sign In
            </Link>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <Link
              to="/dashboard/upload"
              className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            >
              Upload Image
            </Link>
          ) : (
            <Link
              to="/signup"
              className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            >
              Create Account
            </Link>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-zinc-700 hover:bg-zinc-100 transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-2">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Home
          </Link>
          <a
            href="/#features"
            onClick={() => setMobileOpen(false)}
            className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Features
          </a>
          <a
            href="/#how-it-works"
            onClick={() => setMobileOpen(false)}
            className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            How It Works
          </a>
          {user ? (
            <>
              <Link
                to="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Dashboard
              </Link>
              {(profile?.role === 'admin' || profile?.role === 'super_admin') && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Admin Console
                </Link>
              )}
              <Link
                to="/dashboard/upload"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center min-h-[44px] px-4 mt-2 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
              >
                Upload Image
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="flex items-center min-h-[44px] px-3 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center min-h-[44px] px-4 mt-2 rounded-lg text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800"
              >
                Create Account
              </Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
