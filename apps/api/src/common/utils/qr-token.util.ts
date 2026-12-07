import * as crypto from 'crypto';

export interface DynamicQrPayload {
  token: string;
  windowIndex: number;
  expiresInSec: number;
  validUntil: string;
  qrValue: string;
}

function computeWindowSignature(
  sessionId: string,
  secretSeed: string,
  windowIndex: number,
): string {
  return crypto
    .createHmac('sha256', secretSeed)
    .update(`${sessionId}:${windowIndex}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
}

/**
 * Generates a rotating HMAC-SHA256 QR token bound to a time window (e.g., every 10-15 seconds).
 */
export function generateDynamicQrToken(
  sessionId: string,
  secretSeed: string,
  rotationSeconds = 15,
  nowMs = Date.now(),
): DynamicQrPayload {
  const safeRotation = Math.max(5, rotationSeconds);
  const periodMs = safeRotation * 1000;
  const windowIndex = Math.floor(nowMs / periodMs);
  const sig = computeWindowSignature(sessionId, secretSeed, windowIndex);
  const token = `${windowIndex}.${sig}`;
  const windowEndMs = (windowIndex + 1) * periodMs;
  const expiresInSec = Math.max(1, Math.ceil((windowEndMs - nowMs) / 1000));

  return {
    token,
    windowIndex,
    expiresInSec,
    validUntil: new Date(windowEndMs).toISOString(),
    qrValue: JSON.stringify({ sessionId, token }),
  };
}

/**
 * Verifies a rotating QR token against the current time window and 1 previous grace window.
 */
export function verifyDynamicQrToken(
  sessionId: string,
  secretSeed: string,
  providedToken: string,
  rotationSeconds = 15,
  nowMs = Date.now(),
): boolean {
  if (!providedToken || typeof providedToken !== 'string') {
    return false;
  }

  // Allow raw JSON payload from QR scan or direct "windowIndex.SIG" token
  let extractedToken = providedToken.trim();
  if (extractedToken.startsWith('{')) {
    try {
      const parsed = JSON.parse(extractedToken) as { sessionId?: string; token?: string };
      if (parsed.sessionId && parsed.sessionId !== sessionId) {
        return false;
      }
      extractedToken = parsed.token ?? '';
    } catch {
      return false;
    }
  }

  const parts = extractedToken.split('.');
  if (parts.length !== 2) {
    return false;
  }

  const windowIndex = Number(parts[0]);
  const providedSig = parts[1].toUpperCase();
  if (!Number.isInteger(windowIndex) || windowIndex < 0) {
    return false;
  }

  const safeRotation = Math.max(5, rotationSeconds);
  const currentWindow = Math.floor(nowMs / (safeRotation * 1000));

  // Accept current window or immediately preceding window to tolerate minor scan/network delay
  if (windowIndex < currentWindow - 1 || windowIndex > currentWindow) {
    return false;
  }

  const expectedSig = computeWindowSignature(sessionId, secretSeed, windowIndex);
  return crypto.timingSafeEqual(
    Buffer.from(providedSig.padEnd(12, '0').slice(0, 12)),
    Buffer.from(expectedSig),
  );
}
