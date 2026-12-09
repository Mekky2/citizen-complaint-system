import { describe, expect, test } from 'bun:test';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BaseMantineProvider } from '../base';
import { AppEmptyState } from './AppEmptyState';

function render(emptyState: ReactElement): string {
  return renderToStaticMarkup(<BaseMantineProvider>{emptyState}</BaseMantineProvider>);
}

describe('AppEmptyState heading order', () => {
  test('defaults to h4 for existing callers', () => {
    expect(render(<AppEmptyState title="Nothing here" />)).toContain('<h4');
  });

  test('honors the configured heading order', () => {
    expect(render(<AppEmptyState title="Route not found" titleOrder={2} />)).toContain('<h2');
  });
});
