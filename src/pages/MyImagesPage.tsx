import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  QrCode,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DashboardLayout } from '@/src/components/DashboardLayout';
import { QrCodePreview } from '@/src/components/QrCodePreview';
import { useAuth } from '@/src/context/AuthContext';
import {
  getShareableImageUrl,
  getSignedImageUrl,
  STORAGE_BUCKET,
  supabase,
} from '@/src/lib/supabase';
import type { ImageRecord } from '@/src/types/pixora';
import { formatFileSize, formatShortDate } from '@/src/utils/fileValidation';
import { downloadQrPng } from '@/src/utils/qr';

export function MyImagesPage() {
  const { user } = useAuth();
  const [images, setImages] = useState<ImageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'public' | 'private'>('all');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeQrImage, setActiveQrImage] = useState<ImageRecord | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<ImageRecord | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadImages = useCallback(async () => {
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
      const withUrls = await Promise.all(
        rows.map(async (item) => {
          const signed = await getSignedImageUrl(item.storage_path, 3600);
          return { ...item, signed_url: signed || undefined };
        })
      );

      setImages(withUrls);
    } catch {
      setError('Failed to load your images.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  const filteredImages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return images.filter((img) => {
      if (visibilityFilter === 'public' && !img.is_public) return false;
      if (visibilityFilter === 'private' && img.is_public) return false;
      if (!q) return true;
      return (
        (img.title || '').toLowerCase().includes(q) ||
        img.original_filename.toLowerCase().includes(q) ||
        img.short_code.toLowerCase().includes(q)
      );
    });
  }, [images, searchQuery, visibilityFilter]);

  const handleCopy = async (id: string, shortCode: string) => {
    try {
      await navigator.clipboard.writeText(getShareableImageUrl(shortCode));
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleToggleVisibility = async (img: ImageRecord) => {
    if (!supabase || !user) return;
    setTogglingId(img.id);
    setError(null);
    const nextPublic = !img.is_public;
    const { error: updateErr } = await supabase
      .from('images')
      .update({ is_public: nextPublic })
      .eq('id', img.id)
      .eq('user_id', user.id);

    setTogglingId(null);
    if (updateErr) {
      setError(updateErr.message);
      return;
    }

    setImages((prev) =>
      prev.map((row) => (row.id === img.id ? { ...row, is_public: nextPublic } : row))
    );
  };

  const confirmDelete = async () => {
    if (!supabase || !user || !deletingTarget) return;
    setDeletingBusy(true);
    setError(null);

    try {
      const { error: storageErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .remove([deletingTarget.storage_path]);

      if (storageErr) {
        throw new Error(storageErr.message);
      }

      const { error: dbErr } = await supabase
        .from('images')
        .delete()
        .eq('id', deletingTarget.id)
        .eq('user_id', user.id);

      if (dbErr) {
        throw new Error(dbErr.message);
      }

      setImages((prev) => prev.filter((item) => item.id !== deletingTarget.id));
      if (activeQrImage?.id === deletingTarget.id) {
        setActiveQrImage(null);
      }
      setDeletingTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete image.');
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <DashboardLayout
      title="My Images"
      subtitle="Manage uploaded images, copy shareable links, export QR codes, or delete files permanently."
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

      {/* Search & Filter Toolbar */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, filename, or link ID..."
            className="w-full pl-10 pr-4 py-2 min-h-[42px] text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg self-start sm:self-auto">
          {(['all', 'public', 'private'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setVisibilityFilter(tab)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                visibilityFilter === tab
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Image Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-4 animate-pulse"
            >
              <div className="aspect-[4/3] rounded-xl bg-zinc-100" />
              <div className="h-4 w-2/3 bg-zinc-100 rounded" />
              <div className="h-9 bg-zinc-100 rounded-lg" />
            </div>
          ))}
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
            <ImageIcon className="w-5 h-5" />
          </div>
          <h2 className="font-display text-base font-semibold text-zinc-900">
            {images.length === 0 ? 'No images uploaded yet' : 'No matching images'}
          </h2>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto">
            {images.length === 0
              ? 'Upload an image to create your first shareable webpage and scannable QR code.'
              : 'Try adjusting your search query or visibility filter.'}
          </p>
          {images.length === 0 && (
            <div className="pt-2">
              <Link
                to="/dashboard/upload"
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Image</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredImages.map((img) => {
            const shareUrl = getShareableImageUrl(img.short_code);
            return (
              <article
                key={img.id}
                className="bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-zinc-100 border-b border-zinc-100 overflow-hidden">
                  {img.signed_url ? (
                    <img
                      src={img.signed_url}
                      alt={img.title || img.original_filename}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-400">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-zinc-900 truncate">
                        {img.title || img.original_filename}
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(img)}
                        disabled={togglingId === img.id}
                        title={img.is_public ? 'Make private' : 'Make public'}
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 shrink-0"
                      >
                        {img.is_public ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Public</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                            <span>Private</span>
                          </>
                        )}
                      </button>
                    </div>

                    <p className="mt-1 text-xs text-zinc-500 tabular-nums">
                      {formatShortDate(img.created_at)} · {formatFileSize(img.file_size)}
                    </p>

                    <div className="mt-3 px-2.5 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px] font-mono text-zinc-600 truncate">
                      {shareUrl}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => handleCopy(img.id, img.short_code)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      {copiedId === img.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === img.id ? 'Copied' : 'Copy Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveQrImage(img)}
                      disabled={!img.is_public}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR Code</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadQrPng(shareUrl, img.title || img.original_filename)}
                      disabled={!img.is_public}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-zinc-800 bg-zinc-50 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download QR</span>
                    </button>

                    {img.is_public ? (
                      <a
                        href={shareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Page</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeletingTarget(img)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>

                  {img.is_public && (
                    <button
                      type="button"
                      onClick={() => setDeletingTarget(img)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium text-zinc-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Image</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* QR Modal */}
      {activeQrImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
        >
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="qr-modal-title"
                className="font-display text-base font-bold text-zinc-900 truncate"
              >
                {activeQrImage.title || activeQrImage.original_filename}
              </h2>
              <button
                type="button"
                onClick={() => setActiveQrImage(null)}
                aria-label="Close QR modal"
                className="w-9 h-9 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <QrCodePreview
              shareUrl={getShareableImageUrl(activeQrImage.short_code)}
              title={activeQrImage.title || activeQrImage.original_filename}
              compact
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 id="delete-modal-title" className="font-display text-lg font-bold text-zinc-900">
              Delete image permanently?
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Deleting <strong>{deletingTarget.title || deletingTarget.original_filename}</strong>{' '}
              will permanently remove the file from storage and immediately deactivate its public
              viewing link and QR destination.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                disabled={deletingBusy}
                className="px-4 py-2 min-h-[40px] text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deletingBusy}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg disabled:opacity-60"
              >
                {deletingBusy ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
