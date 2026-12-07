import { calculateDistanceMeters } from './geo.util';

describe('calculateDistanceMeters (Haversine Geofencing)', () => {
  it('returns 0 for identical coordinates', () => {
    expect(calculateDistanceMeters(-6.2088, 106.8456, -6.2088, 106.8456)).toBe(0);
  });

  it('accurately measures short classroom distances within 50m radius', () => {
    // ~15m offset
    const d = calculateDistanceMeters(-6.2088, 106.8456, -6.2089, 106.8457);
    expect(d).toBeGreaterThan(10);
    expect(d).toBeLessThan(30);
  });

  it('detects when a student is outside a 50m geofence', () => {
    // ~500m away
    const d = calculateDistanceMeters(-6.2088, 106.8456, -6.2133, 106.8456);
    expect(d).toBeGreaterThan(400);
  });
});
