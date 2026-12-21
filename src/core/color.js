// Pure color conversion & blending helpers (zero dependencies, browser + Node)

export const clamp = (v, lo = 0, hi = 255) => (v < lo ? lo : v > hi ? hi : v);

export function hexToRgb(hex) {
  if (Array.isArray(hex)) return [hex[0] | 0, hex[1] | 0, hex[2] | 0];
  const s = String(hex || '#888888').replace(/^#/, '').trim();
  if (s.length === 3) {
    return [
      parseInt(s[0] + s[0], 16) || 0,
      parseInt(s[1] + s[1], 16) || 0,
      parseInt(s[2] + s[2], 16) || 0,
    ];
  }
  const n = parseInt(s.slice(0, 6), 16);
  if (Number.isNaN(n)) return [128, 128, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r, g, b) {
  return (
    '#' +
    [clamp(Math.round(r)), clamp(Math.round(g)), clamp(Math.round(b))]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const mx = Math.max(rn, gn, bn);
  const mn = Math.min(rn, gn, bn);
  const d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === rn) h = ((gn - bn) / d) % 6;
    else if (mx === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, mx === 0 ? 0 : d / mx, mx];
}

export function luminance(r, g, b) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function blendRgb(a, b, t) {
  const it = 1 - t;
  return [a[0] * it + b[0] * t, a[1] * it + b[1] * t, a[2] * it + b[2] * t];
}
