import { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Share2 } from 'lucide-react';
import { downloadQrPng, downloadQrSvg, generateQrAssets } from '@/src/utils/qr';

interface QrCodePreviewProps {
  shareUrl: string;
  title: string;
  compact?: boolean;
}

export function QrCodePreview({ shareUrl, title, compact = false }: QrCodePreviewProps) {
  const [pngUrl, setPngUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'png' | 'svg' | null>(null);

  useEffect(() => {
    let active = true;
    generateQrAssets(shareUrl, compact ? 320 : 480).then((assets) => {
      if (active) {
        setPngUrl(assets.pngDataUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [shareUrl, compact]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setSharedFeedback('Clipboard access unavailable. Copy the URL manually.');
      setTimeout(() => setSharedFeedback(null), 3000);
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: title || 'PIXORA Shared Image',
          text: 'View this image on PIXORA',
          url: shareUrl,
        });
        return;
      } catch {
        // User dismissed share sheet or share unavailable; fall back to copy
      }
    }
    await handleCopy();
  };

  const handleDownloadPng = async () => {
    setExporting('png');
    try {
      await downloadQrPng(shareUrl, title);
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadSvg = async () => {
    setExporting('svg');
    try {
      await downloadQrSvg(shareUrl, title);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center justify-center p-5 bg-zinc-50 border border-zinc-200 rounded-xl">
        {pngUrl ? (
          <img
            src={pngUrl}
            alt={`QR code linking to ${shareUrl}`}
            className={`${compact ? 'w-40 h-40' : 'w-48 h-48'} rounded-lg bg-white p-2 border border-zinc-200`}
            referrerPolicy="no-referrer"
          />
        ) : (
          <div
            className={`${compact ? 'w-40 h-40' : 'w-48 h-48'} rounded-lg bg-zinc-100 animate-pulse`}
          />
        )}
        <p className="mt-3 text-xs text-zinc-500 text-center">
          Scan with any mobile camera to open this image page
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-500 mb-1.5">Shareable Page URL</label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="Shareable image URL"
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 px-3 py-2 min-h-[40px] text-xs font-mono bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-zinc-900 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
        </div>
      </div>

      {sharedFeedback && <p className="text-xs text-amber-700">{sharedFeedback}</p>}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={exporting !== null}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{exporting === 'png' ? 'Exporting...' : 'Download PNG'}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadSvg}
          disabled={exporting !== null}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-zinc-900 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{exporting === 'svg' ? 'Exporting...' : 'Download SVG'}</span>
        </button>

        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>View Image Page</span>
        </a>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Share</span>
        </button>
      </div>
    </div>
  );
}
