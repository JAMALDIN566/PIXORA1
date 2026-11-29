import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  QrCode,
  Upload,
} from 'lucide-react';
import { DashboardLayout } from '@/src/components/DashboardLayout';
import { useAuth } from '@/src/context/AuthContext';
import { getShareableImageUrl, getSignedImageUrl, supabase } from '@/src/lib/supabase';
import type { ImageRecord } from '@/src/types/pixora';
import { formatFileSize, formatShortDate } from '@/src/utils/fileValidation';
import { downloadQrPng } from '@/src/utils/qr';

export function DashboardOverview() {
  const { user, profile } = useAuth();
  const [images, setImages] = useState<ImageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from('images')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (fetchError) {
        setError(fetchError.message);
        setLoading(false);
        return;
      }

      const rows = (data || []) as ImageRecord[];
      const recentWithUrls = await Promise.all(
        rows.map(async (item, idx) => {
          if (idx < 6) {
            const signed = await getSignedImageUrl(item.storage_path, 3600);
            return { ...item, signed_url: signed || undefined };
          }
          return item;
        })
      );

      setImages(recentWithUrls);
    } catch {
      setError('Failed to load your dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const totalImages = images.length;
  const publicImages = images.filter((img) => img.is_public);
  const totalBytes = images.reduce((acc, img) => acc + Number(img.file_size || 0), 0);
  const recentUploads = images.slice(0, 4);
  const recentQrItems = publicImages.slice(0, 4);

  const handleCopy = async (id: string, shortCode: string) => {
    const url = getShareableImageUrl(shortCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <DashboardLayout
      title="Overview"
      subtitle={`Welcome back, ${profile?.display_name || user?.email || 'Creator'}.`}
      primaryAction={
        <Link
          to="/dashboard/upload"
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <Upload className="w-4 h-4" />
          <span>Upload Image</span>
        </Link>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Total Uploaded Images</p>
          <p className="mt-2 font-display text-3xl font-bold text-zinc-900 tabular-nums">
            {loading ? '—' : totalImages}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Stored privately in your workspace</p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Active Shareable QR Links</p>
          <p className="mt-2 font-display text-3xl font-bold text-zinc-900 tabular-nums">
            {loading ? '—' : publicImages.length}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Accessible via unique /i/ links</p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Storage Used</p>
          <p className="mt-2 font-display text-3xl font-bold text-zinc-900 tabular-nums">
            {loading ? '—' : formatFileSize(totalBytes)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">10 MB max per image · JPEG, PNG, WebP</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Uploads */}
        <section className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-100">
            <h2 className="font-display text-base font-semibold text-zinc-900">Recent Uploads</h2>
            <Link
              to="/dashboard/images"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="py-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-16 bg-zinc-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : recentUploads.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
                <ImageIcon className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-zinc-900">No images uploaded yet</p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                Upload your first JPEG, PNG, or WebP image to generate a shareable link and QR code.
              </p>
              <div className="pt-2">
                <Link
                  to="/dashboard/upload"
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload First Image</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {recentUploads.map((img) => {
                const shareUrl = getShareableImageUrl(img.short_code);
                return (
                  <div key={img.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden shrink-0">
                        {img.signed_url ? (
                          <img
                            src={img.signed_url}
                            alt={img.title || img.original_filename}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-400">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900 truncate">
                          {img.title || img.original_filename}
                        </p>
                        <p className="text-xs text-zinc-500 tabular-nums">
                          {formatShortDate(img.created_at)} · {formatFileSize(img.file_size)} ·{' '}
                          {img.is_public ? 'Public' : 'Private'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(img.id, img.short_code)}
                        title="Copy shareable link"
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 transition-colors"
                      >
                        {copiedId === img.id ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      {img.is_public && (
                        <a
                          href={shareUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open public image page"
                          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recently Generated QR Codes + Usage Guidance */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-zinc-200 rounded-xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
              <h2 className="font-display text-base font-semibold text-zinc-900">
                Recent QR Destinations
              </h2>
              <QrCode className="w-4 h-4 text-zinc-400" />
            </div>

            {loading ? (
              <div className="py-6 space-y-3">
                {[1, 2].map((row) => (
                  <div key={row} className="h-12 bg-zinc-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : recentQrItems.length === 0 ? (
              <p className="py-6 text-xs text-zinc-500">
                Publicly shared images appear here with one-click QR downloads.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {recentQrItems.map((img) => {
                  const shareUrl = getShareableImageUrl(img.short_code);
                  return (
                    <div key={img.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-900 truncate">
                          {img.title || img.original_filename}
                        </p>
                        <p className="text-[11px] font-mono text-zinc-500 truncate">
                          /i/{img.short_code}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadQrPng(shareUrl, img.title || img.original_filename)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium text-zinc-800 bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 rounded-lg whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>QR PNG</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-2.5">
            <h2 className="font-display text-sm font-semibold text-zinc-900">
              Privacy &amp; Link Sharing Guide
            </h2>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Images set to <strong>Public</strong> can be viewed by anyone who obtains the shareable
              link or scans its QR code. Unlisted links are not private vaults — toggle an image to{' '}
              <strong>Private</strong> or delete it from <em>My Images</em> anytime to immediately
              revoke public access.
            </p>
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
