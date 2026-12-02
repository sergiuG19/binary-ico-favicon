export interface IconStyleConfig {
  backgroundColor: string;     // e.g. '#4f46e5'
  backgroundGradientEnd?: string; // e.g. '#06b6d4'
  useGradient?: boolean;       // solid vs linear gradient
  gradientAngle?: number;      // e.g. 135
  transparentBg: boolean;      // true for standard favicon, forced false on iOS/Maskable
  paddingPercent: number;      // 0 to 35 (e.g. 10 for normal, 20+ for Android Maskable)
  borderRadiusPercent: number; // 0 = square, 22 = squircle, 50 = circle
}

export interface ManifestMetadata {
  appName: string;
  shortName: string;
  themeColor: string;
  backgroundColor: string;
  basePath: string; // e.g. '/' or '/icons/'
}

export interface DarkModeAuditResult {
  hasTransparency: boolean;
  transparentPixelRatio: number;
  averageLuminance: number; // 0 - 100
  darkPixelRatio: number;   // ratio of visible pixels with luminance < 25%
  lightPixelRatio: number;  // ratio of visible pixels with luminance > 85%
  triggersDarkModeWarning: boolean;
  triggersLightModeWarning: boolean;
}

export interface MaskableSafeZoneGeometry {
  targetSize: number;
  padPx: number;
  drawArea: number;
  scale: number;
  finalW: number;
  finalH: number;
  offsetX: number;
  offsetY: number;
  radius: number;
  safeZoneRadiusPx: number;
  safeZoneDiameterPx: number;
  isWithinSafeZone: boolean;
}

export interface IcoDirectoryEntryInfo {
  width: number;
  height: number;
  colorCount: number;
  planes: number;
  bitCount: number;
  bytesInRes: number;
  imageOffset: number;
  hasPngSignature: boolean;
}

export interface ParsedIcoInfo {
  reserved: number;
  type: number;
  count: number;
  isValidIco: boolean;
  includes48x48: boolean;
  entries: IcoDirectoryEntryInfo[];
}

export interface GeneratedAssetFile {
  fileName: string;
  sizeLabel: string;
  dimensions: string;
  purpose: string;
  blob: Blob;
  bytes: number;
}

export interface CompleteIconBundleResult {
  zipBlob: Blob;
  faviconIcoBlob: Blob;
  manifestJsonString: string;
  htmlCode: string;
  nextJsCode: string;
  assets: GeneratedAssetFile[];
}

/**
 * Formats byte count into human-readable B, KB, or MB.
 */
export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Normalizes a hex color string to #rrggbb and parses RGB channels (0-255).
 */
export function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#4f46e5').replace(/^#/, '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 0;
    const g = parseInt(clean[1] + clean[1], 16) || 0;
    const b = parseInt(clean[2] + clean[2], 16) || 0;
    return { r, g, b };
  }
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return { r, g, b };
}

/**
 * Computes relative perceptual luminance (0 - 100%) from RGB (0 - 255).
 */
export function computePixelLuminancePercent(r: number, g: number, b: number): number {
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return Math.max(0, Math.min(100, Number((lum * 100).toFixed(2))));
}

/**
 * Analyzes an RGBA pixel buffer for Dark Mode invisibility risks on transparent backgrounds.
 * Triggers an Amber warning when transparentBg is active and visible pixels are predominantly dark (luminance < 25%).
 */
export function analyzePixelBufferLuminance(
  rgbaData: Uint8ClampedArray | Uint8Array | number[],
  transparentBgConfig: boolean
): DarkModeAuditResult {
  const totalPixels = Math.floor(rgbaData.length / 4);
  if (totalPixels === 0) {
    return {
      hasTransparency: false,
      transparentPixelRatio: 0,
      averageLuminance: 50,
      darkPixelRatio: 0,
      lightPixelRatio: 0,
      triggersDarkModeWarning: false,
      triggersLightModeWarning: false,
    };
  }

  let transparentPixels = 0;
  let visiblePixels = 0;
  let darkPixels = 0;
  let lightPixels = 0;
  let luminanceSum = 0;

  for (let i = 0; i < rgbaData.length; i += 4) {
    const r = rgbaData[i];
    const g = rgbaData[i + 1];
    const b = rgbaData[i + 2];
    const a = rgbaData[i + 3];

    if (a <= 32) {
      transparentPixels++;
    } else {
      visiblePixels++;
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const lumPct = lum * 100;
      luminanceSum += lumPct;
      if (lumPct < 25) {
        darkPixels++;
      } else if (lumPct > 85) {
        lightPixels++;
      }
    }
  }

  const transparentPixelRatio = Number((transparentPixels / totalPixels).toFixed(4));
  const hasTransparency = transparentBgConfig && transparentPixelRatio > 0.12;
  const averageLuminance =
    visiblePixels > 0 ? Number((luminanceSum / visiblePixels).toFixed(2)) : 50;
  const darkPixelRatio =
    visiblePixels > 0 ? Number((darkPixels / visiblePixels).toFixed(4)) : 0;
  const lightPixelRatio =
    visiblePixels > 0 ? Number((lightPixels / visiblePixels).toFixed(4)) : 0;

  const triggersDarkModeWarning =
    hasTransparency && visiblePixels > 0 && (averageLuminance < 25 || darkPixelRatio >= 0.65);

  const triggersLightModeWarning =
    hasTransparency && visiblePixels > 0 && averageLuminance > 88 && lightPixelRatio >= 0.75;

  return {
    hasTransparency,
    transparentPixelRatio,
    averageLuminance,
    darkPixelRatio,
    lightPixelRatio,
    triggersDarkModeWarning,
    triggersLightModeWarning,
  };
}

/**
 * Calculates exact mathematical centering, aspect-ratio scaling, and W3C 80% Maskable Safe-Zone geometry.
 */
export function calculateIconDrawGeometry(
  targetSize: number,
  srcWidth: number,
  srcHeight: number,
  paddingPercent: number,
  borderRadiusPercent: number,
  forceSolidBackground: boolean = false
): MaskableSafeZoneGeometry {
  const safeTarget = Math.max(1, targetSize);
  const clampedPad = Math.max(0, Math.min(45, paddingPercent));
  const clampedRadius = Math.max(0, Math.min(50, borderRadiusPercent));

  const radius = forceSolidBackground
    ? 0
    : Number(((safeTarget * clampedRadius) / 100).toFixed(2));

  const padPx = Math.round((safeTarget * clampedPad) / 100);
  const drawArea = Math.max(1, safeTarget - padPx * 2);

  const validSrcW = srcWidth > 0 ? srcWidth : safeTarget;
  const validSrcH = srcHeight > 0 ? srcHeight : safeTarget;
  const scale = Math.min(drawArea / validSrcW, drawArea / validSrcH);
  const finalW = Number((validSrcW * scale).toFixed(2));
  const finalH = Number((validSrcH * scale).toFixed(2));
  const offsetX = Number(((safeTarget - finalW) / 2).toFixed(2));
  const offsetY = Number(((safeTarget - finalH) / 2).toFixed(2));

  // W3C Maskable Icon safe zone is a centered circle with diameter = 80% of canvas size (radius = 40%)
  const safeZoneDiameterPx = Number((safeTarget * 0.8).toFixed(2));
  const safeZoneRadiusPx = Number((safeTarget * 0.4).toFixed(2));

  // A square bounding box of drawArea fits inside the 80% circle diameter when padding >= 10% per side
  // (or strictly inside circle corner-to-corner when padding >= ~14.6%, and W3C recommended margin is 10%-20%)
  const isWithinSafeZone = clampedPad >= 10;

  return {
    targetSize: safeTarget,
    padPx,
    drawArea,
    scale: Number(scale.toFixed(4)),
    finalW,
    finalH,
    offsetX,
    offsetY,
    radius,
    safeZoneRadiusPx,
    safeZoneDiameterPx,
    isWithinSafeZone,
  };
}

/**
 * Packs multiple PNG Blobs (16x16, 32x32, 48x48) into a genuine binary Microsoft ICONDIR (.ico) file.
 * Includes the 48x48 resolution required by Google Search Central guidelines.
 */
export const createBinaryIcoFile = async (
  pngImages: Array<{ size: number; blob: Blob }>
): Promise<Blob> => {
  const buffers = await Promise.all(
    pngImages.map(async (item) => ({
      size: item.size,
      bytes: new Uint8Array(await item.blob.arrayBuffer()),
    }))
  );

  const count = buffers.length;
  const headerSize = 6;
  const directoryEntrySize = 16;
  const totalHeaderSize = headerSize + count * directoryEntrySize;

  const totalBytes =
    totalHeaderSize + buffers.reduce((acc, item) => acc + item.bytes.byteLength, 0);

  const outputBuffer = new ArrayBuffer(totalBytes);
  const view = new DataView(outputBuffer);
  const uint8Out = new Uint8Array(outputBuffer);

  // 1. Write ICONDIR Header (6 bytes)
  view.setUint16(0, 0, true);     // Reserved (must be 0)
  view.setUint16(2, 1, true);     // Resource type: 1 = ICO
  view.setUint16(4, count, true); // Number of images in container (e.g., 3)

  // 2. Write one ICONDIRENTRY (16 bytes) for each resolution
  let currentOffset = totalHeaderSize;

  buffers.forEach((img, index) => {
    const entryOffset = headerSize + index * directoryEntrySize;
    const dimensionByte = img.size >= 256 ? 0 : img.size;

    view.setUint8(entryOffset + 0, dimensionByte);               // Width (16, 32, 48)
    view.setUint8(entryOffset + 1, dimensionByte);               // Height (16, 32, 48)
    view.setUint8(entryOffset + 2, 0);                           // Color palette (0 = no palette)
    view.setUint8(entryOffset + 3, 0);                           // Reserved (0)
    view.setUint16(entryOffset + 4, 1, true);                    // Color planes (1)
    view.setUint16(entryOffset + 6, 32, true);                   // Bits per pixel (32-bit RGBA)
    view.setUint32(entryOffset + 8, img.bytes.byteLength, true); // Image size in bytes
    view.setUint32(entryOffset + 12, currentOffset, true);       // Offset where PNG data starts

    // Copy PNG bytes at the calculated offset
    uint8Out.set(img.bytes, currentOffset);
    currentOffset += img.bytes.byteLength;
  });

  return new Blob([outputBuffer], { type: 'image/x-icon' });
};

/**
 * Inspects and validates a binary .ico ArrayBuffer according to the ICONDIR specification.
 */
export function parseIcoBuffer(buffer: ArrayBuffer): ParsedIcoInfo {
  if (buffer.byteLength < 6) {
    return {
      reserved: -1,
      type: -1,
      count: 0,
      isValidIco: false,
      includes48x48: false,
      entries: [],
    };
  }

  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const reserved = view.getUint16(0, true);
  const type = view.getUint16(2, true);
  const count = view.getUint16(4, true);

  const entries: IcoDirectoryEntryInfo[] = [];
  const headerSize = 6;
  const entrySize = 16;

  if (buffer.byteLength < headerSize + count * entrySize) {
    return {
      reserved,
      type,
      count,
      isValidIco: false,
      includes48x48: false,
      entries: [],
    };
  }

  for (let i = 0; i < count; i++) {
    const offset = headerSize + i * entrySize;
    const rawW = view.getUint8(offset + 0);
    const rawH = view.getUint8(offset + 1);
    const width = rawW === 0 ? 256 : rawW;
    const height = rawH === 0 ? 256 : rawH;
    const colorCount = view.getUint8(offset + 2);
    const planes = view.getUint16(offset + 4, true);
    const bitCount = view.getUint16(offset + 6, true);
    const bytesInRes = view.getUint32(offset + 8, true);
    const imageOffset = view.getUint32(offset + 12, true);

    // Check PNG magic bytes: 0x89 0x50 0x4E 0x47
    const hasPngSignature =
      imageOffset + 4 <= bytes.byteLength &&
      bytes[imageOffset] === 0x89 &&
      bytes[imageOffset + 1] === 0x50 &&
      bytes[imageOffset + 2] === 0x4e &&
      bytes[imageOffset + 3] === 0x47;

    entries.push({
      width,
      height,
      colorCount,
      planes,
      bitCount,
      bytesInRes,
      imageOffset,
      hasPngSignature,
    });
  }

  const isValidIco =
    reserved === 0 &&
    type === 1 &&
    count > 0 &&
    entries.every((e) => e.bytesInRes > 0 && e.imageOffset + e.bytesInRes <= buffer.byteLength);

  const includes48x48 = entries.some((e) => e.width === 48 && e.height === 48);

  return {
    reserved,
    type,
    count,
    isValidIco,
    includes48x48,
    entries,
  };
}

/**
 * Helper to draw a rounded rectangle path compatible with all modern & legacy Canvas 2D contexts.
 */
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }
}

/**
 * Renders the icon at any target pixel resolution, preventing black background artifacts on iOS (apple-touch-icon)
 * and framing the PWA icon inside the 80% safe zone for Android Maskable icons.
 */
export const renderIconAtSize = (
  sourceImage: HTMLImageElement | HTMLCanvasElement,
  targetSize: number,
  config: IconStyleConfig,
  forceSolidBackground: boolean = false
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return reject(new Error('Canvas context unavailable'));

    // High-quality bicubic/lanczos interpolation for crisp 16x16 and 32x32 downscaling
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const useSolidBg = forceSolidBackground || !config.transparentBg;
    const srcW = sourceImage.width || targetSize;
    const srcH = sourceImage.height || targetSize;

    const geom = calculateIconDrawGeometry(
      targetSize,
      srcW,
      srcH,
      config.paddingPercent,
      config.borderRadiusPercent,
      forceSolidBackground
    );

    // 1. Draw background (if enabled or mandatory for iOS / Maskable)
    if (useSolidBg) {
      if (config.useGradient && config.backgroundGradientEnd) {
        const angleRad = ((config.gradientAngle ?? 135) * Math.PI) / 180;
        const cx = targetSize / 2;
        const cy = targetSize / 2;
        const len = targetSize * 0.7071;
        const x1 = cx - Math.cos(angleRad) * len;
        const y1 = cy - Math.sin(angleRad) * len;
        const x2 = cx + Math.cos(angleRad) * len;
        const y2 = cy + Math.sin(angleRad) * len;
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, config.backgroundColor || '#4f46e5');
        grad.addColorStop(1, config.backgroundGradientEnd);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = config.backgroundColor || '#ffffff';
      }
      traceRoundedRect(ctx, 0, 0, targetSize, targetSize, geom.radius);
      ctx.fill();
    } else if (geom.radius > 0) {
      traceRoundedRect(ctx, 0, 0, targetSize, targetSize, geom.radius);
      ctx.clip();
    }

    // 2. Draw centered & aspect-ratio locked source graphic inside Safe Zone padding
    if ( useSolidBg && geom.radius > 0 ) {
      ctx.save();
      traceRoundedRect(ctx, 0, 0, targetSize, targetSize, geom.radius);
      ctx.clip();
      ctx.drawImage(sourceImage, geom.offsetX, geom.offsetY, geom.finalW, geom.finalH);
      ctx.restore();
    } else {
      ctx.drawImage(sourceImage, geom.offsetX, geom.offsetY, geom.finalW, geom.finalH);
    }

    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Blob generation failed'));
    }, 'image/png');
  });
};

/**
 * Normalizes a manifest base path so it always starts and ends with '/'.
 */
export function normalizeManifestBasePath(basePath: string): string {
  const trimmed = (basePath || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

/**
 * Builds the W3C Web App Manifest JSON string (site.webmanifest).
 */
export function buildManifestJson(meta: ManifestMetadata): string {
  const prefix = normalizeManifestBasePath(meta.basePath);
  const manifestObj = {
    name: meta.appName || 'My Web Application',
    short_name: meta.shortName || 'WebApp',
    icons: [
      {
        src: `${prefix}android-chrome-192x192.png`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${prefix}android-chrome-512x512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `${prefix}maskable-icon-512x512.png`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    theme_color: meta.themeColor || '#4f46e5',
    background_color: meta.backgroundColor || '#0f172a',
    display: 'standalone',
    start_url: '/',
  };

  return JSON.stringify(manifestObj, null, 2);
}

/**
 * Builds the HTML5 <head> installation snippet compliant with Google Search Central (48x48 multiple).
 */
export function buildHtmlHeadSnippet(meta: ManifestMetadata): string {
  const prefix = normalizeManifestBasePath(meta.basePath);
  return [
    `<!-- Standard Favicon & Google Search (48x48 multiple) -->`,
    `<link rel="icon" href="${prefix}favicon.ico" sizes="48x48" />`,
    `<link rel="icon" type="image/png" sizes="16x16" href="${prefix}favicon-16x16.png" />`,
    `<link rel="icon" type="image/png" sizes="32x32" href="${prefix}favicon-32x32.png" />`,
    `<link rel="icon" type="image/png" sizes="48x48" href="${prefix}favicon-48x48.png" />`,
    `<link rel="icon" type="image/png" sizes="96x96" href="${prefix}favicon-96x96.png" />`,
    `<!-- Apple iOS Home Screen -->`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${prefix}apple-touch-icon.png" />`,
    `<!-- Android & PWA Web App Manifest -->`,
    `<link rel="manifest" href="${prefix}site.webmanifest" />`,
    `<meta name="theme-color" content="${meta.themeColor || '#4f46e5'}" />`,
  ].join('\n');
}

/**
 * Builds the Next.js App Router (layout.tsx Metadata API) TypeScript snippet.
 */
export function buildNextJsMetadataSnippet(meta: ManifestMetadata): string {
  const prefix = normalizeManifestBasePath(meta.basePath);
  const safeTitle = (meta.appName || 'App').replace(/'/g, "\\'");
  return `import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '${safeTitle}',
  manifest: '${prefix}site.webmanifest',
  icons: {
    icon: [
      { url: '${prefix}favicon.ico', sizes: '48x48' },
      { url: '${prefix}favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '${prefix}favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '${prefix}favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '${prefix}favicon-96x96.png', sizes: '96x96', type: 'image/png' },
    ],
    apple: [
      { url: '${prefix}apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};`;
}

/**
 * Generates the complete 10-file icon bundle (favicon.ico with 16/32/48, PNGs, apple-touch-icon,
 * android-chrome 192/512, maskable 512, and site.webmanifest) and packages them into an instant ZIP archive.
 */
export const generateCompleteIconBundle = async (
  sourceImage: HTMLImageElement | HTMLCanvasElement,
  styleConfig: IconStyleConfig,
  meta: ManifestMetadata
): Promise<CompleteIconBundleResult> => {
  // 1. Generate resolutions for the binary favicon.ico container (including 48x48 for Google SERP!)
  const ico16 = await renderIconAtSize(sourceImage, 16, styleConfig);
  const ico32 = await renderIconAtSize(sourceImage, 32, styleConfig);
  const ico48 = await renderIconAtSize(sourceImage, 48, styleConfig);
  const faviconIcoBlob = await createBinaryIcoFile([
    { size: 16, blob: ico16 },
    { size: 32, blob: ico32 },
    { size: 48, blob: ico48 },
  ]);

  // 2. Generate PNG icons for Web, iOS, and Android PWA
  const png96 = await renderIconAtSize(sourceImage, 96, styleConfig);
  const apple180 = await renderIconAtSize(sourceImage, 180, styleConfig, true); // iOS requires solid background
  const android192 = await renderIconAtSize(sourceImage, 192, styleConfig);
  const android512 = await renderIconAtSize(sourceImage, 512, styleConfig);

  // For the Maskable icon, guarantee minimum 20% padding in the safe zone (Google PWA requirement)
  const maskableConfig: IconStyleConfig = {
    ...styleConfig,
    paddingPercent: Math.max(styleConfig.paddingPercent, 20),
  };
  const maskable512 = await renderIconAtSize(sourceImage, 512, maskableConfig, true);

  // 3. Build site.webmanifest, HTML5 <head>, and Next.js App Router code
  const manifestJsonString = buildManifestJson(meta);
  const htmlCode = buildHtmlHeadSnippet(meta);
  const nextJsCode = buildNextJsMetadataSnippet(meta);

  const manifestBlob = new Blob([manifestJsonString], { type: 'application/manifest+json' });

  const assets: GeneratedAssetFile[] = [
    {
      fileName: 'favicon.ico',
      sizeLabel: formatByteSize(faviconIcoBlob.size),
      dimensions: '16×16, 32×32, 48×48',
      purpose: 'Multi-Res Binary ICO (Google SERP)',
      blob: faviconIcoBlob,
      bytes: faviconIcoBlob.size,
    },
    {
      fileName: 'favicon-16x16.png',
      sizeLabel: formatByteSize(ico16.size),
      dimensions: '16×16 px',
      purpose: 'Browser Tab (1x Standard)',
      blob: ico16,
      bytes: ico16.size,
    },
    {
      fileName: 'favicon-32x32.png',
      sizeLabel: formatByteSize(ico32.size),
      dimensions: '32×32 px',
      purpose: 'Browser Tab (2x Retina)',
      blob: ico32,
      bytes: ico32.size,
    },
    {
      fileName: 'favicon-48x48.png',
      sizeLabel: formatByteSize(ico48.size),
      dimensions: '48×48 px',
      purpose: 'Google Search SERP',
      blob: ico48,
      bytes: ico48.size,
    },
    {
      fileName: 'favicon-96x96.png',
      sizeLabel: formatByteSize(png96.size),
      dimensions: '96×96 px',
      purpose: 'Google High-DPI SERP & Desktop Shortcut',
      blob: png96,
      bytes: png96.size,
    },
    {
      fileName: 'apple-touch-icon.png',
      sizeLabel: formatByteSize(apple180.size),
      dimensions: '180×180 px',
      purpose: 'Apple iOS & iPadOS Home Screen',
      blob: apple180,
      bytes: apple180.size,
    },
    {
      fileName: 'android-chrome-192x192.png',
      sizeLabel: formatByteSize(android192.size),
      dimensions: '192×192 px',
      purpose: 'Android Launcher (purpose: any)',
      blob: android192,
      bytes: android192.size,
    },
    {
      fileName: 'android-chrome-512x512.png',
      sizeLabel: formatByteSize(android512.size),
      dimensions: '512×512 px',
      purpose: 'PWA Splash Screen & Store (purpose: any)',
      blob: android512,
      bytes: android512.size,
    },
    {
      fileName: 'maskable-icon-512x512.png',
      sizeLabel: formatByteSize(maskable512.size),
      dimensions: '512×512 px',
      purpose: 'Android Adaptive Safe-Zone (purpose: maskable)',
      blob: maskable512,
      bytes: maskable512.size,
    },
    {
      fileName: 'site.webmanifest',
      sizeLabel: formatByteSize(manifestBlob.size),
      dimensions: 'JSON',
      purpose: 'W3C PWA Web App Manifest',
      blob: manifestBlob,
      bytes: manifestBlob.size,
    },
  ];

  // 4. Package everything into an instant ZIP archive using STORE compression
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  zip.file('favicon.ico', faviconIcoBlob, { compression: 'STORE' });
  zip.file('favicon-16x16.png', ico16, { compression: 'STORE' });
  zip.file('favicon-32x32.png', ico32, { compression: 'STORE' });
  zip.file('favicon-48x48.png', ico48, { compression: 'STORE' });
  zip.file('favicon-96x96.png', png96, { compression: 'STORE' });
  zip.file('apple-touch-icon.png', apple180, { compression: 'STORE' });
  zip.file('android-chrome-192x192.png', android192, { compression: 'STORE' });
  zip.file('android-chrome-512x512.png', android512, { compression: 'STORE' });
  zip.file('maskable-icon-512x512.png', maskable512, { compression: 'STORE' });
  zip.file('site.webmanifest', manifestJsonString);

  const zipBlob = await zip.generateAsync({ type: 'blob' });

  return {
    zipBlob,
    faviconIcoBlob,
    manifestJsonString,
    htmlCode,
    nextJsCode,
    assets,
  };
};
