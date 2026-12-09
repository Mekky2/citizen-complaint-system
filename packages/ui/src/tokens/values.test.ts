import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./values.css', import.meta.url), 'utf8');

function readColor(name: string): string {
  const match = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6});`));
  if (match?.[1] === undefined) {
    throw new Error(`Missing color token: ${name}`);
  }
  return match[1];
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const [red = 0, green = 0, blue = 0] = channels;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('muted text contrast', () => {
  const muted = readColor('--ccs-raw-neutral-muted');
  const surfaces = {
    canvas: readColor('--ccs-raw-canvas'),
    elevated: readColor('--ccs-raw-elevated'),
    muted: readColor('--ccs-raw-tertiary'),
  };

  for (const [surfaceName, surfaceColor] of Object.entries(surfaces)) {
    test(`meets WCAG AA on the ${surfaceName} surface`, () => {
      expect(contrastRatio(muted, surfaceColor)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
