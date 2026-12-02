# binary-ico-favicon

Specification-compliant TypeScript engine for packing multi-resolution PNG blobs into genuine Microsoft binary `.ico` containers (`ICONDIR` + `ICONDIRENTRY`), parsing `.ico` headers, auditing RGBA icon luminance for Dark/Light browser chrome visibility, and generating W3C `site.webmanifest` & Next.js App Router metadata snippets.

**Live Interactive Web Tool:** [Favicon, App Icon & PWA Manifest Generator on ToolsMetrics](https://www.toolsmetrics.com/favicon-generator)

## Features

- **Genuine Binary `.ico` Packer (`createBinaryIcoFile`):** Packs `16×16`, `32×32`, and `48×48` PNG blobs using exact little-endian `ICONDIR` (6 bytes) and `ICONDIRENTRY` (16 bytes/image) binary offsets.
- **Binary `.ico` Inspector (`parseIcoBuffer`):** Validates magic headers, PNG frame signatures, and whether a `48×48` frame is present (required for Google Search SERP favicons).
- **Dark & Light Mode Visibility Auditor (`analyzePixelBufferLuminance`):** Computes ITU-R BT.709 perceptual luminance on non-transparent pixels to flag icons likely to disappear in dark or light browser tabs.
- **W3C Maskable Safe-Zone Geometry (`calculateIconDrawGeometry`):** Ensures logos fit within the 80% adaptive safe circle for Android `maskable` icons.
- **Snippet & Manifest Builders:** `buildManifestJson`, `buildHtmlHeadSnippet`, and `buildNextJsMetadataSnippet`.

## Usage

```ts
import {
  createBinaryIcoFile,
  parseIcoBuffer,
  analyzePixelBufferLuminance,
  buildManifestJson,
  buildHtmlHeadSnippet,
} from './src/index.ts';

// Pack 16x16, 32x32, and 48x48 PNG Blobs into a single binary favicon.ico
const icoBlob = await createBinaryIcoFile([
  { size: 16, blob: png16Blob },
  { size: 32, blob: png32Blob },
  { size: 48, blob: png48Blob },
]);

const info = parseIcoBuffer(await icoBlob.arrayBuffer());
console.log({ valid: info.isValidIco, includes48x48: info.includes48x48 });

// Generate W3C site.webmanifest and HTML5 <head> tags
const manifest = buildManifestJson({
  appName: 'My App',
  shortName: 'App',
  themeColor: '#4f46e5',
  backgroundColor: '#0f172a',
  basePath: '/',
});
const headTags = buildHtmlHeadSnippet({
  appName: 'My App',
  shortName: 'App',
  themeColor: '#4f46e5',
  backgroundColor: '#0f172a',
  basePath: '/',
});
```

*(Note: `generateCompleteIconBundle` uses browser Canvas APIs and `jszip`, which is listed under `optionalDependencies` so the core binary `.ico`, luminance, and manifest functions run with zero installed dependencies in Node.js 22+.)*

## Running Tests

```bash
node --test tests/**/*.test.mjs
```

## License

MIT — © 2026 [Sergiu Golub](https://www.toolsmetrics.com/about)
