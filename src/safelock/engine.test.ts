import test from 'node:test';
import assert from 'node:assert/strict';
import { hashSecretPbkdf2, normalizeSecurityAnswer, verifySecretPbkdf2 } from './crypto';
import {
  SAFELOCK_PACKAGE_NAME,
  applyFailedAttempt,
  clearSessionOnScreenOff,
  createInitialPersistedState,
  deserializePersistedState,
  getLockoutRemainingSeconds,
  getRelockDurationMs,
  grantUninstallGrace,
  hasRequiredPermissions,
  isFlagSecureScreen,
  markAppUnlocked,
  markDomainUnlocked,
  matchBlockedWebsite,
  serializePattern,
  serializePersistedState,
  shouldBlockPackageAction,
  shouldTriggerLockScreen,
  validatePasswordFormat,
  validatePatternFormat,
  validatePinFormat,
} from './engine';

test('PBKDF2 hashes PIN, password, pattern, and recovery answers with unique salts', async () => {
  const first = await hashSecretPbkdf2('482910');
  const second = await hashSecretPbkdf2('482910');
  assert.notEqual(first.saltBase64, second.saltBase64);
  assert.equal(await verifySecretPbkdf2('482910', first.hashBase64, first.saltBase64), true);
  assert.equal(await verifySecretPbkdf2('482911', first.hashBase64, first.saltBase64), false);

  const pattern = serializePattern([0, 1, 2, 5, 8]);
  const patternHash = await hashSecretPbkdf2(pattern);
  assert.equal(await verifySecretPbkdf2('0-1-2-5-8', patternHash.hashBase64, patternHash.saltBase64), true);
  assert.equal(await verifySecretPbkdf2('0-1-2-5-7', patternHash.hashBase64, patternHash.saltBase64), false);

  const schoolHash = await hashSecretPbkdf2(normalizeSecurityAnswer('  St Marys  '));
  assert.equal(
    await verifySecretPbkdf2(
      normalizeSecurityAnswer('st marys'),
      schoolHash.hashBase64,
      schoolHash.saltBase64
    ),
    true
  );
});

test('5 failed attempts trigger a 30-second lockout immune to wall-clock jump', () => {
  let attempts = 0;
  const startMs = 1_700_000_000_000;
  const elapsedMs = 5_000;

  for (let i = 1; i <= 4; i++) {
    const res = applyFailedAttempt(attempts, startMs, elapsedMs);
    assert.equal(res.triggeredLockout, false);
    assert.equal(res.failedAttempts, i);
    attempts = res.failedAttempts;
  }

  const fifth = applyFailedAttempt(attempts, startMs, elapsedMs);
  assert.equal(fifth.triggeredLockout, true);
  assert.equal(fifth.failedAttempts, 0);
  assert.equal(fifth.lockoutUntilMs, startMs + 30_000);
  assert.equal(fifth.lockoutUntilElapsedMs, elapsedMs + 30_000);

  // Advancing wall clock by 1 hour must NOT bypass monotonic lockout
  assert.equal(
    getLockoutRemainingSeconds(fifth.lockoutUntilMs, startMs + 3_600_000, fifth.lockoutUntilElapsedMs, elapsedMs + 10_000),
    20
  );
  // Once monotonic elapsed passes +30s AND epoch passed, lockout clears
  assert.equal(
    getLockoutRemainingSeconds(fifth.lockoutUntilMs, startMs + 30_001, fifth.lockoutUntilElapsedMs, elapsedMs + 30_001),
    0
  );

  // Serialize/restore preserves epoch lockout across restart
  const persisted = {
    ...createInitialPersistedState(),
    failedAttempts: fifth.failedAttempts,
    lockoutUntilMs: fifth.lockoutUntilMs,
    lockoutUntilElapsedMs: fifth.lockoutUntilElapsedMs,
  };
  const restored = deserializePersistedState(serializePersistedState(persisted));
  assert.ok(restored);
  assert.equal(getLockoutRemainingSeconds(restored.lockoutUntilMs, startMs + 10_000), 20);
  assert.equal(restored.lockoutUntilElapsedMs, 0);
});

test('supports all 6 relock timing policies accurately', () => {
  assert.equal(getRelockDurationMs('IMMEDIATELY'), 0);
  assert.equal(getRelockDurationMs('AFTER_30_SECONDS'), 30_000);
  assert.equal(getRelockDurationMs('AFTER_1_MINUTE'), 60_000);
  assert.equal(getRelockDurationMs('AFTER_5_MINUTES'), 300_000);
  assert.equal(getRelockDurationMs('AFTER_15_MINUTES'), 900_000);
  assert.equal(getRelockDurationMs('AFTER_SCREEN_OFF'), null);

  const perms = {
    usageAccess: true,
    overlay: true,
    notifications: true,
    batteryOptimizationIgnored: true,
    accessibility: true,
    deviceAdmin: true,
  };
  assert.equal(hasRequiredPermissions(perms), true);

  const targetPkg = 'com.instagram.android';
  const emptySession = clearSessionOnScreenOff();

  // SafeLock itself never locks
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: SAFELOCK_PACKAGE_NAME,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages: [SAFELOCK_PACKAGE_NAME, targetPkg],
      relockTiming: 'IMMEDIATELY',
      session: emptySession,
      nowMs: 1_000,
    }).shouldLock,
    false
  );

  // AFTER_30_SECONDS
  const s30 = markAppUnlocked(emptySession, targetPkg, 10_000);
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages: [targetPkg],
      relockTiming: 'AFTER_30_SECONDS',
      session: s30,
      nowMs: 39_000,
    }).shouldLock,
    false
  );
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages: [targetPkg],
      relockTiming: 'AFTER_30_SECONDS',
      session: s30,
      nowMs: 40_001,
    }).shouldLock,
    true
  );

  // AFTER_5_MINUTES
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages: [targetPkg],
      relockTiming: 'AFTER_5_MINUTES',
      session: s30,
      nowMs: 309_000,
    }).shouldLock,
    false
  );
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages: [targetPkg],
      relockTiming: 'AFTER_5_MINUTES',
      session: s30,
      nowMs: 310_001,
    }).shouldLock,
    true
  );

  // AFTER_15_MINUTES
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages: [targetPkg],
      relockTiming: 'AFTER_15_MINUTES',
      session: s30,
      nowMs: 909_000,
    }).shouldLock,
    false
  );
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages: [targetPkg],
      relockTiming: 'AFTER_15_MINUTES',
      session: s30,
      nowMs: 910_001,
    }).shouldLock,
    true
  );
});

test('blocks locked app websites in browsers and supports optional search keyword blocking', () => {
  const locked = ['com.instagram.android'];

  // Domain match (including subdomain and path with user ID)
  const direct = matchBlockedWebsite({
    input: 'https://m.instagram.com/my_account_id',
    lockedPackages: locked,
    websiteBlockingEnabled: true,
    blockSearchKeywords: false,
    relockTiming: 'IMMEDIATELY',
    nowMs: 1_000,
  });
  assert.equal(direct.blocked, true);
  assert.equal(direct.matchedDomain, 'instagram.com');
  assert.equal(direct.reason, 'DOMAIN');

  // Plain keyword NOT blocked when blockSearchKeywords is false
  const kwOff = matchBlockedWebsite({
    input: 'instagram login help',
    lockedPackages: locked,
    websiteBlockingEnabled: true,
    blockSearchKeywords: false,
    relockTiming: 'IMMEDIATELY',
    nowMs: 1_000,
  });
  assert.equal(kwOff.blocked, false);

  // Plain keyword IS blocked when blockSearchKeywords is true
  const kwOn = matchBlockedWebsite({
    input: 'instagram login help',
    lockedPackages: locked,
    websiteBlockingEnabled: true,
    blockSearchKeywords: true,
    relockTiming: 'IMMEDIATELY',
    nowMs: 1_000,
  });
  assert.equal(kwOn.blocked, true);
  assert.equal(kwOn.reason, 'KEYWORD');

  // Unrelated domain is never blocked
  const safe = matchBlockedWebsite({
    input: 'https://wikipedia.org/wiki/Photography',
    lockedPackages: locked,
    websiteBlockingEnabled: true,
    blockSearchKeywords: true,
    relockTiming: 'IMMEDIATELY',
    nowMs: 1_000,
  });
  assert.equal(safe.blocked, false);

  // Temporarily unlocked domain passes within relock window
  const unlocked = markDomainUnlocked(clearSessionOnScreenOff(), 'instagram.com', 1_000);
  const afterUnlock = matchBlockedWebsite({
    input: 'https://www.instagram.com',
    lockedPackages: locked,
    websiteBlockingEnabled: true,
    blockSearchKeywords: false,
    unlockedDomains: unlocked.unlockedDomains,
    relockTiming: 'AFTER_5_MINUTES',
    nowMs: 10_000,
  });
  assert.equal(afterUnlock.blocked, false);
});

test('uninstall protection blocks ONLY uninstall/delete and never blocks install/update', () => {
  const base = {
    uninstallProtectionEnabled: true,
    protectionEnabled: true,
    uninstallGraceUntilMs: 0,
    nowMs: 5_000,
  };
  assert.equal(shouldBlockPackageAction({ ...base, action: 'INSTALL' }), false);
  assert.equal(shouldBlockPackageAction({ ...base, action: 'UPDATE' }), false);
  assert.equal(shouldBlockPackageAction({ ...base, action: 'APP_INFO_OTHER' }), false);
  assert.equal(shouldBlockPackageAction({ ...base, action: 'UNINSTALL' }), true);
  assert.equal(shouldBlockPackageAction({ ...base, action: 'DELETE' }), true);

  // After successful auth, 30s grace allows completing uninstall
  const grace = grantUninstallGrace(clearSessionOnScreenOff(), 5_000);
  assert.equal(
    shouldBlockPackageAction({
      ...base,
      action: 'UNINSTALL',
      uninstallGraceUntilMs: grace.uninstallGraceUntilMs,
      nowMs: 10_000,
    }),
    false
  );
  assert.equal(
    shouldBlockPackageAction({
      ...base,
      action: 'UNINSTALL',
      uninstallGraceUntilMs: grace.uninstallGraceUntilMs,
      nowMs: 36_000,
    }),
    true
  );
});

test('validates PIN, password, pattern, and FLAG_SECURE classification', () => {
  assert.equal(validatePinFormat('123'), 'PIN must be 4 to 6 digits.');
  assert.equal(validatePinFormat('1234'), null);
  assert.equal(validatePinFormat('12ab'), 'PIN must contain digits only.');

  assert.equal(validatePasswordFormat('abc'), 'Password must be at least 4 characters.');
  assert.equal(validatePasswordFormat('MySafe!23'), null);

  assert.equal(validatePatternFormat([0, 1, 2]), 'Connect at least 4 dots for your pattern.');
  assert.equal(validatePatternFormat([0, 1, 1, 2]), 'Pattern dots cannot repeat.');
  assert.equal(validatePatternFormat([0, 1, 2, 5]), null);

  assert.equal(isFlagSecureScreen('com.instagram.android', 'HOME'), true);
  assert.equal(isFlagSecureScreen(null, 'HOME', true), true);
  assert.equal(isFlagSecureScreen(null, 'PIN_SETUP'), true);
  assert.equal(isFlagSecureScreen(null, 'SELF_LOCK'), true);
  assert.equal(isFlagSecureScreen(null, 'HOME'), false);
});
