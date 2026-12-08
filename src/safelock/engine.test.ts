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
  hasRequiredPermissions,
  isFlagSecureScreen,
  markAppUnlocked,
  serializePersistedState,
  shouldTriggerLockScreen,
  validatePinFormat,
} from './engine';

test('PBKDF2 hashes secrets with unique salts and verifies accurately', async () => {
  const first = await hashSecretPbkdf2('482910');
  const second = await hashSecretPbkdf2('482910');

  assert.notEqual(first.saltBase64, second.saltBase64);
  assert.notEqual(first.hashBase64, second.hashBase64);
  assert.equal(await verifySecretPbkdf2('482910', first.hashBase64, first.saltBase64), true);
  assert.equal(await verifySecretPbkdf2('482911', first.hashBase64, first.saltBase64), false);

  const answerHash = await hashSecretPbkdf2(normalizeSecurityAnswer('  Buddy  '));
  assert.equal(
    await verifySecretPbkdf2(
      normalizeSecurityAnswer('buddy'),
      answerHash.hashBase64,
      answerHash.saltBase64
    ),
    true
  );
});

test('5 failed attempts trigger a 30-second lockout that survives persistence', () => {
  let attempts = 0;
  const startMs = 1_700_000_000_000;

  for (let i = 1; i <= 4; i++) {
    const res = applyFailedAttempt(attempts, startMs);
    assert.equal(res.triggeredLockout, false);
    assert.equal(res.failedAttempts, i);
    attempts = res.failedAttempts;
  }

  const fifth = applyFailedAttempt(attempts, startMs);
  assert.equal(fifth.triggeredLockout, true);
  assert.equal(fifth.failedAttempts, 0);
  assert.equal(fifth.lockoutUntilMs, startMs + 30_000);

  // Serialize and restore (simulated process restart)
  const persisted = {
    ...createInitialPersistedState(),
    failedAttempts: fifth.failedAttempts,
    lockoutUntilMs: fifth.lockoutUntilMs,
  };
  const restored = deserializePersistedState(serializePersistedState(persisted));
  assert.ok(restored);
  assert.equal(getLockoutRemainingSeconds(restored.lockoutUntilMs, startMs + 10_000), 20);
  assert.equal(getLockoutRemainingSeconds(restored.lockoutUntilMs, startMs + 30_001), 0);
});

test('Locking engine ignores SafeLock package and enforces relock timing policies', () => {
  const perms = {
    usageAccess: true,
    overlay: true,
    notifications: true,
    batteryOptimizationIgnored: true,
  };
  assert.equal(hasRequiredPermissions(perms), true);

  const targetPkg = 'com.vaultbank.mobile';
  const lockedPackages = [targetPkg];
  const emptySession = clearSessionOnScreenOff();

  // SafeLock itself must never trigger lock loop
  const selfCheck = shouldTriggerLockScreen({
    foregroundPackage: SAFELOCK_PACKAGE_NAME,
    protectionEnabled: true,
    permissions: perms,
    lockedPackages: [SAFELOCK_PACKAGE_NAME, targetPkg],
    relockTiming: 'IMMEDIATELY',
    session: emptySession,
    nowMs: 1_000,
  });
  assert.equal(selfCheck.shouldLock, false);

  // Opening a locked app triggers lock screen
  const firstOpen = shouldTriggerLockScreen({
    foregroundPackage: targetPkg,
    protectionEnabled: true,
    permissions: perms,
    lockedPackages,
    relockTiming: 'IMMEDIATELY',
    session: emptySession,
    nowMs: 1_000,
  });
  assert.equal(firstOpen.shouldLock, true);

  // Once unlocked, stays open while still in foreground
  const unlockedSession = markAppUnlocked(firstOpen.nextSession, targetPkg, 2_000);
  const stillOpen = shouldTriggerLockScreen({
    foregroundPackage: targetPkg,
    protectionEnabled: true,
    permissions: perms,
    lockedPackages,
    relockTiming: 'IMMEDIATELY',
    session: unlockedSession,
    nowMs: 3_000,
  });
  assert.equal(stillOpen.shouldLock, false);

  // Leaving to another app immediately relocks under IMMEDIATELY policy
  const switchAway = shouldTriggerLockScreen({
    foregroundPackage: 'com.android.launcher',
    protectionEnabled: true,
    permissions: perms,
    lockedPackages,
    relockTiming: 'IMMEDIATELY',
    session: stillOpen.nextSession,
    nowMs: 4_000,
  });
  const returnToTarget = shouldTriggerLockScreen({
    foregroundPackage: targetPkg,
    protectionEnabled: true,
    permissions: perms,
    lockedPackages,
    relockTiming: 'IMMEDIATELY',
    session: switchAway.nextSession,
    nowMs: 5_000,
  });
  assert.equal(returnToTarget.shouldLock, true);

  // AFTER_1_MINUTE stays unlocked for 59s and relocks after 60s
  const oneMinUnlocked = markAppUnlocked(emptySession, targetPkg, 10_000);
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages,
      relockTiming: 'AFTER_1_MINUTE',
      session: oneMinUnlocked,
      nowMs: 69_000,
    }).shouldLock,
    false
  );
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages,
      relockTiming: 'AFTER_1_MINUTE',
      session: oneMinUnlocked,
      nowMs: 70_001,
    }).shouldLock,
    true
  );

  // AFTER_SCREEN_OFF stays unlocked until screen-off clears session
  const screenOffCleared = clearSessionOnScreenOff();
  assert.equal(
    shouldTriggerLockScreen({
      foregroundPackage: targetPkg,
      protectionEnabled: true,
      permissions: perms,
      lockedPackages,
      relockTiming: 'AFTER_SCREEN_OFF',
      session: screenOffCleared,
      nowMs: 90_000,
    }).shouldLock,
    true
  );
});

test('PIN validation and FLAG_SECURE screen classification', () => {
  assert.equal(validatePinFormat('123'), 'PIN must be 4 to 6 digits.');
  assert.equal(validatePinFormat('1234'), null);
  assert.equal(validatePinFormat('123456'), null);
  assert.equal(validatePinFormat('1234567'), 'PIN must be 4 to 6 digits.');
  assert.equal(validatePinFormat('12ab'), 'PIN must contain digits only.');

  assert.equal(isFlagSecureScreen('com.vaultbank.mobile', 'HOME'), true);
  assert.equal(isFlagSecureScreen(null, 'PIN_SETUP'), true);
  assert.equal(isFlagSecureScreen(null, 'SELF_LOCK'), true);
  assert.equal(isFlagSecureScreen(null, 'HOME'), false);
  assert.equal(isFlagSecureScreen(null, 'WELCOME'), false);
});
