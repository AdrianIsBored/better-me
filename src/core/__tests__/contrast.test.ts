import { contrast, fillFor, mix, readableOn, softPair, textIn, TINT } from '@/core/ui/contrast';

// Module, habit and theme colours, plus the extremes someone could pick.
const COLORS = [
  '#3B9BE8', '#E08A3C', '#A9744F', '#7C6CE0', '#7C6BD6', '#4F7DF3', '#3FA7C9', '#2FA36B', '#D9668B', '#8B7CF6',
  '#7B9CFF', '#D9534F', '#F07470', '#6B7280', '#A1A6B0', '#000000', '#FFFFFF',
];
const THEMES = [
  { card: '#FFFFFF', background: '#F4F5F7' },
  { card: '#1A1C21', background: '#0E0F12' },
];

describe('contrast', () => {
  it('measures known pairs', () => {
    expect(contrast('#000', '#FFF')).toBeCloseTo(21);
    expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
    expect(mix('#FFFFFF', '#000000', 0.5)).toBe('#808080');
  });

  it.each(COLORS)('keeps text in and on %s readable in light and dark mode', (color) => {
    expect(contrast('#FFFFFF', fillFor(color))).toBeGreaterThanOrEqual(4.5);
    for (const t of THEMES) {
      const soft = softPair(color, t);
      for (const surface of [t.card, t.background]) {
        expect(contrast(textIn(color, t), surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(soft.text, mix(color, surface, TINT))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('leaves a colour alone when it is already readable', () => {
    expect(readableOn('#1144AA', '#FFFFFF')).toBe('#1144AA');
  });
});
