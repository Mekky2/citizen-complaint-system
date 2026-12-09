import { describe, expect, test } from 'bun:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BaseMantineProvider } from '../base';
import { AppCard } from './AppCard';

function render(card: ReactElement): string {
  return renderToStaticMarkup(<BaseMantineProvider>{card}</BaseMantineProvider>);
}

describe('AppCard heading order', () => {
  test('defaults to h2 so cards sit directly under the page h1 without skipping levels', () => {
    expect(render(<AppCard title="Default">body</AppCard>)).toContain('<h2');
  });

  test('honors the configured heading order', () => {
    expect(
      render(
        <AppCard title="Feature" titleOrder={3}>
          body
        </AppCard>,
      ),
    ).toContain('<h3');
  });
});
