import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Image as ImageIcon, Upload, X } from 'lucide-react';
import { DashboardLayout } from '@/src/components/DashboardLayout';
import { QrCodePreview } from '@/src/components/QrCodePreview';
import { useAuth } from '@/src/context/AuthContext';
import {
  getShareableImageUrl,
  MAX_UPLOAD_SIZE_BYTES,
  STORAGE_BUCKET,
  supabase,
} from '@/src/lib/supabase';
import type { ImageRecord } from '@/src/types/pixora';
import {
  buildStoragePath,
  formatFileSize,
  generateShortCode,
  validateImageFile,
  type SupportedImageMime,
} from '@/src/utils/fileValidation';

export function UploadImagePage() {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [detectedMime, setDetectedMime] = useState<SupportedImageMime | null>(null);
  const [detectedExt, setDetectedExt] = useState<'jpg' | 'png' | 'webp' | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [dragActive, setDragActive] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [createdRecord, setCreatedRecord] = useState<ImageRecord | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      if (xhrRef.current) {
        xhrRef.current.abort();
      }
    };
  }, [previewUrl]);

  const handleFileSelection = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    setCreatedRecord(null);

    const validation = await validateImageFile(file, MAX_UPLOAD_SIZE_BYTES);
    if (!validation.valid || !validation.detectedMime || !validation.extension) {
      setError(validation.error || 'Invalid image file.');
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const nextPreview = URL.createObjectURL(file);
    setSelectedFile(file);
    setDetectedMime(validation.detectedMime);
    setDetectedExt(validation.extension);
    setPreviewUrl(nextPreview);

    const baseName = file.name.replace(/\.[^/.]+$/, '');
    setTitle(baseName.slice(0, 80));
  };

  const clearSelection = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setDetectedMime(null);
    setDetectedExt(null);
    setPreviewUrl(null);
    setTitle('');
    setError(null);
    setProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadViaSignedUrl = (
    signedUrl: string,
    file: File,
    onProgress: (pct: number) => void
  ): Promise<void> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;

      xhr.open('PUT', signedUrl, true);
      xhr.setRequestHeader('x-upsert', 'false');

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        xhrRef.current = null;
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve();
        } else {
          reject(new Error(`Storage upload failed (HTTP ${xhr.status}).`));
        }
      };

      xhr.onerror = () => {
        xhrRef.current = null;
        reject(new Error('Network error while uploading image to storage.'));
      };

      xhr.onabort = () => {
        xhrRef.current = null;
        reject(new Error('UPLOAD_CANCELLED'));
      };

      const formData = new FormData();
      formData.append('cacheControl', '3600');
      formData.append('', file);
      xhr.send(formData);
    });
  };

  const handleCancelUpload = () => {
    if (xhrRef.current) {
      xhrRef.current.abort();
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !selectedFile || !detectedMime || !detectedExt) return;

    setUploading(true);
    setProgress(5);
    setError(null);

    const storagePath = buildStoragePath(user.id, detectedExt);
    const shortCode = generateShortCode(10);

    try {
      const { data: signedUpload, error: signError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .createSignedUploadUrl(storagePath, { upsert: false });

      if (signError || !signedUpload?.signedUrl) {
        throw new Error(signError?.message || 'Unable to authorize upload with storage.');
      }

      await uploadViaSignedUrl(signedUpload.signedUrl, selectedFile, setProgress);

      const { data: insertedRow, error: dbError } = await supabase
        .from('images')
        .insert({
          short_code: shortCode,
          user_id: user.id,
          storage_path: storagePath,
          original_filename: selectedFile.name,
          title: title.trim() || selectedFile.name,
          mime_type: detectedMime,
          file_size: selectedFile.size,
          is_public: isPublic,
        })
        .select('*')
        .single();

      if (dbError || !insertedRow) {
        // Keep storage and database consistent by removing orphaned object
        await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
        throw new Error(dbError?.message || 'Failed to save image metadata.');
      }

      setCreatedRecord(insertedRow as ImageRecord);
      setUploading(false);
    } catch (err) {
      setUploading(false);
      setProgress(0);
      const message = err instanceof Error ? err.message : 'Upload failed.';
      if (message === 'UPLOAD_CANCELLED') {
        setError('Upload cancelled before completion.');
      } else {
        setError(message);
      }
    }
  };

  const resetForAnother = () => {
    setCreatedRecord(null);
    clearSelection();
  };

  return (
    <DashboardLayout
      title="Upload Image"
      subtitle="Upload JPEG, PNG, or WebP images up to 10 MB to generate a unique shareable page and QR code."
      primaryAction={
        <Link
          to="/dashboard/images"
          className="inline-flex items-center px-4 py-2 min-h-[40px] text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg whitespace-nowrap"
        >
          My Images
        </Link>
      }
    >
      {createdRecord ? (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-100">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-900">
                  Image Uploaded &amp; QR Ready
                </h2>
                <p className="text-xs text-zinc-600 mt-0.5">
                  {createdRecord.is_public
                    ? 'Your unique image page is live and linked to the QR code below.'
                    : 'Saved as Private. Enable public access in My Images whenever you are ready to share.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={resetForAnother}
              className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg whitespace-nowrap shrink-0"
            >
              Upload Another Image
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-3">
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200 flex items-center justify-center">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={createdRecord.title}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <ImageIcon className="w-8 h-8 text-zinc-400" />
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-500 tabular-nums">
                <span className="truncate font-medium text-zinc-800">{createdRecord.title}</span>
                <span className="shrink-0">{formatFileSize(createdRecord.file_size)}</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              {createdRecord.is_public ? (
                <QrCodePreview
                  shareUrl={getShareableImageUrl(createdRecord.short_code)}
                  title={createdRecord.title || createdRecord.original_filename}
                />
              ) : (
                <div className="p-6 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <h3 className="text-sm font-semibold text-zinc-900">Private Image</h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    This image is currently set to Private, so its public{' '}
                    <code className="font-mono">/i/{createdRecord.short_code}</code> route is
                    locked. You can switch it to Public anytime from{' '}
                    <Link to="/dashboard/images" className="text-indigo-600 font-medium underline">
                      My Images
                    </Link>
                    .
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleUploadSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Dropzone & Preview */}
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(e) => handleFileSelection(e.target.files?.[0])}
              className="sr-only"
              id="pixora-file-input"
            />

            {!selectedFile ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleFileSelection(e.dataTransfer.files?.[0]);
                }}
                className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
                  dragActive
                    ? 'border-indigo-600 bg-indigo-50/40'
                    : 'border-zinc-300 bg-[#FAFAFA] hover:border-zinc-400'
                }`}
              >
                <div className="w-12 h-12 rounded-full bg-white border border-zinc-200 flex items-center justify-center mx-auto mb-4 text-zinc-700">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-zinc-900">
                  Drag and drop your image here
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  JPEG, JPG, PNG, or WebP only · Maximum 10 MB · Videos are not permitted
                </p>
                <label
                  htmlFor="pixora-file-input"
                  className="mt-5 inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg cursor-pointer transition-colors"
                >
                  Browse Files
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200 flex items-center justify-center">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Selected image preview"
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  {!uploading && (
                    <button
                      type="button"
                      onClick={clearSelection}
                      aria-label="Remove selected image"
                      className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-white/95 border border-zinc-200 text-zinc-700 hover:text-zinc-900 flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-600 tabular-nums">
                  <span className="truncate font-medium text-zinc-900">{selectedFile.name}</span>
                  <span className="shrink-0">
                    {detectedMime?.replace('image/', '').toUpperCase()} ·{' '}
                    {formatFileSize(selectedFile.size)}
                  </span>
                </div>
              </div>
            )}

            {uploading && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between text-xs font-medium text-zinc-700 tabular-nums">
                  <span>Uploading securely to Supabase Storage...</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Options & Submit */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <h2 className="font-display text-base font-semibold text-zinc-900">
                Image &amp; Link Settings
              </h2>

              <div>
                <label
                  htmlFor="image-title"
                  className="block text-xs font-medium text-zinc-700 mb-1.5"
                >
                  Display title
                </label>
                <input
                  id="image-title"
                  type="text"
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={uploading}
                  placeholder="Optional title for the viewing page"
                  className="w-full px-3.5 py-2.5 min-h-[42px] text-sm bg-white border border-zinc-200 rounded-lg text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 disabled:bg-zinc-50"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#FAFAFA] border border-zinc-200 space-y-2">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    disabled={uploading}
                    className="mt-0.5 w-4 h-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-600"
                  />
                  <div>
                    <span className="block text-sm font-medium text-zinc-900">
                      Enable public shareable link &amp; QR code
                    </span>
                    <span className="block mt-1 text-xs text-zinc-600 leading-relaxed">
                      Anyone with the generated URL or QR code will be able to view this image
                      without signing in. Uncheck to keep this upload private to your account.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-zinc-100">
              <button
                type="submit"
                disabled={!selectedFile || uploading}
                className="w-full py-2.5 px-4 min-h-[44px] text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? 'Uploading...' : 'Upload & Generate QR'}
              </button>

              {uploading && (
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="w-full py-2.5 px-4 min-h-[42px] text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors"
                >
                  Cancel Upload
                </button>
              )}
            </div>
          </div>
        </form>
      )}
    </DashboardLayout>
  );
}
