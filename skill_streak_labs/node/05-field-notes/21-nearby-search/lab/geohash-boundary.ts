import assert from 'node:assert/strict';

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

interface Box { minLat: number; maxLat: number; minLng: number; maxLng: number }

export function encode(lat: number, lng: number, precision: number): string {
  let latLo = -90, latHi = 90, lngLo = -180, lngHi = 180;
  let hash = '';
  let bit = 0, ch = 0, even = true;
  while (hash.length < precision) {
    if (even) {
      const mid = (lngLo + lngHi) / 2;
      if (lng >= mid) { ch = (ch << 1) | 1; lngLo = mid; } else { ch <<= 1; lngHi = mid; }
    } else {
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) { ch = (ch << 1) | 1; latLo = mid; } else { ch <<= 1; latHi = mid; }
    }
    even = !even;
    if (++bit === 5) { hash += BASE32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

export function boundingBox(hash: string): Box {
  let latLo = -90, latHi = 90, lngLo = -180, lngHi = 180;
  let even = true;
  for (const c of hash) {
    const v = BASE32.indexOf(c);
    for (let b = 4; b >= 0; b--) {
      const on = ((v >> b) & 1) === 1;
      if (even) { const mid = (lngLo + lngHi) / 2; if (on) lngLo = mid; else lngHi = mid; }
      else { const mid = (latLo + latHi) / 2; if (on) latLo = mid; else latHi = mid; }
      even = !even;
    }
  }
  return { minLat: latLo, maxLat: latHi, minLng: lngLo, maxLng: lngHi };
}

export function neighbors(hash: string): string[] {
  const b = boundingBox(hash);
  const h = b.maxLat - b.minLat, w = b.maxLng - b.minLng;
  const cLat = (b.minLat + b.maxLat) / 2, cLng = (b.minLng + b.maxLng) / 2;
  const out: string[] = [];
  for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) {
    if (dx === 0 && dy === 0) continue;
    out.push(encode(cLat + dy * h, cLng + dx * w, hash.length));
  }
  return out;
}

const lat = 31.2357, lng = 29.955;
const cellA = encode(lat, lng, 6);
const box = boundingBox(cellA);
const metersPerDegLng = 111_320 * Math.cos((lat * Math.PI) / 180);
const step = 5 / metersPerDegLng;
const a = { lat, lng: box.maxLng - step };
const b = { lat, lng: box.maxLng + step };
const hashA = encode(a.lat, a.lng, 6);
const hashB = encode(b.lat, b.lng, 6);

console.log(`cell A ${cellA} spans lng [${box.minLng.toFixed(6)}, ${box.maxLng.toFixed(6)}] (~${((box.maxLng - box.minLng) * metersPerDegLng).toFixed(0)} m wide)`);
console.log(`point a (5 m west of edge) -> ${hashA}`);
console.log(`point b (5 m east of edge) -> ${hashB}`);
console.log(`distance a-b: ${(2 * step * metersPerDegLng).toFixed(1)} m`);

assert.notEqual(hashA, hashB, 'points 10 m apart should straddle the cell edge');
console.log(`prefix-only search on "${hashA}" finds b? ${hashB.startsWith(hashA)}`);
const ring = neighbors(hashA);
assert.ok(ring.includes(hashB), 'b must be in one of the 8 neighbours');
console.log(`neighbours of ${hashA}: ${ring.join(' ')}`);
console.log('OK: prefix search misses b; searching cell + 8 neighbours finds it');
