/** Keeps text readable on or in any module colour (WCAG AA, 4.5:1). Rings and icons keep the bright colour. */

type Rgb = [number, number, number];

const AA = 4.5;

function parse(hex: string): Rgb {
  const h = hex.replace('#', '');
  const full = h.length < 6 ? [...h.slice(0, 3)].map((c) => c + c).join('') : h.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
}

const toHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** `color` laid over `under` at the given strength. */
export function mix(color: string, under: string, alpha: number): string {
  const a = parse(color);
  const b = parse(under);
  return toHex(a.map((v, i) => v * alpha + b[i] * (1 - alpha)) as Rgb);
}

function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The colour nearest to `color`, made darker or lighter, that can be read on every given background. */
export function readableOn(color: string, ...backgrounds: string[]): string {
  const ok = (c: string) => backgrounds.every((b) => contrast(c, b) >= AA);
  const towards = contrast('#000000', backgrounds[0]) > contrast('#FFFFFF', backgrounds[0]) ? '#000000' : '#FFFFFF';
  for (let i = 0; i < 20; i++) {
    const c = mix(towards, color, i / 20);
    if (ok(c)) return c;
  }
  return towards;
}

/** A filled background that white text can be read on. */
export const fillFor = (color: string) => readableOn(color, '#FFFFFF');

/** How strongly soft buttons and highlights are tinted. */
export const TINT = 0.13;

interface Surfaces {
  card: string;
  background: string;
}

/** Text in a module colour, straight on a card or the page. */
export const textIn = (color: string, t: Surfaces) => readableOn(color, t.card, t.background);

/** A light tint of a colour, and text in that colour that can be read on it. */
export function softPair(color: string, t: Surfaces): { background: string; text: string } {
  return {
    background: `${color.slice(0, 7)}${Math.round(TINT * 255).toString(16).padStart(2, '0')}`,
    text: readableOn(color, mix(color, t.card, TINT), mix(color, t.background, TINT)),
  };
}
