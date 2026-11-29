import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, ImageOff } from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { getSignedImageUrl, isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import type { PublicImageRecord } from '@/src/types/pixora';
import { formatFileSize, formatShortDate } from '@/src/utils/fileValidation';

export function PublicImagePage() {
  const { imageId } = useParams<{ imageId: string }>();
  const [record, setRecord] = useState<PublicImageRecord | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundReason, setNotFoundReason] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    const loadImage = async () => {
      if (!imageId) {
        setNotFoundReason('No image identifier was provided.');
        setLoading(false);
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        setNotFoundReason(
          'This PIXORA instance is not connected to Supabase yet. Configure your Supabase URL and publishable/anon key to load shared images.'
        );
        setLoading(false);
        return;
      }

      setLoading(true);
      setNotFoundReason(null);

      try {
        const { data, error } = await supabase.rpc('get_public_image', {
          p_identifier: imageId,
        });

        if (!active) return;

        if (error) {
          setNotFoundReason('Unable to retrieve this image right now.');
          setLoading(false);
          return;
        }

        const item = Array.isArray(data) ? (data[0] as PublicImageRecord | undefined) : undefined;
        if (!item) {
          setNotFoundReason(
            'This image does not exist, has been deleted by its owner, or is no longer set to public.'
          );
          setLoading(false);
          return;
        }

        const signedUrl = await getSignedImageUrl(item.storage_path, 3600);
        if (!active) return;

        if (!signedUrl) {
          setNotFoundReason('The image file could not be loaded or is no longer available.');
          setLoading(false);
          return;
        }

        setRecord(item);
        setImageUrl(signedUrl);

        const displayTitle = item.title || item.original_filename;
        document.title = `${displayTitle} — PIXORA`;
      } catch {
        if (active) {
          setNotFoundReason('An unexpected error occurred while loading this image.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadImage();

    return () => {
      active = false;
      document.title = 'PIXORA — Your Image. One Link. One QR.';
    };
  }, [imageId]);

  const handleCopyCurrentLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-900">
      <header className="h-14 border-b border-zinc-200 bg-white px-4 sm:px-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-zinc-900"
        >
          <BrandMark className="w-5 h-5" />
          <span className="font-display">PIXORA</span>
        </Link>

        {record && (
          <button
            type="button"
            onClick={handleCopyCurrentLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
          </button>
        )}
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        {loading ? (
          <div className="max-w-3xl w-full bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="w-full aspect-[16/10] bg-zinc-100 rounded-xl animate-pulse" />
            <div className="h-5 w-48 bg-zinc-100 rounded animate-pulse" />
          </div>
        ) : notFoundReason || !record || !imageUrl ? (
          <div className="max-w-md w-full bg-white border border-zinc-200 rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
              <ImageOff className="w-5 h-5" />
            </div>
            <h1 className="font-display text-xl font-bold text-zinc-900">Image Unavailable</h1>
            <p className="text-sm text-zinc-600 leading-relaxed">{notFoundReason}</p>
            <div className="pt-2">
              <Link
                to="/"
                className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors"
              >
                Visit PIXORA Home
              </Link>
            </div>
          </div>
        ) : (
          <article className="max-w-4xl w-full bg-white border border-zinc-200 rounded-2xl overflow-hidden">
            <div className="bg-zinc-100/70 flex items-center justify-center p-3 sm:p-6">
              <img
                src={imageUrl}
                alt={record.title || record.original_filename}
                className="max-h-[75vh] w-auto max-w-full object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="px-6 py-5 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display text-lg font-semibold text-zinc-900 truncate">
                  {record.title || record.original_filename}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500 tabular-nums">
                  <span>{record.mime_type.replace('image/', '').toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatFileSize(record.file_size)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Published {formatShortDate(record.created_at)}</span>
                </div>
              </div>

              <span className="text-xs font-mono text-zinc-400 shrink-0">/i/{record.short_code}</span>
            </div>
          </article>
        )}
      </main>

      <footer className="py-4 px-6 text-center text-xs text-zinc-400">
        Shared via{' '}
        <Link to="/" className="text-zinc-600 hover:text-zinc-900 font-medium">
          PIXORA
        </Link>{' '}
        · Your Image. One Link. One QR.
      </footer>
    </div>
  );
}
