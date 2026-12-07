import { generateDynamicQrToken, verifyDynamicQrToken } from './qr-token.util';

describe('Dynamic QR Token Rotation & Verification', () => {
  const sessionId = 'session-if301-live';
  const secretSeed = 'super-secret-seed-xyz';
  const rotationSec = 15;

  it('generates and verifies a token in the current time window', () => {
    const now = 1_760_000_000_000;
    const payload = generateDynamicQrToken(sessionId, secretSeed, rotationSec, now);

    expect(payload.token).toContain('.');
    expect(payload.expiresInSec).toBeGreaterThanOrEqual(1);
    expect(payload.expiresInSec).toBeLessThanOrEqual(rotationSec);
    expect(verifyDynamicQrToken(sessionId, secretSeed, payload.token, rotationSec, now)).toBe(true);
    expect(verifyDynamicQrToken(sessionId, secretSeed, payload.qrValue, rotationSec, now)).toBe(true);
  });

  it('accepts a token from the immediately preceding window (grace period)', () => {
    const t0 = 1_760_000_000_000;
    const payload = generateDynamicQrToken(sessionId, secretSeed, rotationSec, t0);
    const tNextWindow = t0 + rotationSec * 1000;

    expect(
      verifyDynamicQrToken(sessionId, secretSeed, payload.token, rotationSec, tNextWindow),
    ).toBe(true);
  });

  it('rejects expired tokens older than 2 rotation windows and tampered signatures', () => {
    const t0 = 1_760_000_000_000;
    const payload = generateDynamicQrToken(sessionId, secretSeed, rotationSec, t0);
    const tExpired = t0 + rotationSec * 2 * 1000 + 1000;

    expect(
      verifyDynamicQrToken(sessionId, secretSeed, payload.token, rotationSec, tExpired),
    ).toBe(false);
    expect(
      verifyDynamicQrToken(sessionId, secretSeed, `${payload.windowIndex}.TAMPEREDSIG0`, rotationSec, t0),
    ).toBe(false);
  });
});
