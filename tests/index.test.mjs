import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  formatByteSize,
  parseHexColor,
  computePixelLuminancePercent,
  analyzePixelBufferLuminance,
  calculateIconDrawGeometry,
  createBinaryIcoFile,
  parseIcoBuffer,
  normalizeManifestBasePath,
  buildManifestJson,
  buildHtmlHeadSnippet,
  buildNextJsMetadataSnippet,
} from '../dist/index.js';

function createMockPngBlob(byteLength = 128) {
  const bytes = new Uint8Array(byteLength);
  bytes[0] = 0x89;
  bytes[1] = 0x50;
  bytes[2] = 0x4e;
  bytes[3] = 0x47;
  bytes[4] = 0x0d;
  bytes[5] = 0x0a;
  bytes[6] = 0x1a;
  bytes[7] = 0x0a;
  for (let i = 8; i < byteLength; i++) bytes[i] = i % 256;
  return new Blob([bytes], { type: 'image/png' });
}

describe('binary-ico-favicon core engine', () => {
  test('packs 16x16, 32x32, and 48x48 PNG blobs into a valid binary .ico container', async () => {
    const icoBlob = await createBinaryIcoFile([
      { size: 16, blob: createMockPngBlob(140) },
      { size: 32, blob: createMockPngBlob(280) },
      { size: 48, blob: createMockPngBlob(520) },
    ]);

    assert.equal(icoBlob.type, 'image/x-icon');
    assert.equal(icoBlob.size, 6 + 48 + 140 + 280 + 520);

    const parsed = parseIcoBuffer(await icoBlob.arrayBuffer());
    assert.equal(parsed.isValidIco, true);
    assert.equal(parsed.count, 3);
    assert.equal(parsed.includes48x48, true);
    assert.equal(parsed.entries[0].imageOffset, 54);
    assert.equal(parsed.entries[1].imageOffset, 54 + 140);
    assert.equal(parsed.entries[2].imageOffset, 54 + 140 + 280);
    assert.equal(parsed.entries[2].hasPngSignature, true);
  });

  test('computes W3C 80% Maskable safe-zone geometry', () => {
    const geom = calculateIconDrawGeometry(512, 800, 400, 20, 22, true);
    assert.equal(geom.radius, 0);
    assert.equal(geom.finalW, 308);
    assert.equal(geom.finalH, 154);
    assert.equal(geom.isWithinSafeZone, true);
  });

  test('detects dark-mode and light-mode contrast risks on transparent icons', () => {
    const darkRgba = new Uint8ClampedArray(100 * 4);
    for (let i = 50; i < 100; i++) {
      darkRgba[i * 4 + 0] = 17;
      darkRgba[i * 4 + 1] = 24;
      darkRgba[i * 4 + 2] = 39;
      darkRgba[i * 4 + 3] = 255;
    }
    assert.equal(analyzePixelBufferLuminance(darkRgba, true).triggersDarkModeWarning, true);
    assert.equal(analyzePixelBufferLuminance(darkRgba, false).triggersDarkModeWarning, false);

    const whiteRgba = new Uint8ClampedArray(100 * 4);
    for (let i = 50; i < 100; i++) {
      whiteRgba[i * 4 + 0] = 255;
      whiteRgba[i * 4 + 1] = 255;
      whiteRgba[i * 4 + 2] = 255;
      whiteRgba[i * 4 + 3] = 255;
    }
    assert.equal(analyzePixelBufferLuminance(whiteRgba, true).triggersLightModeWarning, true);
  });

  test('builds site.webmanifest, HTML <head>, and Next.js Metadata snippets', () => {
    const meta = {
      appName: 'Demo App',
      shortName: 'Demo',
      themeColor: '#4f46e5',
      backgroundColor: '#0f172a',
      basePath: '/icons',
    };
    assert.equal(normalizeManifestBasePath('/icons'), '/icons/');
    const manifest = JSON.parse(buildManifestJson(meta));
    assert.equal(manifest.icons.length, 3);
    assert.equal(manifest.icons[2].purpose, 'maskable');
    assert.ok(buildHtmlHeadSnippet(meta).includes('/icons/favicon.ico'));
    assert.ok(buildNextJsMetadataSnippet(meta).includes("manifest: '/icons/site.webmanifest'"));
    assert.deepEqual(parseHexColor('#fff'), { r: 255, g: 255, b: 255 });
    assert.equal(computePixelLuminancePercent(0, 0, 0), 0);
    assert.equal(formatByteSize(2048), '2.0 KB');
  });
});
