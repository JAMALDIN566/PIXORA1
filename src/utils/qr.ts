import QRCode from 'qrcode';

export interface GeneratedQrAssets {
  pngDataUrl: string;
  svgString: string;
}

export async function generateQrAssets(targetUrl: string, width = 512): Promise<GeneratedQrAssets> {
  const [pngDataUrl, svgString] = await Promise.all([
    QRCode.toDataURL(targetUrl, {
      width,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#18181B',
        light: '#FFFFFF',
      },
    }),
    QRCode.toString(targetUrl, {
      type: 'svg',
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#18181B',
        light: '#FFFFFF',
      },
    }),
  ]);

  return { pngDataUrl, svgString };
}

export async function downloadQrPng(targetUrl: string, filenameBase: string): Promise<void> {
  const dataUrl = await QRCode.toDataURL(targetUrl, {
    width: 1024,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#18181B',
      light: '#FFFFFF',
    },
  });

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${sanitizeFilename(filenameBase)}-pixora-qr.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadQrSvg(targetUrl: string, filenameBase: string): Promise<void> {
  const svg = await QRCode.toString(targetUrl, {
    type: 'svg',
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#18181B',
      light: '#FFFFFF',
    },
  });

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `${sanitizeFilename(filenameBase)}-pixora-qr.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(blobUrl);
}

function sanitizeFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'image'
  );
}
