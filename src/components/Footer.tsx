import { Link } from 'react-router-dom';
import { BrandMark } from '@/src/components/BrandMark';

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-8 border-b border-zinc-100">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 text-base font-bold text-zinc-900">
              <BrandMark className="w-5 h-5" />
              <span className="font-display">PIXORA</span>
            </Link>
            <p className="mt-2 text-sm text-zinc-500">Your Image. One Link. One QR.</p>
          </div>

          <nav className="flex flex-wrap items-center gap-6 text-sm text-zinc-600">
            <a href="/#features" className="hover:text-zinc-900 transition-colors whitespace-nowrap">
              Features
            </a>
            <a href="/#how-it-works" className="hover:text-zinc-900 transition-colors whitespace-nowrap">
              How It Works
            </a>
            <Link to="/login" className="hover:text-zinc-900 transition-colors whitespace-nowrap">
              Sign In
            </Link>
            <Link to="/signup" className="hover:text-zinc-900 transition-colors whitespace-nowrap">
              Create Account
            </Link>
            <Link to="/setup" className="hover:text-zinc-900 transition-colors whitespace-nowrap">
              Supabase Setup
            </Link>
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <p>© {new Date().getFullYear()} PIXORA. Images only — JPEG, PNG, and WebP.</p>
          <p>
            Public shareable links can be viewed by anyone who obtains the URL or scans the QR code.
          </p>
        </div>
      </div>
    </footer>
  );
}
