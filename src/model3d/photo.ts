/** Web-only helpers: shrink a picked photo to a small, permanent data URI and read its main colour. */
import type { ColorFamily } from '../storage/types';

export interface PhotoInfo { uri: string; hex: string; colorName: string; family: ColorFamily }

function hsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s, l };
}

export function nameColor(r: number, g: number, b: number): { colorName: string; family: ColorFamily } {
  const { h, s, l } = hsl(r, g, b);
  if (l < 0.14) return { colorName: 'black', family: 'neutral' };
  if (s < 0.14) return l > 0.85 ? { colorName: 'white', family: 'light' } : l > 0.6 ? { colorName: 'grey', family: 'light' } : { colorName: 'charcoal', family: 'neutral' };
  if (l > 0.82) return { colorName: 'cream', family: 'light' };
  if (h < 15 || h >= 340) return { colorName: l < 0.3 ? 'burgundy' : 'red', family: 'red' };
  if (h < 50) return { colorName: l < 0.4 ? 'brown' : 'tan', family: 'earth' };
  if (h < 70) return { colorName: 'olive', family: 'earth' };
  if (h < 170) return { colorName: 'green', family: 'green' };
  if (h < 260) return { colorName: l < 0.3 ? 'navy' : 'blue', family: 'blue' };
  return { colorName: 'purple', family: 'neutral' };
}

export async function preparePhoto(uri: string, max = 1024): Promise<PhotoInfo> {
  const bmp = await createImageBitmap(await (await fetch(uri)).blob());
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  // average the centre of the photo, skipping near-white backdrop pixels
  const x = Math.floor(c.width * 0.3), y = Math.floor(c.height * 0.3);
  const d = ctx.getImageData(x, y, Math.max(1, Math.floor(c.width * 0.4)), Math.max(1, Math.floor(c.height * 0.4))).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) {
    if (d[i + 3] < 200 || (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235)) continue;
    r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
  }
  if (!n) { r = g = b = 154; n = 1; }
  r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
  const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  return { uri: c.toDataURL('image/jpeg', 0.85), hex, ...nameColor(r, g, b) };
}
