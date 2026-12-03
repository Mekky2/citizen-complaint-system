'use client';

import type { ReactNode } from 'react';
import {
  BaseDirectionProvider,
  BaseMantineProvider,
  BaseNotifications,
  type BaseNotificationsProps,
} from '../base';
import { ccsCssVariablesResolver, ccsTheme } from '../tokens';

export interface AppUiProviderProps {
  children: ReactNode;
  initialDirection?: 'rtl' | 'ltr' | undefined;
  detectDirection?: boolean | undefined;
  notificationsPosition?: BaseNotificationsProps['position'] | undefined;
}

export function AppUiProvider({
  children,
  initialDirection = 'ltr',
  detectDirection = true,
  notificationsPosition = 'top-center',
}: AppUiProviderProps) {
  return (
    <BaseDirectionProvider initialDirection={initialDirection} detectDirection={detectDirection}>
      <BaseMantineProvider
        theme={ccsTheme}
        cssVariablesResolver={ccsCssVariablesResolver}
        defaultColorScheme="light"
      >
        <BaseNotifications position={notificationsPosition} />
        {children}
      </BaseMantineProvider>
    </BaseDirectionProvider>
  );
}
