import { useState } from 'react';
import { Check, Copy, Database, Lock, ShieldCheck, Terminal } from 'lucide-react';
import { Navbar } from '@/src/components/Navbar';
import { Footer } from '@/src/components/Footer';
import { isSupabaseConfigured } from '@/src/lib/supabase';
import schemaSql from '@/supabase/schema.sql?raw';

const ENV_TEMPLATE = `VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-public-publishable-or-anon-key`;

const ADMIN_PROMOTE_SQL = `SELECT public.promote_user_to_super_admin('your-admin@example.com');`;

export function SetupGuidePage() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-900">
      <Navbar />

      <main className="flex-1 max-w-[960px] w-full mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div>
          <p className="text-sm font-medium text-indigo-600 mb-2">Backend Integration</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-zinc-900">
            Supabase Schema, Storage &amp; Admin Initialization
          </h1>
          <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
            PIXORA stores user accounts in Supabase Auth, metadata in PostgreSQL with Row Level
            Security, and image binaries in a private Supabase Storage bucket.
          </p>
        </div>

        {/* Status Card */}
        <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Frontend Connection Status</h2>
            <p className="mt-1 text-xs text-zinc-600">
              {isSupabaseConfigured
                ? 'Your Supabase URL and public publishable/anon key are configured. Shareable links and QR codes automatically use your active preview origin or canonical Vercel production domain.'
                : 'Supabase URL or publishable/anon key is currently unset. Add them to your environment to enable auth, uploads, and dashboards.'}
            </p>
          </div>
          <span
            className={`text-xs font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap ${
              isSupabaseConfigured
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {isSupabaseConfigured ? 'Configured' : 'Credentials Required'}
          </span>
        </div>

        {/* Architecture Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-zinc-200 rounded-xl p-5">
            <Database className="w-5 h-5 text-indigo-600 mb-3" />
            <h3 className="text-sm font-semibold text-zinc-900">1. Required Tables</h3>
            <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
              <code className="font-mono text-zinc-800">public.profiles</code> (id, display_name,
              role, is_suspended, timestamps) and{' '}
              <code className="font-mono text-zinc-800">public.images</code> (id, short_code,
              user_id, storage_path, mime_type, file_size, is_public).
            </p>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-5">
            <Lock className="w-5 h-5 text-indigo-600 mb-3" />
            <h3 className="text-sm font-semibold text-zinc-900">2. Private Storage Bucket</h3>
            <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
              Bucket <code className="font-mono text-zinc-800">pixora-images</code> is created as
              private (<code className="font-mono">public = false</code>), 10 MB limit, restricted
              to JPEG, PNG, and WebP. Public pages resolve scoped signed URLs via RLS.
            </p>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-5">
            <ShieldCheck className="w-5 h-5 text-indigo-600 mb-3" />
            <h3 className="text-sm font-semibold text-zinc-900">3. RLS &amp; Role Guards</h3>
            <p className="mt-1.5 text-xs text-zinc-600 leading-relaxed">
              Database triggers block users from elevating their own roles. Admin operations execute
              via server-side PostgreSQL <code className="font-mono">SECURITY DEFINER</code> RPCs.
            </p>
          </div>
        </div>

        {/* Step 1: SQL Script */}
        <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-zinc-900">
                Step 1: Apply the SQL Setup Script
              </h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                Copy and run this script inside your Supabase Project SQL Editor (source:{' '}
                <code className="font-mono">supabase/schema.sql</code>).
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('schema', schemaSql)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-800 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-lg whitespace-nowrap shrink-0"
            >
              {copiedKey === 'schema' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'schema' ? 'SQL Copied' : 'Copy Complete SQL'}</span>
            </button>
          </div>
          <pre className="p-4 rounded-lg bg-zinc-950 text-zinc-100 text-xs font-mono overflow-x-auto max-h-80 overflow-y-auto">
            {schemaSql}
          </pre>
        </section>

        {/* Step 2: Env Vars */}
        <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-zinc-900">
              Step 2: Configure Environment Variables
            </h2>
            <button
              type="button"
              onClick={() => copyText('env', ENV_TEMPLATE)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-800 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-lg"
            >
              {copiedKey === 'env' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'env' ? 'Copied' : 'Copy Template'}</span>
            </button>
          </div>
          <p className="text-xs text-zinc-600">
            Supports <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> or{' '}
            <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>. Never place your{' '}
            <code className="font-mono">service_role</code> key in any frontend variable. Shareable
            links and QR codes resolve dynamically from the active browser origin in dev/preview and
            from your canonical Vercel domain in production.
          </p>
          <pre className="p-4 rounded-lg bg-zinc-950 text-zinc-100 text-xs font-mono overflow-x-auto">
            {ENV_TEMPLATE}
          </pre>
        </section>

        {/* Step 3: Initial Super Admin */}
        <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-indigo-600" />
              <h2 className="font-display text-lg font-semibold text-zinc-900">
                Step 3: Assign Initial Super Administrator
              </h2>
            </div>
            <button
              type="button"
              onClick={() => copyText('admin', ADMIN_PROMOTE_SQL)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-800 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-lg"
            >
              {copiedKey === 'admin' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'admin' ? 'Copied' : 'Copy SQL'}</span>
            </button>
          </div>
          <p className="text-xs text-zinc-600 leading-relaxed">
            PIXORA never promotes the first registered user automatically. First register your account
            through the standard Sign Up page, then run this SQL command directly inside the Supabase
            SQL Editor (this procedure is revoked from browser clients):
          </p>
          <pre className="p-4 rounded-lg bg-zinc-950 text-zinc-100 text-xs font-mono overflow-x-auto">
            {ADMIN_PROMOTE_SQL}
          </pre>
        </section>
      </main>

      <Footer />
    </div>
  );
}
