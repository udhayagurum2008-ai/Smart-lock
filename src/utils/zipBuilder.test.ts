import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipArchive } from './zipBuilder';
import { ANDROID_PROJECT_FILES } from '../androidProject';

test('ZIP builder packages all native Android project files with valid PKZIP signatures', () => {
  assert.ok(ANDROID_PROJECT_FILES.length >= 18);

  const bytes = buildZipArchive(
    ANDROID_PROJECT_FILES.map((f) => ({ path: `SafeLock/${f.path}`, content: f.content }))
  );

  // Local file header starts with PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  // End of central directory signature PK\x05\x06 at tail - 22
  const eocdStart = bytes.length - 22;
  assert.equal(bytes[eocdStart], 0x50);
  assert.equal(bytes[eocdStart + 1], 0x4b);
  assert.equal(bytes[eocdStart + 2], 0x05);
  assert.equal(bytes[eocdStart + 3], 0x06);

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entryCount = view.getUint16(eocdStart + 10, true);
  assert.equal(entryCount, ANDROID_PROJECT_FILES.length);
});

test('AndroidManifest.xml strictly obeys offline, allowBackup=false, queries, and specialUse rules', () => {
  const manifest = ANDROID_PROJECT_FILES.find((f) => f.path.endsWith('AndroidManifest.xml'));
  assert.ok(manifest);
  assert.equal(manifest.content.includes('android.permission.INTERNET'), false);
  assert.equal(manifest.content.includes('QUERY_ALL_PACKAGES'), false);
  assert.equal(manifest.content.includes('android:allowBackup="false"'), true);
  assert.equal(manifest.content.includes('android.intent.category.LAUNCHER'), true);
  assert.equal(manifest.content.includes('foregroundServiceType="specialUse"'), true);
  assert.equal(manifest.content.includes('PROPERTY_SPECIAL_USE_FGS_SUBTYPE'), true);
  assert.equal(manifest.content.includes('USE_BIOMETRIC'), true);
  assert.equal(manifest.content.includes('BootReceiver'), true);
});
