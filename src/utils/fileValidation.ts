import { MAX_UPLOAD_SIZE_BYTES } from '@/src/lib/supabase';

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ValidatedImageResult {
  valid: boolean;
  error?: string;
  detectedMime?: SupportedImageMime;
  extension?: 'jpg' | 'png' | 'webp';
}

const ALLOWED_EXTENSIONS: Record<string, SupportedImageMime> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const MIME_TO_EXT: Record<SupportedImageMime, 'jpg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function detectImageMimeFromMagicBytes(file: File): Promise<SupportedImageMime | null> {
  const buffer = await file.slice(0, 16).arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (bytes.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export async function validateImageFile(
  file: File,
  maxBytes: number = MAX_UPLOAD_SIZE_BYTES
): Promise<ValidatedImageResult> {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }

  if (file.size === 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }

  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      valid: false,
      error: `File exceeds the ${maxMb} MB upload limit (${formatFileSize(file.size)}).`,
    };
  }

  if (file.type && file.type.startsWith('video/')) {
    return {
      valid: false,
      error: 'Video files are not supported. PIXORA accepts JPEG, PNG, and WebP images only.',
    };
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const expectedMimeFromExt = ALLOWED_EXTENSIONS[ext];
  if (!expectedMimeFromExt) {
    return {
      valid: false,
      error: 'Unsupported file extension. Allowed formats: .jpg, .jpeg, .png, .webp.',
    };
  }

  const declaredMime = file.type.toLowerCase();
  if (
    declaredMime &&
    declaredMime !== 'image/jpeg' &&
    declaredMime !== 'image/jpg' &&
    declaredMime !== 'image/png' &&
    declaredMime !== 'image/webp'
  ) {
    return {
      valid: false,
      error: 'Unsupported MIME type. Only JPEG, PNG, and WebP images are permitted.',
    };
  }

  const detectedMime = await detectImageMimeFromMagicBytes(file);
  if (!detectedMime) {
    return {
      valid: false,
      error:
        'File signature verification failed. The file content is not a valid JPEG, PNG, or WebP image.',
    };
  }

  if (detectedMime !== expectedMimeFromExt) {
    return {
      valid: false,
      error: `File extension (.${ext}) does not match the actual image format (${detectedMime}).`,
    };
  }

  return {
    valid: true,
    detectedMime,
    extension: MIME_TO_EXT[detectedMime],
  };
}

export function generateShortCode(length = 10): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const randomValues = new Uint8Array(length);
  crypto.getRandomValues(randomValues);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += alphabet[randomValues[i] % alphabet.length];
  }
  return result;
}

export function buildStoragePath(userId: string, ext: 'jpg' | 'png' | 'webp'): string {
  const uniqueToken =
    typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${generateShortCode(8)}`;
  return `${userId}/${Date.now()}-${uniqueToken}.${ext}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return 'Unknown';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}
