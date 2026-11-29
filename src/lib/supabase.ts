import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnv(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"]+|['"]+$/g, '');
}

function normalizeSupabaseUrl(raw: string): string {
  const cleaned = cleanEnv(raw).replace(/\/+$/, '');
  if (!cleaned) return '';
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  // If user entered only the Supabase project reference ID (e.g. "jyozelzkyonxatciqgar")
  if (/^[a-z0-9-]+$/i.test(cleaned)) {
    return `https://${cleaned}.supabase.co`;
  }
  return `https://${cleaned}`;
}

const rawSupabaseUrl =
  cleanEnv(import.meta.env.VITE_SUPABASE_URL) ||
  cleanEnv(import.meta.env.VITE_SUPABASE_PROJECT_URL) ||
  cleanEnv(typeof __PIXORA_SUPABASE_URL__ !== 'undefined' ? __PIXORA_SUPABASE_URL__ : '');

const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl);

const supabaseAnonKey =
  cleanEnv(import.meta.env.VITE_SUPABASE_ANON_KEY) ||
  cleanEnv(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) ||
  cleanEnv(import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY) ||
  cleanEnv(import.meta.env.VITE_SUPABASE_KEY) ||
  cleanEnv(import.meta.env.VITE_SUPABASE_API_KEY) ||
  cleanEnv(
    typeof __PIXORA_SUPABASE_PUBLISHABLE_KEY__ !== 'undefined'
      ? __PIXORA_SUPABASE_PUBLISHABLE_KEY__
      : ''
  );

export const STORAGE_BUCKET = 'pixora-images';
export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeOrigin(hostOrUrl: string): string {
  const trimmed = hostOrUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isValidHttpUrl(withScheme) ? withScheme : '';
}

export const isSupabaseConfigured =
  Boolean(supabaseUrl) && Boolean(supabaseAnonKey) && isValidHttpUrl(supabaseUrl);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Dynamically resolves the public origin for shareable links and QR codes:
 * - In Vercel production deployments, uses the canonical Vercel production domain
 *   (VERCEL_PROJECT_PRODUCTION_URL) so QR codes always point to the stable production site.
 * - During local development, AI Studio preview, and preview deployments, uses the
 *   active browser origin (window.location.origin) automatically with zero manual configuration.
 */
export function getPublicOrigin(): string {
  const vercelEnv = typeof __PIXORA_VERCEL_ENV__ !== 'undefined' ? __PIXORA_VERCEL_ENV__ : '';
  const vercelProdHost =
    typeof __PIXORA_VERCEL_PROD_URL__ !== 'undefined' ? __PIXORA_VERCEL_PROD_URL__ : '';
  const vercelHost = typeof __PIXORA_VERCEL_URL__ !== 'undefined' ? __PIXORA_VERCEL_URL__ : '';

  if (vercelEnv === 'production' && vercelProdHost) {
    const prodOrigin = normalizeOrigin(vercelProdHost);
    if (prodOrigin) return prodOrigin;
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }

  if (vercelHost) {
    const previewOrigin = normalizeOrigin(vercelHost);
    if (previewOrigin) return previewOrigin;
  }

  return '';
}

export function getShareableImageUrl(shortCode: string): string {
  const origin = getPublicOrigin();
  return `${origin}/i/${encodeURIComponent(shortCode)}`;
}

export async function getSignedImageUrl(
  storagePath: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!supabase || !storagePath) {
    return null;
  }
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}
