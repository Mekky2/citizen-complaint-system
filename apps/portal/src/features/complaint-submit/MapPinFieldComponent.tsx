'use client';

import type { Locale } from '@ccs/core/types';
import { AppText } from '@ccs/ui/adaptive';
import dynamic from 'next/dynamic';
import { getPortalCopy } from '../../shared/messages';
import type { MapCoordinates } from './MapPinPicker';
import classes from './MapPinPicker.module.css';

const DynamicMapPinPicker = dynamic(() => import('./MapPinPicker'), {
  ssr: false,
  loading: () => (
    <div className={classes['skeleton']}>
      <AppText size="sm" tone="muted">
        ...
      </AppText>
    </div>
  ),
});

export interface MapPinFieldComponentProps {
  readonly locale: Locale;
  readonly value: MapCoordinates | null;
  readonly onChange?: ((coords: MapCoordinates) => void) | undefined;
  readonly autoLocate?: boolean | undefined;
  readonly error?: string | undefined;
}

export function MapPinFieldComponent({
  locale,
  value,
  onChange,
  autoLocate = true,
  error,
}: MapPinFieldComponentProps) {
  const copy = getPortalCopy(locale);

  return (
    <section aria-label={copy.locationSectionTitle}>
      <DynamicMapPinPicker
        locale={locale}
        value={value}
        onChange={onChange}
        autoLocate={autoLocate}
        error={error}
      />
    </section>
  );
}
