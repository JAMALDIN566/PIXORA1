import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');

  const pickEnv = (...keys: string[]): string => {
    for (const key of keys) {
      const raw = env[key] ?? process.env[key];
      if (typeof raw === 'string') {
        const cleaned = raw.trim().replace(/^['"]+|['"]+$/g, '');
        if (cleaned) return cleaned;
      }
    }
    return '';
  };

  const rawSupabaseUrl = pickEnv(
    'VITE_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_URL',
    'VITE_SUPABASE_PROJECT_URL',
    'SUPABASE_PROJECT_URL',
  );

  const supabaseUrl = rawSupabaseUrl
    ? /^https?:\/\//i.test(rawSupabaseUrl)
      ? rawSupabaseUrl.replace(/\/+$/, '')
      : /^[a-z0-9-]+$/i.test(rawSupabaseUrl)
        ? `https://${rawSupabaseUrl}.supabase.co`
        : `https://${rawSupabaseUrl.replace(/\/+$/, '')}`
    : '';

  const supabasePublishableKey = pickEnv(
    'VITE_SUPABASE_ANON_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
    'SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_PUBLISHABLE_DEFAULT_KEY',
    'VITE_SUPABASE_KEY',
    'VITE_SUPABASE_API_KEY',
    'SUPABASE_KEY',
    'SUPABASE_API_KEY',
  );

  const vercelEnv = pickEnv('VERCEL_ENV');
  const vercelProdUrl = pickEnv('VERCEL_PROJECT_PRODUCTION_URL');
  const vercelUrl = pickEnv('VERCEL_URL');

  return {
    define: {
      __PIXORA_SUPABASE_URL__: JSON.stringify(supabaseUrl),
      __PIXORA_SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(supabasePublishableKey),
      __PIXORA_VERCEL_ENV__: JSON.stringify(vercelEnv),
      __PIXORA_VERCEL_PROD_URL__: JSON.stringify(vercelProdUrl),
      __PIXORA_VERCEL_URL__: JSON.stringify(vercelUrl),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
