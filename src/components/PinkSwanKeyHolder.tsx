import { useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Download,
  ExternalLink,
  QrCode,
  Check,
  RotateCcw,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import {
  AUTHORIZED_ADMIN_EMAILS,
  CLASP_STYLES,
  SWAN_SHADES,
  SwanKeyHolderConfig,
} from '../data/keepsakeDefaults';
import { PRIMARY_KEEPSAKE_ID } from '../utils/firebaseKeepsakeSync';

interface PinkSwanKeyHolderProps {
  config: SwanKeyHolderConfig;
  userEmail: string | null;
  cloudSynced: boolean;
  isSavingCloud: boolean;
  cloudStatusMessage: string | null;
  onChange: (next: SwanKeyHolderConfig) => void;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onSaveToCloud: () => void;
  onPreviewScan: () => void;
  onExportHtml: () => void;
  isExportingHtml: boolean;
}

export function PinkSwanKeyHolder({
  config,
  userEmail,
  cloudSynced,
  isSavingCloud,
  cloudStatusMessage,
  onChange,
  onSignInGoogle,
  onSignOutGoogle,
  onSaveToCloud,
  onPreviewScan,
  onExportHtml,
  isExportingHtml,
}: PinkSwanKeyHolderProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const defaultKeepsakeUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return `https://pink-swan-keepsake.app/?view=keepsake&k=${PRIMARY_KEEPSAKE_ID}`;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'keepsake');
    url.searchParams.set('k', PRIMARY_KEEPSAKE_ID);
    url.hash = '';
    return url.toString();
  }, []);

  const qrTargetUrl = config.customTargetUrl.trim() || defaultKeepsakeUrl;

  const shade = useMemo(
    () => SWAN_SHADES.find((s) => s.id === config.shadeId) ?? SWAN_SHADES[0],
    [config.shadeId]
  );

  const clasp = useMemo(
    () => CLASP_STYLES.find((c) => c.id === config.claspId) ?? CLASP_STYLES[0],
    [config.claspId]
  );

  const qrModules = useMemo(() => {
    try {
      const qr = QRCode.create(qrTargetUrl, { errorCorrectionLevel: 'M' });
      const size = qr.modules.size;
      const data = qr.modules.data;
      const cells: { x: number; y: number }[] = [];
      for (let row = 0; row < size; row += 1) {
        for (let col = 0; col < size; col += 1) {
          if (data[row * size + col]) {
            cells.push({ x: col, y: row });
          }
        }
      }
      return { size, cells };
    } catch {
      return { size: 21, cells: [] };
    }
  }, [qrTargetUrl]);

  const qrBoxSize = 128;
  const qrOriginX = 224;
  const qrOriginY = 304;
  const cellSize = qrBoxSize / qrModules.size;

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n', source], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pink-swan-qr-keyholder-${shade.id}.svg`;
    link.click();
    URL.revokeObjectURL(url);
    setDownloadNotice('SVG key holder pattern downloaded');
    window.setTimeout(() => setDownloadNotice(null), 2600);
  };

  const handleDownloadPng = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgRef.current);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1040;
      canvas.height = 1120;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FDFBF9';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `pink-swan-qr-keyholder-${shade.id}.png`;
        link.click();
        setDownloadNotice('High-resolution PNG downloaded');
        window.setTimeout(() => setDownloadNotice(null), 2600);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(qrTargetUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section
      id="swan-studio"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-12 lg:py-16"
    >
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-medium tracking-wide text-[#BE185D] mb-2">
          Bespoke Key Holder Craft · Scannable QR Keepsake
        </p>
        <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F171A] text-balance">
          The Pink Swan Key Holder
        </h2>
        <p className="mt-3 text-base text-[#6E5B62] leading-relaxed">
          Download the pink swan key holder image to share. Scanning its QR code opens this private portal exclusively for your two authorized admin accounts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Live Vector Key Holder Craft Preview */}
        <div className="lg:col-span-6 bg-white border border-[rgba(190,24,93,0.12)] rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between text-xs text-[#6E5B62] mb-4">
            <span>Shareable Swan Key Holder Image</span>
            <span className="font-mono tabular-nums">{qrModules.size}×{qrModules.size} QR Matrix</span>
          </div>

          <div className="w-full max-w-[420px] flex items-center justify-center py-2">
            <svg
              ref={svgRef}
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 520 560"
              className="w-full h-auto drop-shadow-[0_18px_36px_rgba(190,24,93,0.14)]"
              role="img"
              aria-label={`Pink Swan Key Holder in ${shade.name} with scannable QR code`}
            >
              <defs>
                <linearGradient id="claspGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={clasp.light} />
                  <stop offset="50%" stopColor={clasp.mid} />
                  <stop offset="100%" stopColor={clasp.dark} />
                </linearGradient>
                <linearGradient id="swanBodyGrad" x1="15%" y1="5%" x2="85%" y2="95%">
                  <stop offset="0%" stopColor={shade.bodyLight} />
                  <stop offset="52%" stopColor={shade.bodyMid} />
                  <stop offset="100%" stopColor={shade.bodyDeep} />
                </linearGradient>
                <linearGradient id="swanSheen" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="beakGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
              </defs>

              <ellipse cx="268" cy="524" rx="145" ry="14" fill="#BE185D" fillOpacity="0.08" />

              <g>
                <circle cx="214" cy="58" r="34" fill="none" stroke="url(#claspGrad)" strokeWidth="9" />
                <circle
                  cx="214"
                  cy="58"
                  r="34"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.45"
                  strokeWidth="2"
                  strokeDasharray="60 150"
                />
                <circle cx="214" cy="98" r="10" fill="none" stroke="url(#claspGrad)" strokeWidth="5" />
                <path
                  d="M204 106 C204 100, 224 100, 224 106 L226 128 C226 138, 214 146, 214 146 C214 146, 202 138, 202 128 Z"
                  fill="url(#claspGrad)"
                />
                <circle cx="214" cy="148" r="9" fill="none" stroke="url(#claspGrad)" strokeWidth="5" />
              </g>

              <g>
                <circle cx="214" cy="156" r="11" fill={shade.bodyMid} stroke={shade.bodyDeep} strokeWidth="2.5" />
                <circle cx="214" cy="156" r="4.5" fill="#FDFBF9" />

                <path
                  d="
                    M 164 218
                    C 146 218, 134 202, 138 184
                    C 142 162, 166 150, 192 152
                    C 218 154, 232 174, 226 202
                    C 219 234, 192 260, 194 288
                    C 196 306, 214 312, 236 304
                    C 278 288, 336 276, 386 292
                    C 418 302, 446 286, 462 264
                    C 467 257, 474 264, 468 278
                    C 456 306, 442 324, 428 338
                    C 444 336, 456 330, 464 322
                    C 468 318, 472 324, 465 338
                    C 442 384, 412 454, 344 484
                    C 282 511, 178 508, 134 456
                    C 98 414, 102 350, 132 308
                    C 154 277, 176 248, 178 224
                    C 179 218, 171 218, 164 218
                    Z
                  "
                  fill="url(#swanBodyGrad)"
                  stroke={shade.bodyDeep}
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />

                <path
                  d="M 150 184 C 154 166, 174 159, 194 161 C 210 163, 217 175, 213 196 C 207 224, 180 256, 180 286 C 180 286, 162 292, 144 318 C 122 350, 118 394, 136 432 C 110 392, 114 342, 140 306 C 162 276, 184 248, 185 218 C 185 204, 165 204, 150 184 Z"
                  fill="url(#swanSheen)"
                />

                <path
                  d="M 139 186 C 124 188, 112 195, 112 203 C 112 209, 125 211, 142 207 Z"
                  fill="url(#beakGrad)"
                  stroke="#B45309"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />

                <path
                  d="M 158 184 Q 167 176 176 184"
                  fill="none"
                  stroke="#3F1D2B"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <path
                  d="M 176 182 L 181 178"
                  fill="none"
                  stroke="#3F1D2B"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <ellipse cx="171" cy="195" rx="9" ry="5.5" fill={shade.cheek} fillOpacity="0.65" />

                <path
                  d="M 183 144 C 183 139, 190 137, 193 142 C 196 137, 203 139, 203 144 C 203 150, 193 156, 193 156 C 193 156, 183 150, 183 144 Z"
                  fill={shade.bodyDeep}
                />

                <path
                  d="M 164 252 Q 190 264 214 252"
                  fill="none"
                  stroke={shade.collar}
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <g transform="translate(132, 260)">
                  <rect x="0" y="0" width="96" height="24" rx="12" fill="#FFFFFF" stroke={shade.collar} strokeWidth="2" />
                  <text
                    x="48"
                    y="16"
                    textAnchor="middle"
                    fill={shade.collar}
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily="Cormorant Garamond, Georgia, serif"
                    letterSpacing="0.5"
                  >
                    {(config.engraving || 'Forever Us').slice(0, 16)}
                  </text>
                </g>

                <path
                  d="
                    M 206 320
                    C 206 292, 232 280, 288 280
                    C 348 280, 384 300, 392 340
                    C 399 378, 378 432, 338 456
                    C 298 480, 236 476, 212 444
                    C 196 422, 206 364, 206 320
                    Z
                  "
                  fill={shade.wingFill}
                  stroke={shade.wingStroke}
                  strokeWidth="3"
                />

                <rect
                  x={qrOriginX - 10}
                  y={qrOriginY - 10}
                  width={qrBoxSize + 20}
                  height={qrBoxSize + 20}
                  rx="12"
                  fill="#FFFFFF"
                  stroke={shade.bodyMid}
                  strokeOpacity="0.4"
                  strokeWidth="1.5"
                />

                <g fill="#3B0D24">
                  {qrModules.cells.map((cell) => (
                    <rect
                      key={`${cell.x}-${cell.y}`}
                      x={qrOriginX + cell.x * cellSize}
                      y={qrOriginY + cell.y * cellSize}
                      width={cellSize + 0.12}
                      height={cellSize + 0.12}
                    />
                  ))}
                </g>

                <text
                  x={qrOriginX + qrBoxSize / 2}
                  y={qrOriginY + qrBoxSize + 26}
                  textAnchor="middle"
                  fill={shade.collar}
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  letterSpacing="0.4"
                >
                  {(config.qrFrameLabel || 'Scan Me').slice(0, 18)}
                </text>
              </g>
            </svg>
          </div>

          <div className="w-full pt-4 mt-2 border-t border-[rgba(190,24,93,0.1)] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#6E5B62]">
              {downloadNotice ? (
                <span className="text-[#BE185D] font-medium">{downloadNotice}</span>
              ) : (
                <span>Share the PNG image to scan on mobile</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[rgba(190,24,93,0.2)] text-[#1F171A] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#BE185D]" />
                SVG
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PNG
              </button>
            </div>
          </div>
        </div>

        {/* Right: Dual-Admin Status + Style Customizer */}
        <div className="lg:col-span-6 bg-white border border-[rgba(190,24,93,0.12)] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            {/* Dual-Admin Access & Cloud Sync Card */}
            <div className="rounded-xl bg-[#FFF5F7] border border-[rgba(190,24,93,0.16)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#BE185D]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Dual-Admin Portal Security (Firebase)</span>
                </div>
                {userEmail && (
                  <button
                    type="button"
                    onClick={onSignOutGoogle}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6E5B62] hover:text-[#BE185D] cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" /> Sign out
                  </button>
                )}
              </div>

              <div className="text-xs text-[#6E5B62] space-y-1">
                <div>Full Admin access is restricted exclusively to:</div>
                <div className="font-mono text-[#1F171A] text-[11px] leading-relaxed">
                  {AUTHORIZED_ADMIN_EMAILS[0]} · {AUTHORIZED_ADMIN_EMAILS[1]}
                </div>
              </div>

              {!userEmail ? (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Sign in as Admin
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-xs text-[#1F171A]">
                    Active Admin: <span className="font-mono font-semibold">{userEmail}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onSaveToCloud}
                      disabled={isSavingCloud}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {isSavingCloud
                        ? 'Syncing...'
                        : cloudSynced
                          ? 'Sync Changes to Cloud'
                          : 'Save & Sync to Cloud'}
                    </button>
                  </div>
                </div>
              )}

              {cloudStatusMessage && (
                <div className="text-[11px] font-medium text-[#BE185D]">
                  {cloudStatusMessage}
                </div>
              )}
            </div>

            {/* Pink Swan Shade Picker */}
            <div>
              <label className="block text-xs font-semibold text-[#1F171A] mb-2">
                Pink Swan Finish
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SWAN_SHADES.map((item) => {
                  const active = item.id === config.shadeId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChange({ ...config, shadeId: item.id })}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[#BE185D] bg-[#FFF5F7] text-[#1F171A]'
                          : 'border-[rgba(190,24,93,0.14)] bg-white text-[#6E5B62] hover:border-[#F472B6]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                        style={{ backgroundColor: item.bodyMid }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-medium truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Metallic Keyring Clasp */}
            <div>
              <label className="block text-xs font-semibold text-[#1F171A] mb-2">
                Keyring Hardware
              </label>
              <div className="grid grid-cols-3 gap-2">
                {CLASP_STYLES.map((item) => {
                  const active = item.id === config.claspId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChange({ ...config, claspId: item.id })}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[#BE185D] bg-[#FFF5F7] text-[#1F171A]'
                          : 'border-[rgba(190,24,93,0.14)] bg-white text-[#6E5B62] hover:border-[#F472B6]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                        style={{ background: `linear-gradient(135deg, ${item.light}, ${item.mid}, ${item.dark})` }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-medium truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Engraving & Wing Label */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="swan-engraving" className="block text-xs font-semibold text-[#1F171A] mb-1">
                  Collar Tag Engraving
                </label>
                <input
                  id="swan-engraving"
                  type="text"
                  maxLength={16}
                  value={config.engraving}
                  onChange={(e) => onChange({ ...config, engraving: e.target.value })}
                  placeholder="Forever Us"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
              </div>
              <div>
                <label htmlFor="swan-qr-label" className="block text-xs font-semibold text-[#1F171A] mb-1">
                  Wing Prompt Text
                </label>
                <input
                  id="swan-qr-label"
                  type="text"
                  maxLength={18}
                  value={config.qrFrameLabel}
                  onChange={(e) => onChange({ ...config, qrFrameLabel: e.target.value })}
                  placeholder="Scan Me"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
              </div>
            </div>

            {/* QR Destination URL */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="swan-qr-url" className="text-xs font-semibold text-[#1F171A]">
                  QR Code Destination URL
                </label>
                {config.customTargetUrl && (
                  <button
                    type="button"
                    onClick={() => onChange({ ...config, customTargetUrl: '' })}
                    className="inline-flex items-center gap-1 text-xs text-[#BE185D] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset to live URL
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  id="swan-qr-url"
                  type="url"
                  value={config.customTargetUrl}
                  onChange={(e) => onChange({ ...config, customTargetUrl: e.target.value })}
                  placeholder={defaultKeepsakeUrl}
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="px-3 py-2 text-xs font-medium rounded-xl border border-[rgba(190,24,93,0.18)] text-[#1F171A] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedUrl ? (
                    <span className="inline-flex items-center gap-1 text-[#BE185D]">
                      <Check className="w-3.5 h-3.5" /> Copied
                    </span>
                  ) : (
                    'Copy Link'
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[rgba(190,24,93,0.1)] flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onPreviewScan}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Preview Scan View
            </button>
            <button
              type="button"
              onClick={onExportHtml}
              disabled={isExportingHtml}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border border-[rgba(190,24,93,0.25)] bg-[#FFF5F7] text-[#BE185D] hover:bg-[#FCE7F3] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <ExternalLink className="w-4 h-4" />
              {isExportingHtml ? 'Packaging HTML...' : 'Export Romantic .html'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
