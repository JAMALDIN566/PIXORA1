import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy, Image as ImageIcon, Lock, QrCode, Share2 } from 'lucide-react';
import { Navbar } from '@/src/components/Navbar';
import { Footer } from '@/src/components/Footer';
import { useAuth } from '@/src/context/AuthContext';
import { getPublicOrigin, isSupabaseConfigured } from '@/src/lib/supabase';
import { generateQrAssets } from '@/src/utils/qr';

interface PreviewSample {
  id: string;
  label: string;
  title: string;
  format: string;
  size: string;
  imageSrc: string;
}

const PREVIEW_SAMPLES: PreviewSample[] = [
  {
    id: 'arch-0482',
    label: 'Architecture',
    title: 'Travertine Gallery Study',
    format: 'JPEG',
    size: '2.4 MB',
    imageSrc: '/src/assets/images/hero_architectural_studio_1795925774900.jpg',
  },
  {
    id: 'cam-1094',
    label: 'Product',
    title: 'Anodized Camera Body',
    format: 'JPEG',
    size: '1.8 MB',
    imageSrc: '/src/assets/images/showcase_product_camera_1795925774696.jpg',
  },
  {
    id: 'bot-3319',
    label: 'Editorial',
    title: 'Ceramic Vessel & Lunaria',
    format: 'JPEG',
    size: '2.1 MB',
    imageSrc: '/src/assets/images/showcase_botanical_print_1795925775254.jpg',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [previewQrUrl, setPreviewQrUrl] = useState<string>('');
  const [copiedDemo, setCopiedDemo] = useState(false);

  const activeSample = PREVIEW_SAMPLES[selectedIndex];
  const origin = getPublicOrigin() || 'https://pixora.app';
  const demoShareUrl = `${origin}/i/${activeSample.id}`;

  useEffect(() => {
    let active = true;
    generateQrAssets(demoShareUrl, 320).then((assets) => {
      if (active) {
        setPreviewQrUrl(assets.pngDataUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [demoShareUrl]);

  const handleCopyDemo = async () => {
    try {
      await navigator.clipboard.writeText(demoShareUrl);
      setCopiedDemo(true);
      setTimeout(() => setCopiedDemo(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-900">
      <Navbar />

      {!isSupabaseConfigured && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-xs sm:text-sm text-amber-950">
          Supabase credentials are not configured yet.{' '}
          <Link to="/setup" className="font-semibold underline underline-offset-2 hover:text-amber-800">
            View Supabase setup &amp; SQL schema
          </Link>{' '}
          to connect authentication, storage, and database persistence.
        </div>
      )}

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-indigo-600 mb-3">
                Your Image. One Link. One QR.
              </p>

              <h1
                className="font-display font-bold tracking-tight text-zinc-900 leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.5rem)', textWrap: 'balance' }}
              >
                Turn Any Image Into a Shareable QR Experience
              </h1>

              <p className="mt-5 text-base sm:text-lg text-zinc-600 leading-relaxed max-w-xl">
                Upload your image, create a unique link, and share it anywhere through a QR code.
                Built strictly for high-clarity images — JPEG, PNG, and WebP.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to={user ? '/dashboard/upload' : '/signup'}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                >
                  <span>Start Creating</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center px-5 py-3 min-h-[44px] text-sm font-medium text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Explore How It Works
                </a>
              </div>

              <div className="mt-8 pt-6 border-t border-zinc-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500">
                <span>JPEG, PNG &amp; WebP up to 10 MB</span>
                <span aria-hidden="true">·</span>
                <span>PNG &amp; SVG QR exports</span>
                <span aria-hidden="true">·</span>
                <span>Owner-controlled visibility</span>
              </div>
            </div>

            {/* Interactive Visual Preview */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 flex-1 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 truncate">
                      {activeSample.title}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {activeSample.format} · {activeSample.size}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg shrink-0">
                    {PREVIEW_SAMPLES.map((sample, idx) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          idx === selectedIndex
                            ? 'bg-white text-zinc-900 shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="my-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-7 aspect-[4/3] rounded-xl overflow-hidden bg-zinc-100 border border-zinc-200">
                    <img
                      src={activeSample.imageSrc}
                      alt={activeSample.title}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  <div className="sm:col-span-5 flex flex-col items-center justify-center p-4 bg-zinc-50 border border-zinc-200 rounded-xl">
                    {previewQrUrl ? (
                      <img
                        src={previewQrUrl}
                        alt={`Sample QR code for ${activeSample.title}`}
                        className="w-32 h-32 rounded-lg bg-white p-1.5 border border-zinc-200"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-32 h-32 rounded-lg bg-zinc-200 animate-pulse" />
                    )}
                    <p className="mt-2.5 text-[11px] font-medium text-zinc-600 text-center">
                      Live Scannable QR Preview
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-zinc-100 flex items-center gap-2">
                  <div className="flex-1 min-w-0 px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono text-zinc-700 truncate">
                    {demoShareUrl}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyDemo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium text-zinc-900 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedDemo ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedDemo ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="border-t border-zinc-200 bg-white py-20">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-medium text-indigo-600 mb-2">Platform Capabilities</p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900"
                style={{ textWrap: 'balance' }}
              >
                Everything needed to publish an image to print, packaging, or screens
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Marquee Card 1 */}
              <div className="md:col-span-7 bg-[#FAFAFA] border border-zinc-200 rounded-2xl p-7 flex flex-col justify-between">
                <div>
                  <QrCode className="w-5 h-5 text-indigo-600 mb-4" />
                  <h3 className="font-display text-lg font-semibold text-zinc-900">
                    Image to QR Generation &amp; Unified Links
                  </h3>
                  <p className="mt-2 text-sm text-zinc-600 leading-relaxed max-w-xl">
                    Every upload generates one permanent short route on your domain and encodes that
                    exact destination into a high-contrast QR code. Scanning the code or clicking the
                    URL opens the exact same clean viewing page.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-zinc-200 text-xs font-mono text-zinc-500">
                  {origin}/i/unique-image-id
                </div>
              </div>

              {/* Card 2 */}
              <div className="md:col-span-5 bg-[#FAFAFA] border border-zinc-200 rounded-2xl p-7">
                <ImageIcon className="w-5 h-5 text-indigo-600 mb-4" />
                <h3 className="font-display text-lg font-semibold text-zinc-900">
                  Instant PNG &amp; Vector SVG Exports
                </h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  Download print-ready 1024px PNG codes for quick sharing or crisp resolution-independent
                  SVG files for posters, product cards, and exhibition labels.
                </p>
              </div>

              {/* Card 3 */}
              <div className="md:col-span-4 bg-[#FAFAFA] border border-zinc-200 rounded-2xl p-7">
                <Lock className="w-5 h-5 text-indigo-600 mb-4" />
                <h3 className="font-display text-lg font-semibold text-zinc-900">
                  Secure Accounts &amp; Scoped Storage
                </h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  Authenticated accounts backed by Supabase Auth, Row Level Security, and private
                  storage folders so only you control your uploads.
                </p>
              </div>

              {/* Card 4 */}
              <div className="md:col-span-4 bg-[#FAFAFA] border border-zinc-200 rounded-2xl p-7">
                <Share2 className="w-5 h-5 text-indigo-600 mb-4" />
                <h3 className="font-display text-lg font-semibold text-zinc-900">
                  One-Click Copy &amp; Native Sharing
                </h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  Copy individual links in a single click or invoke your device&apos;s native share
                  sheet directly from your upload receipt or dashboard.
                </p>
              </div>

              {/* Card 5 */}
              <div className="md:col-span-4 bg-[#FAFAFA] border border-zinc-200 rounded-2xl p-7">
                <Check className="w-5 h-5 text-indigo-600 mb-4" />
                <h3 className="font-display text-lg font-semibold text-zinc-900">
                  Image Management Dashboard
                </h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  Inspect recent uploads, toggle public access on or off anytime, and permanently
                  delete images to immediately retire their public link and QR destination.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="border-t border-zinc-200 bg-[#FAFAFA] py-20">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-medium text-indigo-600 mb-2">How It Works</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
                From image file to scannable page in four steps
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  step: '01. Create an account',
                  desc: 'Sign up with your email and password to unlock your private image workspace.',
                },
                {
                  step: '02. Upload your image',
                  desc: 'Drag and drop a JPEG, PNG, or WebP file up to 10 MB with instant validation.',
                },
                {
                  step: '03. Generate your QR code',
                  desc: 'PIXORA assigns a unique shareable URL and builds a matching scannable QR code.',
                },
                {
                  step: '04. Share your link or QR code',
                  desc: 'Copy the link, export PNG or SVG QR artwork, and manage access anytime.',
                },
              ].map((item) => (
                <div key={item.step} className="bg-white border border-zinc-200 rounded-xl p-6">
                  <h3 className="font-display text-base font-semibold text-zinc-900">{item.step}</h3>
                  <p className="mt-2.5 text-sm text-zinc-600 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA & Privacy Notice */}
        <section className="border-t border-zinc-200 bg-white py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900">
                Ready to share your first image?
              </h2>
              <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                Images marked as public can be viewed by anyone who opens the link or scans the QR
                code. Keep private uploads unlisted in your dashboard until you choose to publish.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to={user ? '/dashboard/upload' : '/signup'}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>{user ? 'Go to Upload Studio' : 'Create Free Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center px-5 py-3 min-h-[44px] text-sm font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
